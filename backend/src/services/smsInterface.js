'use strict';

/**
 * SMS Interface Service
 * Handles SMS-style commands for farmers without smartphones.
 * Supports English and Kinyarwanda commands.
 */

const FarmModel = require('../models/farm');
const { SensorModel } = require('../models/sensor');
const IrrigationModel = require('../models/irrigation');
const { AlertModel, RecommendationModel } = require('../models/alert');
const { getDb } = require('../database/db');

const COMMANDS = {
  en: {
    STATUS: ['status', 'stat', 's'],
    IRRIGATE: ['irrigate', 'water', 'start'],
    STOP: ['stop', 'off'],
    HELP: ['help', 'h', '?'],
    ALERTS: ['alerts', 'alert', 'a'],
    TIPS: ['tips', 'advice', 't'],
    REGISTER: ['register', 'reg']
  },
  rw: {
    STATUS: ['uko bimeze', 'ubuzima', 'reba'],
    IRRIGATE: ['hira', 'tangira', 'fungura'],
    STOP: ['hagarika', 'funga', 'ngo'],
    HELP: ['ubufasha', 'ngirwa', 'bfsh'],
    ALERTS: ['impanuro', 'amakuru', 'impa'],
    TIPS: ['inama', 'gutera', 'ina'],
    REGISTER: ['iyandikishe', 'injira']
  }
};

function detectLanguage(text) {
  const lower = text.toLowerCase();
  const rwWords = ['hira', 'hagarika', 'uko bimeze', 'ubuzima', 'ubufasha', 'inama', 'impanuro', 'iyandikishe'];
  return rwWords.some(w => lower.includes(w)) ? 'rw' : 'en';
}

function matchCommand(text, lang) {
  const lower = text.toLowerCase().trim();
  const cmds = COMMANDS[lang] || COMMANDS.en;
  for (const [cmd, aliases] of Object.entries(cmds)) {
    if (aliases.some(a => lower === a || lower.startsWith(a + ' '))) {
      return cmd;
    }
  }
  return null;
}

function formatSensorSMS(readings, lang) {
  const labels = {
    en: { soil_moisture: 'Moisture', temperature: 'Temp', humidity: 'Humidity', rainfall: 'Rain', soil_ph: 'pH' },
    rw: { soil_moisture: 'Ubunyihe', temperature: 'Ubushyuhe', humidity: 'Ubunyihe bw\'ikirere', rainfall: 'Imvura', soil_ph: 'pH' }
  };
  const l = labels[lang] || labels.en;
  return readings.map(r => {
    const label = l[r.sensor_type] || r.sensor_type;
    return `${label}: ${r.value}${r.unit}`;
  }).join(', ');
}

