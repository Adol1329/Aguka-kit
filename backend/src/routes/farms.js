'use strict';

const express = require('express');
const router = express.Router();
const { body, param, validationResult } = require('express-validator');
const FarmModel = require('../models/farm');

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  next();
}

// GET /api/farms - list all farms
router.get('/', (req, res) => {
  try {
    const farms = FarmModel.findAll();
    res.json({ farms });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/farms/:id
router.get('/:id',
  param('id').isInt({ min: 1 }),
  validate,
  (req, res) => {
    try {
      const farm = FarmModel.findById(parseInt(req.params.id));
      if (!farm) return res.status(404).json({ error: 'Farm not found' });
      res.json({ farm });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// POST /api/farms
router.post('/',
  body('name').notEmpty().trim(),
  body('owner_name').notEmpty().trim(),
  body('owner_phone').optional().trim(),
  body('location').optional().trim(),
  body('area_hectares').optional().isFloat({ min: 0 }),
  body('crop_type').optional().trim(),
  body('language').optional().isIn(['en', 'rw']),
  validate,
  (req, res) => {
    try {
      const farm = FarmModel.create(req.body);
      res.status(201).json({ farm });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// PUT /api/farms/:id
router.put('/:id',
  param('id').isInt({ min: 1 }),
  body('name').optional().notEmpty().trim(),
  body('owner_name').optional().notEmpty().trim(),
  body('language').optional().isIn(['en', 'rw']),
  validate,
  (req, res) => {
    try {
      const farm = FarmModel.findById(parseInt(req.params.id));
      if (!farm) return res.status(404).json({ error: 'Farm not found' });
      const updated = FarmModel.update(parseInt(req.params.id), req.body);
      res.json({ farm: updated });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// DELETE /api/farms/:id
router.delete('/:id',
  param('id').isInt({ min: 1 }),
  validate,
  (req, res) => {
    try {
      const farm = FarmModel.findById(parseInt(req.params.id));
      if (!farm) return res.status(404).json({ error: 'Farm not found' });
      FarmModel.delete(parseInt(req.params.id));
      res.json({ message: 'Farm deleted' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

module.exports = router;
