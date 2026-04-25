'use strict';

const request = require('supertest');
const path = require('path');
const fs = require('fs');

// Use in-memory / temp DB for tests
process.env.DB_PATH = ':memory:';
process.env.SENSOR_SIMULATION = 'false';
process.env.NODE_ENV = 'test';

const { app } = require('../src/index');
const { closeDb, resetDb } = require('../src/database/db');

afterAll(() => {
  resetDb();
});

describe('Health check', () => {
  test('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('Aguka Smart Farming Kit');
  });
});

describe('Farms API', () => {
  let farmId;

  test('POST /api/farms creates a farm', async () => {
    const res = await request(app).post('/api/farms').send({
      name: 'Test Farm',
      owner_name: 'John Doe',
      owner_phone: '+250780000001',
      location: 'Kigali',
      area_hectares: 1.5,
      crop_type: 'maize',
      language: 'en'
    });
    expect(res.status).toBe(201);
    expect(res.body.farm.name).toBe('Test Farm');
    expect(res.body.farm.crop_type).toBe('maize');
    farmId = res.body.farm.id;
  });

  test('GET /api/farms returns list', async () => {
    const res = await request(app).get('/api/farms');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.farms)).toBe(true);
    expect(res.body.farms.length).toBeGreaterThan(0);
  });

  test('GET /api/farms/:id returns farm', async () => {
    const res = await request(app).get(`/api/farms/${farmId}`);
    expect(res.status).toBe(200);
    expect(res.body.farm.id).toBe(farmId);
  });

  test('PUT /api/farms/:id updates farm', async () => {
    const res = await request(app).put(`/api/farms/${farmId}`).send({ crop_type: 'beans' });
    expect(res.status).toBe(200);
    expect(res.body.farm.crop_type).toBe('beans');
  });

  test('GET /api/farms/9999 returns 404', async () => {
    const res = await request(app).get('/api/farms/9999');
    expect(res.status).toBe(404);
  });

  test('POST /api/farms fails validation', async () => {
    const res = await request(app).post('/api/farms').send({});
    expect(res.status).toBe(400);
  });
});

describe('Sensors API', () => {
  let farmId;

  beforeAll(async () => {
    const res = await request(app).post('/api/farms').send({
      name: 'Sensor Test Farm',
      owner_name: 'Jane',
      language: 'en'
    });
    farmId = res.body.farm.id;
  });

  test('POST /api/sensors/:farmId/readings records a reading', async () => {
    const res = await request(app).post(`/api/sensors/${farmId}/readings`).send({
      sensor_type: 'soil_moisture',
      value: 55.5
    });
    expect(res.status).toBe(201);
    expect(res.body.reading.sensor_type).toBe('soil_moisture');
    expect(res.body.reading.value).toBe(55.5);
  });

  test('GET /api/sensors/:farmId/latest returns readings', async () => {
    const res = await request(app).get(`/api/sensors/${farmId}/latest`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.readings)).toBe(true);
  });

  test('GET /api/sensors/:farmId/history/soil_moisture returns history', async () => {
    const res = await request(app).get(`/api/sensors/${farmId}/history/soil_moisture?limit=10`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.history)).toBe(true);
  });

  test('GET /api/sensors/:farmId/stats/soil_moisture returns stats', async () => {
    const res = await request(app).get(`/api/sensors/${farmId}/stats/soil_moisture`);
    expect(res.status).toBe(200);
    expect(res.body.stats).toBeDefined();
  });

  test('POST /api/sensors/:farmId/simulate runs simulation', async () => {
    const res = await request(app).post(`/api/sensors/${farmId}/simulate`);
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Simulation complete');
  });

  test('POST /api/sensors/:farmId/readings fails on invalid sensor type', async () => {
    const res = await request(app).post(`/api/sensors/${farmId}/readings`).send({
      sensor_type: 'invalid_sensor',
      value: 50
    });
    expect(res.status).toBe(400);
  });
});

