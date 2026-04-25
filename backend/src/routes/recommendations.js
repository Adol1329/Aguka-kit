'use strict';

const express = require('express');
const router = express.Router();
const { param, validationResult } = require('express-validator');
const { AlertModel, RecommendationModel } = require('../models/alert');
const FarmModel = require('../models/farm');
const { refreshRecommendations } = require('../services/recommendationEngine');

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  next();
}

// GET /api/recommendations/:farmId
router.get('/:farmId',
  param('farmId').isInt({ min: 1 }),
  validate,
  async (req, res) => {
    try {
      const farm_id = parseInt(req.params.farmId);
      const farm = FarmModel.findById(farm_id);
      if (!farm) return res.status(404).json({ error: 'Farm not found' });
      const recommendations = RecommendationModel.getByFarm(farm_id);
      res.json({ farm_id, recommendations });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// POST /api/recommendations/:farmId/refresh
router.post('/:farmId/refresh',
  param('farmId').isInt({ min: 1 }),
  validate,
  async (req, res) => {
    try {
      const farm_id = parseInt(req.params.farmId);
      const farm = FarmModel.findById(farm_id);
      if (!farm) return res.status(404).json({ error: 'Farm not found' });
      const recommendations = await refreshRecommendations(farm_id);
      res.json({ farm_id, recommendations });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// PUT /api/recommendations/:farmId/:id/read
router.put('/:farmId/:id/read',
  param('farmId').isInt({ min: 1 }),
  param('id').isInt({ min: 1 }),
  validate,
  (req, res) => {
    try {
      const rec = RecommendationModel.findById(parseInt(req.params.id));
      if (!rec || rec.farm_id !== parseInt(req.params.farmId)) {
        return res.status(404).json({ error: 'Recommendation not found' });
      }
      const updated = RecommendationModel.markRead(parseInt(req.params.id));
      res.json({ recommendation: updated });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// GET /api/alerts/:farmId
router.get('/alerts/:farmId',
  param('farmId').isInt({ min: 1 }),
  validate,
  (req, res) => {
    try {
      const farm_id = parseInt(req.params.farmId);
      const farm = FarmModel.findById(farm_id);
      if (!farm) return res.status(404).json({ error: 'Farm not found' });
      const unread_only = req.query.unread === 'true';
      const alerts = AlertModel.getByFarm(farm_id, { unread_only });
      const unreadCount = AlertModel.getUnreadCount(farm_id);
      res.json({ farm_id, alerts, unread_count: unreadCount.count });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// PUT /api/alerts/:farmId/:id/read
router.put('/alerts/:farmId/:id/read',
  param('farmId').isInt({ min: 1 }),
  param('id').isInt({ min: 1 }),
  validate,
  (req, res) => {
    try {
      const alert = AlertModel.findById(parseInt(req.params.id));
      if (!alert || alert.farm_id !== parseInt(req.params.farmId)) {
        return res.status(404).json({ error: 'Alert not found' });
      }
      const updated = AlertModel.markRead(parseInt(req.params.id));
      res.json({ alert: updated });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// PUT /api/alerts/:farmId/:id/resolve
router.put('/alerts/:farmId/:id/resolve',
  param('farmId').isInt({ min: 1 }),
  param('id').isInt({ min: 1 }),
  validate,
  (req, res) => {
    try {
      const alert = AlertModel.findById(parseInt(req.params.id));
      if (!alert || alert.farm_id !== parseInt(req.params.farmId)) {
        return res.status(404).json({ error: 'Alert not found' });
      }
      const updated = AlertModel.markResolved(parseInt(req.params.id));
      res.json({ alert: updated });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

module.exports = router;