function processMessage(phone_number, text) {
  const db = getDb();
  const lang = detectLanguage(text);
  const command = matchCommand(text, lang);

  // Log incoming message
  db.prepare('INSERT INTO sms_messages (phone_number, direction, content) VALUES (?, ?, ?)').run(phone_number, 'inbound', text);

  // Find farm by phone number
  const farm = db.prepare('SELECT * FROM farms WHERE owner_phone = ?').get(phone_number);

  let response;

  if (command === 'HELP' || !command) {
    response = lang === 'rw'
      ? 'AGUKA UBUFASHA:\nSTATUS - reba sensors\nHIRA - tangira guhira\nHAGARIKA - hagarika guhira\nINAMPANURO - reba amakuru\nINAMA - reba inama\nIYANDIKISHE [izina] - iyandikishe'
      : 'AGUKA HELP:\nSTATUS - check sensors\nIRRIGATE - start irrigation\nSTOP - stop irrigation\nALERTS - check alerts\nTIPS - get advice\nREGISTER [name] - register farm';
  } else if (command === 'REGISTER') {
    const parts = text.trim().split(' ');
    const name = parts.slice(1).join(' ') || `Farm-${phone_number.slice(-4)}`;
    if (!farm) {
      FarmModel.create({ name, owner_name: name, owner_phone: phone_number, language: lang });
      response = lang === 'rw'
        ? `Mwakiritswe neza! Murima wawe "${name}" wanditswe. Ohereza STATUS kureba sensors.`
        : `Welcome to Aguka! Farm "${name}" registered. Send STATUS to check your sensors.`;
    } else {
      response = lang === 'rw' ? `Murima wanyu "${farm.name}" urisanzwe wanditswe.` : `Farm "${farm.name}" is already registered.`;
    }
  } else if (!farm) {
    response = lang === 'rw'
      ? 'Murima wawe ntanditswe. Ohereza IYANDIKISHE [izina] kuyandikisha.'
      : 'Farm not registered. Send REGISTER [name] to register.';
  } else if (command === 'STATUS') {
    const readings = SensorModel.getLatestByFarm(farm.id);
    if (!readings.length) {
      response = lang === 'rw' ? 'Nta makuru ya sensors. Gerageza nyuma.' : 'No sensor data available yet. Try again soon.';
    } else {
      response = `[${farm.name}] ${formatSensorSMS(readings, lang)}`;
    }
  } else if (command === 'IRRIGATE') {
    const schedules = IrrigationModel.getSchedulesByFarm(farm.id);
    const schedule = schedules[0];
    if (schedule) {
      IrrigationModel.activate(schedule.id);
      IrrigationModel.logIrrigation({ farm_id: farm.id, schedule_id: schedule.id, zone_name: schedule.zone_name, trigger_type: 'sms', duration_minutes: schedule.duration_minutes });
      response = lang === 'rw'
        ? `Guhira kwa ${schedule.zone_name} gutangiye (${schedule.duration_minutes} min). Ohereza HAGARIKA guhagarika.`
        : `Irrigation for ${schedule.zone_name} started (${schedule.duration_minutes} min). Send STOP to stop.`;
    } else {
      response = lang === 'rw' ? 'Nta gahunda yo guhira. Koresha app.' : 'No irrigation schedule found. Please use the app.';
    }
  } else if (command === 'STOP') {
    const schedules = IrrigationModel.getSchedulesByFarm(farm.id).filter(s => s.is_active);
    for (const s of schedules) IrrigationModel.deactivate(s.id);
    response = lang === 'rw' ? 'Guhira guhagaritswe.' : 'Irrigation stopped.';
  } else if (command === 'ALERTS') {
    const alerts = AlertModel.getByFarm(farm.id, { unread_only: true, limit: 3 });
    if (!alerts.length) {
      response = lang === 'rw' ? 'Nta makuru mashya.' : 'No new alerts.';
    } else {
      response = alerts.map(a => lang === 'rw' && a.message_rw ? a.message_rw : a.message).join(' | ');
    }
  } else if (command === 'TIPS') {
    const recs = RecommendationModel.getByFarm(farm.id, 2);
    if (!recs.length) {
      response = lang === 'rw' ? 'Nta nama zihari. Ohereza STATUS banza.' : 'No tips available. Send STATUS first.';
    } else {
      response = recs.map(r => lang === 'rw' && r.content_rw ? r.content_rw : r.content).join(' | ');
    }
  } else {
    response = lang === 'rw' ? 'Itegeko ntazwi. Ohereza UBUFASHA.' : 'Unknown command. Send HELP.';
  }

  // Log outbound message
  db.prepare('INSERT INTO sms_messages (farm_id, phone_number, direction, content, processed) VALUES (?, ?, ?, ?, 1)')
    .run(farm ? farm.id : null, phone_number, 'outbound', response);

  return { response, lang, command };
}

function getMessages(limit = 50) {
  const db = getDb();
  return db.prepare('SELECT * FROM sms_messages ORDER BY created_at DESC LIMIT ?').all(limit);
}

module.exports = { processMessage, getMessages, detectLanguage, matchCommand, COMMANDS };
