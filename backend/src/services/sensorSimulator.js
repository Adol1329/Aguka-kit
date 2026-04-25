'use strict';

/**
 * Sensor Simulator Service
 * Generates realistic sensor readings for development and demonstration.
 * In production this would be replaced by actual hardware sensor drivers.
 */

const { SensorModel, SENSOR_TYPES } = require('../models/sensor');
const { AlertModel } = require('../models/alert');
const FarmModel = require('../models/farm');

const THRESHOLDS = {
  soil_moisture: {
    low: parseFloat(process.env.SOIL_MOISTURE_LOW) || 30,
    high: parseFloat(process.env.SOIL_MOISTURE_HIGH) || 80
  },
  temperature: {
    low: parseFloat(process.env.TEMP_MIN) || 15,
    high: parseFloat(process.env.TEMP_MAX) || 35
  },
  rainfall: {
    high: parseFloat(process.env.RAINFALL_THRESHOLD) || 5
  },
  humidity: { low: 30, high: 90 },
  soil_ph: { low: 5.5, high: 7.5 }
};

// Simulated sensor state (persists between readings for realistic trends)
const sensorState = new Map();

function getState(farm_id) {
  if (!sensorState.has(farm_id)) {
    sensorState.set(farm_id, {
      soil_moisture: 55 + (Math.random() * 20 - 10),
      temperature: 24 + (Math.random() * 6 - 3),
      humidity: 60 + (Math.random() * 20 - 10),
      rainfall: 0,
      soil_ph: 6.5 + (Math.random() * 0.5 - 0.25),
      light: 30000 + (Math.random() * 20000 - 10000)
    });
  }
  return sensorState.get(farm_id);
}

function drift(value, min, max, maxDrift) {
  const d = (Math.random() * 2 - 1) * maxDrift;
  return Math.min(max, Math.max(min, value + d));
}

function generateReadings(farm_id) {
  const state = getState(farm_id);
  const hour = new Date().getHours();
  const isDaytime = hour >= 6 && hour <= 18;

  state.soil_moisture = drift(state.soil_moisture, 10, 95, 3);
  state.temperature = isDaytime
    ? drift(state.temperature, 20, 38, 1.5)
    : drift(state.temperature, 12, 26, 1);
  state.humidity = drift(state.humidity, 25, 98, 4);
  state.soil_ph = drift(state.soil_ph, 4.5, 8.5, 0.1);
  state.light = isDaytime
    ? drift(state.light, 10000, 80000, 5000)
    : drift(0, 0, 500, 50);
  // Rainfall is intermittent
  state.rainfall = Math.random() < 0.15 ? Math.random() * 15 : 0;

  return [
    { farm_id, sensor_type: SENSOR_TYPES.SOIL_MOISTURE, value: parseFloat(state.soil_moisture.toFixed(1)) },
    { farm_id, sensor_type: SENSOR_TYPES.TEMPERATURE, value: parseFloat(state.temperature.toFixed(1)) },
    { farm_id, sensor_type: SENSOR_TYPES.HUMIDITY, value: parseFloat(state.humidity.toFixed(1)) },
    { farm_id, sensor_type: SENSOR_TYPES.RAINFALL, value: parseFloat(state.rainfall.toFixed(2)) },
    { farm_id, sensor_type: SENSOR_TYPES.SOIL_PH, value: parseFloat(state.soil_ph.toFixed(2)) },
    { farm_id, sensor_type: SENSOR_TYPES.LIGHT, value: Math.round(state.light) }
  ];
}

function checkThresholds(farm_id, readings) {
  const alerts = [];

  for (const r of readings) {
    const t = THRESHOLDS[r.sensor_type];
    if (!t) continue;

    if (t.low !== undefined && r.value < t.low) {
      const isLowMoisture = r.sensor_type === SENSOR_TYPES.SOIL_MOISTURE;
      alerts.push({
        farm_id,
        alert_type: `${r.sensor_type}_low`,
        severity: isLowMoisture ? 'warning' : 'info',
        message: `${formatSensorLabel(r.sensor_type)} is low: ${r.value}${getUnit(r.sensor_type)}. Threshold: ${t.low}${getUnit(r.sensor_type)}.`,
        message_rw: getRwMessage(r.sensor_type, 'low', r.value)
      });
    } else if (t.high !== undefined && r.value > t.high) {
      alerts.push({
        farm_id,
        alert_type: `${r.sensor_type}_high`,
        severity: r.sensor_type === SENSOR_TYPES.TEMPERATURE ? 'warning' : 'info',
        message: `${formatSensorLabel(r.sensor_type)} is high: ${r.value}${getUnit(r.sensor_type)}. Threshold: ${t.high}${getUnit(r.sensor_type)}.`,
        message_rw: getRwMessage(r.sensor_type, 'high', r.value)
      });
    }
  }

  return alerts;
}

function formatSensorLabel(type) {
  const labels = {
    soil_moisture: 'Soil Moisture',
    temperature: 'Temperature',
    humidity: 'Humidity',
    rainfall: 'Rainfall',
    soil_ph: 'Soil pH',
    light: 'Light Intensity'
  };
  return labels[type] || type;
}

function getUnit(type) {
  const units = {
    soil_moisture: '%',
    temperature: '°C',
    humidity: '%',
    rainfall: 'mm',
    soil_ph: '',
    light: 'lux'
  };
  return units[type] || '';
}

function getRwMessage(type, direction, value) {
  const msgs = {
    soil_moisture: {
      low: `Ubunyihe bw'ubutaka buri hasi: ${value}%. Uhire imirima yawe vuba.`,
      high: `Ubunyihe bw'ubutaka burenze: ${value}%. Hagarika kuhira.`
    },
    temperature: {
      low: `Ubushyuhe buri hasi: ${value}°C. Kurinda ibihingwa.`,
      high: `Ubushyuhe burenze: ${value}°C. Shyira igitutu mu mirima.`
    },
    rainfall: {
      high: `Imvura nyinshi igwa: ${value}mm. Reba imirima yawe.`
    },
    humidity: {
      low: `Ubunyihe bw'ikirere buri hasi: ${value}%.`,
      high: `Ubunyihe bw'ikirere burenze: ${value}%.`
    }
  };
  return msgs[type]?.[direction] || null;
}

let simulatorInterval = null;

async function runOnce(farmIds) {
  const ids = farmIds || FarmModel.findAll().map(f => f.id);
  const results = [];
  for (const farm_id of ids) {
    const readings = generateReadings(farm_id);
    SensorModel.recordBatch(readings);
    const newAlerts = checkThresholds(farm_id, readings);
    for (const a of newAlerts) AlertModel.create(a);
    results.push({ farm_id, readings, alerts: newAlerts });
  }
  return results;
}

function start(broadcastFn) {
  if (simulatorInterval) return;
  const interval = parseInt(process.env.SENSOR_INTERVAL_MS) || 30000;
  simulatorInterval = setInterval(async () => {
    try {
      const results = await runOnce();
      if (broadcastFn) broadcastFn({ type: 'sensor_update', data: results });
    } catch (err) {
      console.error('[SensorSimulator] Error:', err.message);
    }
  }, interval);
  console.log(`[SensorSimulator] Started (interval: ${interval}ms)`);
}

function stop() {
  if (simulatorInterval) {
    clearInterval(simulatorInterval);
    simulatorInterval = null;
    console.log('[SensorSimulator] Stopped');
  }
}

module.exports = { start, stop, runOnce, generateReadings, checkThresholds, THRESHOLDS };