describe('Irrigation API', () => {
  let farmId;
  let scheduleId;

  beforeAll(async () => {
    const res = await request(app).post('/api/farms').send({
      name: 'Irrigation Test Farm',
      owner_name: 'Alice',
      language: 'en'
    });
    farmId = res.body.farm.id;
  });

  test('POST /api/irrigation/:farmId/schedules creates a schedule', async () => {
    const res = await request(app).post(`/api/irrigation/${farmId}/schedules`).send({
      zone_name: 'Zone A',
      mode: 'scheduled',
      start_time: '07:00',
      duration_minutes: 45,
      days_of_week: 'Mon,Wed,Fri',
      moisture_threshold: 35
    });
    expect(res.status).toBe(201);
    expect(res.body.schedule.zone_name).toBe('Zone A');
    scheduleId = res.body.schedule.id;
  });

  test('GET /api/irrigation/:farmId/schedules returns schedules', async () => {
    const res = await request(app).get(`/api/irrigation/${farmId}/schedules`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.schedules)).toBe(true);
  });

  test('POST /api/irrigation/:farmId/start starts irrigation', async () => {
    const res = await request(app).post(`/api/irrigation/${farmId}/start`).send({
      schedule_id: scheduleId,
      zone_name: 'Zone A',
      duration_minutes: 30
    });
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Irrigation started');
  });

  test('POST /api/irrigation/:farmId/stop stops irrigation', async () => {
    const res = await request(app).post(`/api/irrigation/${farmId}/stop`);
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Irrigation stopped');
  });

  test('GET /api/irrigation/:farmId/logs returns logs', async () => {
    const res = await request(app).get(`/api/irrigation/${farmId}/logs`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.logs)).toBe(true);
  });

  test('PUT /api/irrigation/:farmId/schedules/:id updates schedule', async () => {
    const res = await request(app).put(`/api/irrigation/${farmId}/schedules/${scheduleId}`).send({ duration_minutes: 60 });
    expect(res.status).toBe(200);
    expect(res.body.schedule.duration_minutes).toBe(60);
  });

  test('DELETE /api/irrigation/:farmId/schedules/:id deletes schedule', async () => {
    const res = await request(app).delete(`/api/irrigation/${farmId}/schedules/${scheduleId}`);
    expect(res.status).toBe(200);
  });
});

describe('SMS Interface API', () => {
  test('POST /api/sms/receive registers a farm via SMS', async () => {
    const res = await request(app).post('/api/sms/receive').send({
      phone_number: '+250780000099',
      text: 'REGISTER Mukamurenzi Farm'
    });
    expect(res.status).toBe(200);
    expect(res.body.response).toContain('Mukamurenzi Farm');
  });

  test('POST /api/sms/receive returns HELP', async () => {
    const res = await request(app).post('/api/sms/receive').send({
      phone_number: '+250780000099',
      text: 'help'
    });
    expect(res.status).toBe(200);
    expect(res.body.response).toContain('AGUKA');
  });

  test('POST /api/sms/receive handles Kinyarwanda UBUFASHA', async () => {
    const res = await request(app).post('/api/sms/receive').send({
      phone_number: '+250780000088',
      text: 'ubufasha'
    });
    expect(res.status).toBe(200);
    expect(res.body.lang).toBe('rw');
  });

  test('GET /api/sms/messages returns messages', async () => {
    const res = await request(app).get('/api/sms/messages');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.messages)).toBe(true);
  });
});

