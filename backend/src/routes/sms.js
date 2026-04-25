'use strict';

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { processMessage, getMessages } = require('../services/smsInterface');

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  next();
}

// POST /api/sms/receive - simulate receiving an SMS
router.post('/receive',
  body('phone_number').notEmpty().trim(),
  body('text').notEmpty().trim(),
  validate,
  (req, res) => {
    try {
      const { phone_number, text } = req.body;
      const result = processMessage(phone_number, text);
      res.json({ response: result.response, lang: result.lang, command: result.command });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// GET /api/sms/messages - get recent SMS messages
router.get('/messages', (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const messages = getMessages(limit);
    res.json({ messages });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
