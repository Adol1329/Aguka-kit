'use strict';

const express = require('express');
const router = express.Router();
const { body, param, query, validationResult } = require('express-validator');
const { SensorModel, SENSOR_TYPES } = require('../models/sensor');
const FarmModel = require('../models/farm');
const { runOnce } = require('../services/sensorSimulator');
const { refreshRecommendations } = require('../services/recommendationEngine');

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  next();
}

// GET /api/sensors/:farmId/latest - latest reading per sensor type
router.get('/:farmId/latest',
  param('farmId').isInt({ min: 1 }),
  validate,
  (req, res) => {
    try {
      const farm_id = parseInt(req.params.farmId);
      const farm = FarmModel.findById(farm_id);
      if (!farm) return res.status(404).json({ error: 'Farm not found' });
      const readings = SensorModel.getLatestByFarm(farm_id);
      res.json({ farm_id, readings });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// GET /api/sensors/:farmId/history/:type - historical data for a sensor type
router.get('/:farmId/history/:type',
  param('farmId').isInt({ min: 1 }),
  param('type').isIn(Object.values(SENSOR_TYPES)),
  query('limit').optional().isInt({ min: 1, max: 500 }),
  validate,
  (req, res) => {
    try {
      const farm_id = parseInt(req.params.farmId);
      const farm = FarmModel.findById(farm_id);
      if (!farm) return res.status(404).json({ error: 'Farm not found' });
      const limit = parseInt(req.query.limit) || 24;
      const history = SensorModel.getHistory(farm_id, req.params.type, limit);
      res.json({ farm_id, sensor_type: req.params.type, history });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// GET /api/sensors/:farmId/stats/:type - statistics
router.get('/:farmId/stats/:type',
  param('farmId').isInt({ min: 1 }),
  param('type').isIn(Object.values(SENSOR_TYPES)),
  query('hours').optional().isInt({ min: 1, max: 168 }),
  validate,
  (req, res) => {
    try {
      const farm_id = parseInt(req.params.farmId);
      const farm = FarmModel.findById(farm_id);
      if (!farm) return res.status(404).json({ error: 'Farm not found' });
      const hours = parseInt(req.query.hours) || 24;
      const stats = SensorModel.getStats(farm_id, req.params.type, hours);
      res.json({ farm_id, sensor_type: req.params.type, hours, stats });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// POST /api/sensors/:farmId/readings - manually record a sensor reading
router.post('/:farmId/readings',
  param('farmId').isInt({ min: 1 }),
  body('sensor_type').isIn(Object.values(SENSOR_TYPES)),
  body('value').isFloat(),
  validate,
  (req, res) => {
    try {
      const farm_id = parseInt(req.params.farmId);
      const farm = FarmModel.findById(farm_id);
      if (!farm) return res.status(404).json({ error: 'Farm not found' });
      const reading = SensorModel.record({ farm_id, ...req.body });
      res.status(201).json({ reading });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// POST /api/sensors/:farmId/simulate - trigger a sensor simulation cycle
router.post('/:farmId/simulate',
  param('farmId').isInt({ min: 1 }),
  validate,
  async (req, res) => {
    try {
      const farm_id = parseInt(req.params.farmId);
      const farm = FarmModel.findById(farm_id);
      if (!farm) return res.status(404).json({ error: 'Farm not found' });
      const results = await runOnce([farm_id]);
      await refreshRecommendations(farm_id);
      res.json({ message: 'Simulation complete', results });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

module.exports = router;
