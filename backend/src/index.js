'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const express = require('express');
const cors = require('cors');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const rateLimit = require('express-rate-limit');
const { getDb } = require('./database/db');

// Routes
const farmsRouter = require('./routes/farms');
const sensorsRouter = require('./routes/sensors');
const irrigationRouter = require('./routes/irrigation');
const recommendationsRouter = require('./routes/recommendations');
const smsRouter = require('./routes/sms');

// Services
const sensorSimulator = require('./services/sensorSimulator');

const app = express();
const PORT = parseInt(process.env.PORT) || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Rate limiting: general API limit
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' }
});

// Stricter limit for SMS endpoint (prevents abuse)
const smsLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'SMS rate limit exceeded, please try again in a minute.' }
});

app.use('/api/', apiLimiter);
app.use('/api/sms', smsLimiter);

// Serve static frontend files
const frontendPath = path.join(__dirname, '../../frontend/public');
app.use(express.static(frontendPath));

// API routes
app.use('/api/farms', farmsRouter);
app.use('/api/sensors', sensorsRouter);
app.use('/api/irrigation', irrigationRouter);
app.use('/api/recommendations', recommendationsRouter);
app.use('/api/alerts', (req, res, next) => {
  req.url = '/alerts' + req.url;
  recommendationsRouter(req, res, next);
});
app.use('/api/sms', smsRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', version: '1.0.0', service: 'Aguka Smart Farming Kit' });
});

// SPA fallback - serve index.html for all non-API routes
app.get('*', (req, res) => {
  res.sendFile(path.join(frontendPath, 'index.html'));
});

// Initialize DB
getDb();

// Create HTTP server
const server = http.createServer(app);

// WebSocket server for real-time sensor updates
const wss = new WebSocket.Server({ server, path: '/ws' });

function broadcast(data) {
  const message = JSON.stringify(data);
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

wss.on('connection', (ws) => {
  console.log('[WebSocket] Client connected');
  ws.send(JSON.stringify({ type: 'connected', message: 'Welcome to Aguka Smart Farming Kit' }));

  ws.on('message', (msg) => {
    try {
      const data = JSON.parse(msg);
      if (data.type === 'ping') ws.send(JSON.stringify({ type: 'pong' }));
    } catch {
      // ignore malformed messages
    }
  });

  ws.on('close', () => console.log('[WebSocket] Client disconnected'));
});

// Seed demo farm if needed
function seedDemoFarm() {
  const db = getDb();
  const count = db.prepare('SELECT COUNT(*) AS c FROM farms').get();
  if (count.c === 0) {
    const FarmModel = require('./models/farm');
    const IrrigationModel = require('./models/irrigation');
    const farm = FarmModel.create({
      name: 'Demo Farm – Kigali',
      location: 'Kigali, Rwanda',
      owner_name: 'Uwimana Jean',
      owner_phone: '+250780000001',
      area_hectares: 2.5,
      crop_type: 'maize',
      language: 'rw'
    });
    IrrigationModel.createSchedule({
      farm_id: farm.id,
      zone_name: 'Field A',
      mode: 'scheduled',
      start_time: '06:00',
      duration_minutes: 45,
      days_of_week: 'Mon,Wed,Fri',
      moisture_threshold: 35
    });
    IrrigationModel.createSchedule({
      farm_id: farm.id,
      zone_name: 'Field B',
      mode: 'auto',
      duration_minutes: 30,
      moisture_threshold: 30
    });
    console.log(`[Seed] Demo farm created (id=${farm.id})`);

    // Run initial sensor simulation
    setTimeout(async () => {
      try {
        const { runOnce } = require('./services/sensorSimulator');
        const { refreshRecommendations } = require('./services/recommendationEngine');
        await runOnce([farm.id]);
        await refreshRecommendations(farm.id);
        console.log('[Seed] Initial sensor data generated');
      } catch (e) {
        console.error('[Seed] Error generating initial data:', e.message);
      }
    }, 500);
  }
}

if (require.main === module) {
  seedDemoFarm();

  if (process.env.SENSOR_SIMULATION !== 'false') {
    sensorSimulator.start(broadcast);
  }

  server.listen(PORT, () => {
    console.log(`\n🌱 Aguka Smart Farming Kit running on http://localhost:${PORT}`);
    console.log(`   API: http://localhost:${PORT}/api`);
    console.log(`   WebSocket: ws://localhost:${PORT}/ws`);
    console.log(`   Environment: ${process.env.NODE_ENV || 'development'}\n`);
  });
}

module.exports = { app, server, wss };
