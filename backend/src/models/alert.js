'use strict';

const { getDb } = require('../database/db');

class AlertModel {
  static create({ farm_id, alert_type, severity = 'info', message, message_rw }) {
    const db = getDb();
    const stmt = db.prepare(`
      INSERT INTO alerts (farm_id, alert_type, severity, message, message_rw)
      VALUES (?, ?, ?, ?, ?)
    `);
    const result = stmt.run(farm_id, alert_type, severity, message, message_rw || null);
    return this.findById(result.lastInsertRowid);
  }

  static findById(id) {
    const db = getDb();
    return db.prepare('SELECT * FROM alerts WHERE id = ?').get(id);
  }

  static getByFarm(farm_id, { unread_only = false, limit = 50 } = {}) {
    const db = getDb();
    const where = unread_only ? 'WHERE farm_id = ? AND is_read = 0' : 'WHERE farm_id = ?';
    return db.prepare(`SELECT * FROM alerts ${where} ORDER BY created_at DESC LIMIT ?`).all(farm_id, limit);
  }

  static markRead(id) {
    const db = getDb();
    db.prepare('UPDATE alerts SET is_read = 1 WHERE id = ?').run(id);
    return this.findById(id);
  }

  static markResolved(id) {
    const db = getDb();
    db.prepare('UPDATE alerts SET is_resolved = 1, resolved_at = CURRENT_TIMESTAMP, is_read = 1 WHERE id = ?').run(id);
    return this.findById(id);
  }

  static getUnreadCount(farm_id) {
    const db = getDb();
    return db.prepare('SELECT COUNT(*) AS count FROM alerts WHERE farm_id = ? AND is_read = 0').get(farm_id);
  }
}

class RecommendationModel {
  static create({ farm_id, category, title, title_rw, content, content_rw, priority = 1, valid_until }) {
    const db = getDb();
    const stmt = db.prepare(`
      INSERT INTO recommendations (farm_id, category, title, title_rw, content, content_rw, priority, valid_until)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(farm_id, category, title, title_rw || null, content, content_rw || null, priority, valid_until || null);
    return this.findById(result.lastInsertRowid);
  }

  static findById(id) {
    const db = getDb();
    return db.prepare('SELECT * FROM recommendations WHERE id = ?').get(id);
  }

  static getByFarm(farm_id, limit = 20) {
    const db = getDb();
    return db.prepare(`
      SELECT * FROM recommendations
      WHERE farm_id = ?
        AND (valid_until IS NULL OR valid_until > CURRENT_TIMESTAMP)
      ORDER BY priority DESC, created_at DESC
      LIMIT ?
    `).all(farm_id, limit);
  }

  static markRead(id) {
    const db = getDb();
    db.prepare('UPDATE recommendations SET is_read = 1 WHERE id = ?').run(id);
    return this.findById(id);
  }

  static clearOld(farm_id) {
    const db = getDb();
    db.prepare(`DELETE FROM recommendations WHERE farm_id = ? AND created_at < datetime('now', '-7 days')`).run(farm_id);
  }
}

module.exports = { AlertModel, RecommendationModel };
