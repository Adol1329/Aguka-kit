'use strict';

const { getDb } = require('../database/db');

class FarmModel {
  static create({ name, location, owner_name, owner_phone, area_hectares, crop_type, language = 'en' }) {
    const db = getDb();
    const stmt = db.prepare(`
      INSERT INTO farms (name, location, owner_name, owner_phone, area_hectares, crop_type, language)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(name, location, owner_name, owner_phone, area_hectares, crop_type, language);
    return this.findById(result.lastInsertRowid);
  }

  static findById(id) {
    const db = getDb();
    return db.prepare('SELECT * FROM farms WHERE id = ?').get(id);
  }

  static findAll() {
    const db = getDb();
    return db.prepare('SELECT * FROM farms ORDER BY created_at DESC').all();
  }

  static update(id, fields) {
    const db = getDb();
    const allowed = ['name', 'location', 'owner_name', 'owner_phone', 'area_hectares', 'crop_type', 'language'];
    const updates = Object.keys(fields).filter(k => allowed.includes(k));
    if (updates.length === 0) return this.findById(id);
    const set = updates.map(k => `${k} = ?`).join(', ');
    const values = updates.map(k => fields[k]);
    db.prepare(`UPDATE farms SET ${set}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(...values, id);
    return this.findById(id);
  }

  static delete(id) {
    const db = getDb();
    return db.prepare('DELETE FROM farms WHERE id = ?').run(id);
  }
}

module.exports = FarmModel;