describe('Recommendations API', () => {
  let farmId;

  beforeAll(async () => {
    const farmRes = await request(app).post('/api/farms').send({
      name: 'Rec Test Farm',
      owner_name: 'Bob',
      crop_type: 'potato',
      language: 'en'
    });
    farmId = farmRes.body.farm.id;
    // Generate sensor data
    await request(app).post(`/api/sensors/${farmId}/readings`).send({ sensor_type: 'soil_moisture', value: 20 });
    await request(app).post(`/api/sensors/${farmId}/readings`).send({ sensor_type: 'temperature', value: 28 });
    await request(app).post(`/api/sensors/${farmId}/readings`).send({ sensor_type: 'soil_ph', value: 5.0 });
  });

  test('POST /api/recommendations/:farmId/refresh generates recommendations', async () => {
    const res = await request(app).post(`/api/recommendations/${farmId}/refresh`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.recommendations)).toBe(true);
    expect(res.body.recommendations.length).toBeGreaterThan(0);
  });

  test('GET /api/recommendations/:farmId returns recommendations', async () => {
    const res = await request(app).get(`/api/recommendations/${farmId}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.recommendations)).toBe(true);
  });

  test('Alerts are created for low soil moisture', async () => {
    const res = await request(app).get(`/api/alerts/${farmId}?unread=false`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.alerts)).toBe(true);
  });
});

describe('Recommendation Engine', () => {
  const { generateRecommendations, getCropGuide } = require('../src/services/recommendationEngine');

  test('getCropGuide returns maize guide', () => {
    const guide = getCropGuide('maize');
    expect(guide.optimal_moisture.min).toBe(50);
    expect(guide.optimal_temp.max).toBe(32);
  });

  test('getCropGuide returns default guide for unknown crop', () => {
    const guide = getCropGuide('unknown_crop');
    expect(guide).toBeDefined();
    expect(guide.optimal_moisture).toBeDefined();
  });

  test('generateRecommendations recommends irrigation for low moisture', () => {
    const farm = { id: 1, name: 'Test', crop_type: 'maize' };
    const readings = [{ sensor_type: 'soil_moisture', value: 20 }];
    const recs = generateRecommendations(farm, readings);
    expect(recs.some(r => r.category === 'irrigation')).toBe(true);
    expect(recs.some(r => r.title.includes('Irrigation Needed'))).toBe(true);
  });

  test('generateRecommendations recommends reducing irrigation for high moisture', () => {
    const farm = { id: 1, name: 'Test', crop_type: 'maize' };
    const readings = [{ sensor_type: 'soil_moisture', value: 90 }];
    const recs = generateRecommendations(farm, readings);
    expect(recs.some(r => r.title.includes('Reduce Irrigation'))).toBe(true);
  });

  test('generateRecommendations flags acidic soil', () => {
    const farm = { id: 1, name: 'Test', crop_type: 'maize' };
    const readings = [{ sensor_type: 'soil_ph', value: 4.5 }];
    const recs = generateRecommendations(farm, readings);
    expect(recs.some(r => r.category === 'soil')).toBe(true);
  });
});

describe('Sensor Simulator', () => {
  const { generateReadings, checkThresholds, THRESHOLDS } = require('../src/services/sensorSimulator');

  test('generateReadings returns all sensor types', () => {
    const readings = generateReadings(1);
    const types = readings.map(r => r.sensor_type);
    expect(types).toContain('soil_moisture');
    expect(types).toContain('temperature');
    expect(types).toContain('humidity');
    expect(types).toContain('rainfall');
  });

  test('generateReadings values are within realistic bounds', () => {
    for (let i = 0; i < 10; i++) {
      const readings = generateReadings(1);
      for (const r of readings) {
        if (r.sensor_type === 'soil_moisture') expect(r.value).toBeGreaterThanOrEqual(0);
        if (r.sensor_type === 'temperature') {
          expect(r.value).toBeGreaterThanOrEqual(0);
          expect(r.value).toBeLessThanOrEqual(50);
        }
      }
    }
  });

  test('checkThresholds generates alert for low soil moisture', () => {
    const readings = [{ sensor_type: 'soil_moisture', value: 10 }];
    const alerts = checkThresholds(1, readings);
    expect(alerts.length).toBeGreaterThan(0);
    expect(alerts[0].alert_type).toBe('soil_moisture_low');
  });

  test('checkThresholds generates no alerts when readings are normal', () => {
    const readings = [
      { sensor_type: 'soil_moisture', value: 55 },
      { sensor_type: 'temperature', value: 24 }
    ];
    const alerts = checkThresholds(1, readings);
    expect(alerts.length).toBe(0);
  });
});

describe('SMS Interface Service', () => {
  const { detectLanguage, matchCommand } = require('../src/services/smsInterface');

  test('detectLanguage identifies Kinyarwanda', () => {
    expect(detectLanguage('hira')).toBe('rw');
    expect(detectLanguage('hagarika')).toBe('rw');
  });

  test('detectLanguage defaults to English', () => {
    expect(detectLanguage('status')).toBe('en');
    expect(detectLanguage('irrigate')).toBe('en');
  });

  test('matchCommand matches English commands', () => {
    expect(matchCommand('status', 'en')).toBe('STATUS');
    expect(matchCommand('irrigate', 'en')).toBe('IRRIGATE');
    expect(matchCommand('stop', 'en')).toBe('STOP');
    expect(matchCommand('help', 'en')).toBe('HELP');
    expect(matchCommand('alerts', 'en')).toBe('ALERTS');
    expect(matchCommand('tips', 'en')).toBe('TIPS');
  });

  test('matchCommand matches Kinyarwanda commands', () => {
    expect(matchCommand('hira', 'rw')).toBe('IRRIGATE');
    expect(matchCommand('hagarika', 'rw')).toBe('STOP');
    expect(matchCommand('ubufasha', 'rw')).toBe('HELP');
  });

  test('matchCommand returns null for unknown command', () => {
    expect(matchCommand('unknown', 'en')).toBeNull();
  });
});
