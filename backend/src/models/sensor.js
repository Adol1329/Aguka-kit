'use strict';

const { getDb } = require('../database/db');

const SENSOR_TYPES = {
  SOIL_MOISTURE: 'soil_moisture',
  TEMPERATURE: 'temperature',
  HUMIDITY: 'humidity',
  RAINFALL: 'rainfall',
  SOIL_PH: 'soil_ph',
  LIGHT: 'light'
};

const SENSOR_UNITS = {
  soil_moisture: '%',
  temperature: '°C',
  humidity: '%',
  rainfall: 'mm',
  soil_ph: 'pH',
  light: 'lux'
};

class SensorModel {
  static record({ farm_id, sensor_type, value }) {
    const db = getDb();
    const unit = SENSOR_UNITS[sensor_type] || '';
    const stmt = db.prepare(`
      INSERT INTO sensor_readings (farm_id, sensor_type, value, unit)
      VALUES (?, ?, ?, ?)
    `);
    const result = stmt.run(farm_id, sensor_type, value, unit);
    return this.findById(result.lastInsertRowid);
  }

  static recordBatch(readings) {
    const db = getDb();
    const insert = db.prepare(`
      INSERT INTO sensor_readings (farm_id, sensor_type, value, unit)
      VALUES (?, ?, ?, ?)
    `);
    const insertMany = db.transaction((rows) => {
      for (const r of rows) {
        const unit = SENSOR_UNITS[r.sensor_type] || '';
        insert.run(r.farm_id, r.sensor_type, r.value, unit);
      }
    });
    insertMany(readings);
  }

  static findById(id) {
    const db = getDb();
    return db.prepare('SELECT * FROM sensor_readings WHERE id = ?').get(id);
  }

  static getLatestByFarm(farm_id) {
    const db = getDb();
    return db.prepare(`
      SELECT s1.*
      FROM sensor_readings s1
      INNER JOIN (
        SELECT sensor_type, MAX(recorded_at) AS max_time
        FROM sensor_readings
        WHERE farm_id = ?
        GROUP BY sensor_type
      ) s2 ON s1.sensor_type = s2.sensor_type AND s1.recorded_at = s2.max_time
      WHERE s1.farm_id = ?
      ORDER BY s1.sensor_type
    `).all(farm_id, farm_id);
  }

  static getHistory(farm_id, sensor_type, limit = 24) {
    const db = getDb();
    return db.prepare(`
      SELECT * FROM sensor_readings
      WHERE farm_id = ? AND sensor_type = ?
      ORDER BY recorded_at DESC
      LIMIT ?
    `).all(farm_id, sensor_type, limit);
  }

  static getAll(farm_id, limit = 100) {
    const db = getDb();
    return db.prepare(`
      SELECT * FROM sensor_readings
      WHERE farm_id = ?
      ORDER BY recorded_at DESC
      LIMIT ?
    `).all(farm_id, limit);
  }

  static getStats(farm_id, sensor_type, hours = 24) {
    const db = getDb();
    return db.prepare(`
      SELECT
        AVG(value) AS avg_value,
        MIN(value) AS min_value,
        MAX(value) AS max_value,
        COUNT(*) AS count
      FROM sensor_readings
      WHERE farm_id = ? AND sensor_type = ?
        AND recorded_at >= datetime('now', ? || ' hours')
    `).get(farm_id, sensor_type, `-${hours}`);
  }
}

module.exports = { SensorModel, SENSOR_TYPES, SENSOR_UNITS };
