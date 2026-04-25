'use strict';

const express = require('express');
const router = express.Router();
const { body, param, query, validationResult } = require('express-validator');
const IrrigationModel = require('../models/irrigation');
const FarmModel = require('../models/farm');
const { AlertModel } = require('../models/alert');

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  next();
}

// GET /api/irrigation/:farmId/schedules
router.get('/:farmId/schedules',
  param('farmId').isInt({ min: 1 }),
  validate,
  (req, res) => {
    try {
      const farm_id = parseInt(req.params.farmId);
      const farm = FarmModel.findById(farm_id);
      if (!farm) return res.status(404).json({ error: 'Farm not found' });
      const schedules = IrrigationModel.getSchedulesByFarm(farm_id);
      res.json({ farm_id, schedules });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// POST /api/irrigation/:farmId/schedules
router.post('/:farmId/schedules',
  param('farmId').isInt({ min: 1 }),
  body('zone_name').optional().trim(),
  body('mode').optional().isIn(['manual', 'scheduled', 'auto']),
  body('start_time').optional().matches(/^\d{2}:\d{2}$/),
  body('duration_minutes').optional().isInt({ min: 1, max: 240 }),
  body('days_of_week').optional().trim(),
  body('moisture_threshold').optional().isFloat({ min: 0, max: 100 }),
  validate,
  (req, res) => {
    try {
      const farm_id = parseInt(req.params.farmId);
      const farm = FarmModel.findById(farm_id);
      if (!farm) return res.status(404).json({ error: 'Farm not found' });
      const schedule = IrrigationModel.createSchedule({ farm_id, ...req.body });
      res.status(201).json({ schedule });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// PUT /api/irrigation/:farmId/schedules/:id
router.put('/:farmId/schedules/:id',
  param('farmId').isInt({ min: 1 }),
  param('id').isInt({ min: 1 }),
  validate,
  (req, res) => {
    try {
      const schedule = IrrigationModel.findScheduleById(parseInt(req.params.id));
      if (!schedule || schedule.farm_id !== parseInt(req.params.farmId)) {
        return res.status(404).json({ error: 'Schedule not found' });
      }
      const updated = IrrigationModel.updateSchedule(parseInt(req.params.id), req.body);
      res.json({ schedule: updated });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// DELETE /api/irrigation/:farmId/schedules/:id
router.delete('/:farmId/schedules/:id',
  param('farmId').isInt({ min: 1 }),
  param('id').isInt({ min: 1 }),
  validate,
  (req, res) => {
    try {
      const schedule = IrrigationModel.findScheduleById(parseInt(req.params.id));
      if (!schedule || schedule.farm_id !== parseInt(req.params.farmId)) {
        return res.status(404).json({ error: 'Schedule not found' });
      }
      IrrigationModel.deleteSchedule(parseInt(req.params.id));
      res.json({ message: 'Schedule deleted' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// POST /api/irrigation/:farmId/start - manually start irrigation
router.post('/:farmId/start',
  param('farmId').isInt({ min: 1 }),
  body('schedule_id').optional().isInt({ min: 1 }),
  body('zone_name').optional().trim(),
  body('duration_minutes').optional().isInt({ min: 1, max: 240 }),
  validate,
  (req, res) => {
    try {
      const farm_id = parseInt(req.params.farmId);
      const farm = FarmModel.findById(farm_id);
      if (!farm) return res.status(404).json({ error: 'Farm not found' });

      const { schedule_id, zone_name = 'Main Zone', duration_minutes = 30 } = req.body;
      if (schedule_id) IrrigationModel.activate(schedule_id);

      const log = IrrigationModel.logIrrigation({
        farm_id,
        schedule_id: schedule_id || null,
        zone_name,
        trigger_type: 'manual',
        duration_minutes
      });

      AlertModel.create({
        farm_id,
        alert_type: 'irrigation_started',
        severity: 'info',
        message: `Manual irrigation started for ${zone_name} (${duration_minutes} min)`,
        message_rw: `Guhira kwa ${zone_name} gutangiye (${duration_minutes} min)`
      });

      res.json({ message: 'Irrigation started', log });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// POST /api/irrigation/:farmId/stop
router.post('/:farmId/stop',
  param('farmId').isInt({ min: 1 }),
  body('schedule_id').optional().isInt({ min: 1 }),
  validate,
  (req, res) => {
    try {
      const farm_id = parseInt(req.params.farmId);
      const farm = FarmModel.findById(farm_id);
      if (!farm) return res.status(404).json({ error: 'Farm not found' });

      const { schedule_id } = req.body;
      if (schedule_id) {
        IrrigationModel.deactivate(schedule_id);
      } else {
        const active = IrrigationModel.getSchedulesByFarm(farm_id).filter(s => s.is_active);
        for (const s of active) IrrigationModel.deactivate(s.id);
      }

      res.json({ message: 'Irrigation stopped' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// GET /api/irrigation/:farmId/logs
router.get('/:farmId/logs',
  param('farmId').isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 200 }),
  validate,
  (req, res) => {
    try {
      const farm_id = parseInt(req.params.farmId);
      const farm = FarmModel.findById(farm_id);
      if (!farm) return res.status(404).json({ error: 'Farm not found' });
      const limit = parseInt(req.query.limit) || 50;
      const logs = IrrigationModel.getLogs(farm_id, limit);
      const stats = IrrigationModel.getStats(farm_id);
      res.json({ farm_id, logs, stats });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

module.exports = router;
