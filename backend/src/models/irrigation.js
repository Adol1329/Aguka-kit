'use strict';

const { getDb } = require('../database/db');

class IrrigationModel {
  static createSchedule({ farm_id, zone_name = 'Main Zone', mode = 'manual', start_time, duration_minutes = 30, days_of_week, moisture_threshold = 30 }) {
    const db = getDb();
    const stmt = db.prepare(`
      INSERT INTO irrigation_schedules (farm_id, zone_name, mode, start_time, duration_minutes, days_of_week, moisture_threshold)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(farm_id, zone_name, mode, start_time, duration_minutes, days_of_week, moisture_threshold);
    return this.findScheduleById(result.lastInsertRowid);
  }

  static findScheduleById(id) {
    const db = getDb();
    return db.prepare('SELECT * FROM irrigation_schedules WHERE id = ?').get(id);
  }

  static getSchedulesByFarm(farm_id) {
    const db = getDb();
    return db.prepare('SELECT * FROM irrigation_schedules WHERE farm_id = ? ORDER BY created_at DESC').all(farm_id);
  }

  static updateSchedule(id, fields) {
    const db = getDb();
    const allowed = ['zone_name', 'mode', 'start_time', 'duration_minutes', 'days_of_week', 'moisture_threshold', 'is_active'];
    const updates = Object.keys(fields).filter(k => allowed.includes(k));
    if (updates.length === 0) return this.findScheduleById(id);
    const set = updates.map(k => `${k} = ?`).join(', ');
    const values = updates.map(k => fields[k]);
    db.prepare(`UPDATE irrigation_schedules SET ${set}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(...values, id);
    return this.findScheduleById(id);
  }

  static deleteSchedule(id) {
    const db = getDb();
    // Nullify FK in logs before deletion to satisfy foreign key constraint
    db.prepare('UPDATE irrigation_logs SET schedule_id = NULL WHERE schedule_id = ?').run(id);
    return db.prepare('DELETE FROM irrigation_schedules WHERE id = ?').run(id);
  }

  static activate(id) {
    const db = getDb();
    db.prepare('UPDATE irrigation_schedules SET is_active = 1, last_triggered = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(id);
    return this.findScheduleById(id);
  }

  static deactivate(id) {
    const db = getDb();
    db.prepare('UPDATE irrigation_schedules SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(id);
    return this.findScheduleById(id);
  }

  static logIrrigation({ farm_id, schedule_id, zone_name = 'Main Zone', trigger_type, duration_minutes, water_used_liters, notes }) {
    const db = getDb();
    const stmt = db.prepare(`
      INSERT INTO irrigation_logs (farm_id, schedule_id, zone_name, trigger_type, duration_minutes, water_used_liters, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(farm_id, schedule_id || null, zone_name, trigger_type, duration_minutes, water_used_liters || null, notes || null);
    return this.findLogById(result.lastInsertRowid);
  }

  static findLogById(id) {
    const db = getDb();
    return db.prepare('SELECT * FROM irrigation_logs WHERE id = ?').get(id);
  }

  static getLogs(farm_id, limit = 50) {
    const db = getDb();
    return db.prepare(`
      SELECT * FROM irrigation_logs
      WHERE farm_id = ?
      ORDER BY started_at DESC
      LIMIT ?
    `).all(farm_id, limit);
  }

  static getStats(farm_id, days = 7) {
    const db = getDb();
    return db.prepare(`
      SELECT
        COUNT(*) AS total_sessions,
        SUM(duration_minutes) AS total_minutes,
        SUM(water_used_liters) AS total_water_liters,
        AVG(duration_minutes) AS avg_duration
      FROM irrigation_logs
      WHERE farm_id = ?
        AND started_at >= datetime('now', ? || ' days')
    `).get(farm_id, `-${days}`);
  }
}

module.exports = IrrigationModel;
