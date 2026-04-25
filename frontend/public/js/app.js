'use strict';

// ─────────────────────────────────────────────────────────
//  Aguka Smart Farming Kit – Main App Script
// ─────────────────────────────────────────────────────────

let currentFarmId = null;
let ws = null;

// ── Toast Notifications ───────────────────────────────────
function toast(msg, type = 'info') {
  const c = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// ── Page Navigation ───────────────────────────────────────
function showPage(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
  const page = document.getElementById(`page-${pageId}`);
  if (page) page.classList.add('active');
  const link = document.querySelector(`.nav-link[data-page="${pageId}"]`);
  if (link) link.classList.add('active');

  if (currentFarmId) {
    if (pageId === 'dashboard') loadDashboard();
    else if (pageId === 'irrigation') loadIrrigationPage();
    else if (pageId === 'recommendations') loadRecommendations();
    else if (pageId === 'alerts') loadAlerts();
    else if (pageId === 'sms') loadSmsMessages();
  }
}

document.querySelectorAll('.nav-link').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    showPage(link.getAttribute('data-page'));
  });
});

// ── Farm Selector ─────────────────────────────────────────
async function loadFarms() {
  try {
    const { farms } = await API.getFarms();
    const select = document.getElementById('farm-select');
    select.innerHTML = '';
    if (!farms.length) {
      select.innerHTML = '<option value="">No farms – add one</option>';
      showAddFarmModal();
      return;
    }
    farms.forEach(f => {
      const opt = document.createElement('option');
      opt.value = f.id;
      opt.textContent = `${f.name} (${f.crop_type || '–'})`;
      select.appendChild(opt);
    });
    // Add "New Farm" option
    const addOpt = document.createElement('option');
    addOpt.value = '__add__';
    addOpt.textContent = '+ Add New Farm';
    select.appendChild(addOpt);

    // Restore last selected farm
    const lastFarm = localStorage.getItem('aguka-farm-id');
    const match = farms.find(f => String(f.id) === lastFarm);
    currentFarmId = match ? match.id : farms[0].id;
    select.value = currentFarmId;
    loadDashboard();
  } catch (err) {
    console.error('loadFarms error', err);
  }
}

document.getElementById('farm-select').addEventListener('change', e => {
  if (e.target.value === '__add__') {
    e.target.value = currentFarmId || '';
    showAddFarmModal();
    return;
  }
  currentFarmId = parseInt(e.target.value);
  localStorage.setItem('aguka-farm-id', currentFarmId);
  const activePage = document.querySelector('.page.active');
  if (activePage) showPage(activePage.id.replace('page-', ''));
});

// ── Add Farm Modal ────────────────────────────────────────
function showAddFarmModal() {
  document.getElementById('modal-add-farm').style.display = 'flex';
}
document.getElementById('modal-close-farm').addEventListener('click', () => {
  document.getElementById('modal-add-farm').style.display = 'none';
});
document.getElementById('cancel-add-farm').addEventListener('click', () => {
  document.getElementById('modal-add-farm').style.display = 'none';
});
document.getElementById('form-add-farm').addEventListener('submit', async e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target).entries());
  if (data.area_hectares) data.area_hectares = parseFloat(data.area_hectares);
  try {
    const { farm } = await API.createFarm(data);
    toast(`Farm "${farm.name}" created!`, 'success');
    document.getElementById('modal-add-farm').style.display = 'none';
    e.target.reset();
    await loadFarms();
    currentFarmId = farm.id;
    document.getElementById('farm-select').value = farm.id;
    await API.simulateSensors(farm.id);
    loadDashboard();
  } catch (err) {
    toast(err.message, 'error');
  }
});

// ── Dashboard ─────────────────────────────────────────────
const SENSOR_CONFIG = {
  soil_moisture: { icon: '🌍', label: 'Soil Moisture', min: 0, max: 100, low: 30, high: 80 },
  temperature:   { icon: '🌡️', label: 'Temperature',   min: 0, max: 50,  low: 15, high: 35 },
  humidity:      { icon: '💨', label: 'Humidity',       min: 0, max: 100, low: 30, high: 90 },
  rainfall:      { icon: '🌧️', label: 'Rainfall',       min: 0, max: 50,  low: 0,  high: 5 },
  soil_ph:       { icon: '⚗️', label: 'Soil pH',        min: 4, max: 9,   low: 5.5,high: 7.5 },
  light:         { icon: '☀️', label: 'Light',          min: 0, max: 100000,low:0, high:80000 }
};

function getSensorStatus(type, value) {
  const cfg = SENSOR_CONFIG[type];
  if (!cfg) return { cls: '', label: '' };
  if (value < cfg.low) return { cls: 'warn', label: i18n.t('low') };
  if (value > cfg.high) return { cls: 'crit', label: i18n.t('high') };
  return { cls: 'ok', label: i18n.t('optimal') };
}

function updateSensorCard(reading) {
  const card = document.getElementById(`card-${reading.sensor_type}`);
  if (!card) return;
  card.classList.remove('loading');
  const val = card.querySelector('.sensor-value');
  const status = card.querySelector('.sensor-status');
  const bar = card.querySelector('.sensor-bar-fill');
  if (val) val.textContent = reading.value;
  const { cls, label } = getSensorStatus(reading.sensor_type, reading.value);
  card.className = `sensor-card ${cls}`;
  if (status) { status.textContent = label; status.className = `sensor-status ${cls}`; }
  if (bar) {
    const cfg = SENSOR_CONFIG[reading.sensor_type];
    const pct = cfg ? Math.min(100, Math.max(0, ((reading.value - cfg.min) / (cfg.max - cfg.min)) * 100)) : 50;
    bar.style.width = `${pct}%`;
    bar.style.background = cls === 'crit' ? 'var(--red)' : cls === 'warn' ? 'var(--amber)' : 'var(--green-mid)';
  }
}

async function loadDashboard() {
  if (!currentFarmId) return;
  try {
    const { readings } = await API.getLatestSensors(currentFarmId);
    readings.forEach(updateSensorCard);
    document.getElementById('last-update').textContent = `Last update: ${new Date().toLocaleTimeString()}`;
  } catch (err) {
    console.warn('loadDashboard error', err.message);
  }

  try {
    const { logs, stats } = await API.getIrrigationLogs(currentFarmId);
    document.getElementById('stat-irrigation-sessions').textContent = stats?.total_sessions || 0;
    const water = stats?.total_water_liters;
    document.getElementById('stat-water-used').textContent = water ? `${Math.round(water)}L` : '0L';
  } catch { /* ignore */ }

  try {
    const { unread_count } = await API.getAlerts(currentFarmId);
    document.getElementById('stat-unread-alerts').textContent = unread_count || 0;
    const badge = document.getElementById('alert-badge');
    if (unread_count > 0) { badge.style.display = 'flex'; badge.textContent = unread_count; }
    else badge.style.display = 'none';
  } catch { /* ignore */ }

  try {
    const { recommendations } = await API.getRecommendations(currentFarmId);
    document.getElementById('stat-recommendations').textContent = recommendations.length;
  } catch { /* ignore */ }
}

document.getElementById('btn-simulate').addEventListener('click', async () => {
  if (!currentFarmId) return toast('Select a farm first', 'warning');
  try {
    await API.simulateSensors(currentFarmId);
    toast('Sensor simulation complete ✓', 'success');
    await loadDashboard();
  } catch (err) { toast(err.message, 'error'); }
});

document.getElementById('btn-refresh-dash').addEventListener('click', () => loadDashboard());

// ── Irrigation Page ───────────────────────────────────────
async function loadIrrigationPage() {
  if (!currentFarmId) return;
  await Promise.all([loadSchedules(), loadIrrigationLogs()]);
}

async function loadSchedules() {
  try {
    const { schedules } = await API.getSchedules(currentFarmId);
    const el = document.getElementById('schedules-list');
    if (!schedules.length) { el.innerHTML = `<div class="empty-state">${i18n.t('no_schedules')}</div>`; return; }
    el.innerHTML = schedules.map(s => `
      <div class="schedule-item ${s.is_active ? 'active-schedule' : ''}" data-id="${s.id}">
        <div class="schedule-header">
          <span class="schedule-zone">${s.zone_name}</span>
          <span class="schedule-mode">${s.mode}</span>
        </div>
        <div class="schedule-details">
          ${s.start_time ? `🕐 ${s.start_time} · ` : ''}
          ⏱ ${s.duration_minutes}min
          ${s.days_of_week ? ` · ${s.days_of_week}` : ''}
          ${s.mode === 'auto' ? ` · Trigger: ≤${s.moisture_threshold}%` : ''}
        </div>
        <div class="schedule-actions">
          <button class="btn btn-sm btn-success" onclick="startZone(${s.id}, '${s.zone_name}', ${s.duration_minutes})">▶ ${i18n.t('start')}</button>
          <button class="btn btn-sm btn-danger" onclick="stopZone(${s.id})">⏹ ${i18n.t('stop')}</button>
          <button class="btn btn-sm btn-outline" onclick="deleteSchedule(${s.id})">🗑</button>
        </div>
      </div>
    `).join('');
  } catch (err) { console.warn(err); }
}

async function loadIrrigationLogs() {
  try {
    const { logs } = await API.getIrrigationLogs(currentFarmId);
    const el = document.getElementById('irrigation-logs');
    if (!logs.length) { el.innerHTML = `<div class="empty-state">${i18n.t('no_logs')}</div>`; return; }
    el.innerHTML = logs.slice(0, 20).map(l => `
      <div class="log-item">
        <div>
          <div class="log-zone">${l.zone_name}</div>
          <div class="log-meta">${l.started_at ? new Date(l.started_at).toLocaleString() : ''} · ${l.duration_minutes || '?'}min</div>
        </div>
        <span class="log-trigger">${l.trigger_type}</span>
      </div>
    `).join('');
  } catch (err) { console.warn(err); }
}

window.startZone = async (scheduleId, zoneName, duration) => {
  try {
    await API.startIrrigation(currentFarmId, { schedule_id: scheduleId, zone_name: zoneName, duration_minutes: duration });
    toast(`Irrigation started for ${zoneName}`, 'success');
    await loadSchedules();
    await loadIrrigationLogs();
  } catch (err) { toast(err.message, 'error'); }
};

window.stopZone = async scheduleId => {
  try {
    await API.stopIrrigation(currentFarmId, { schedule_id: scheduleId });
    toast('Irrigation stopped', 'success');
    await loadSchedules();
  } catch (err) { toast(err.message, 'error'); }
};

window.deleteSchedule = async id => {
  if (!confirm('Delete this schedule?')) return;
  try {
    await API.deleteSchedule(currentFarmId, id);
    toast('Schedule deleted', 'success');
    await loadSchedules();
  } catch (err) { toast(err.message, 'error'); }
};

document.getElementById('btn-start-irrigation').addEventListener('click', async () => {
  if (!currentFarmId) return;
  try {
    await API.startIrrigation(currentFarmId, { zone_name: 'Main Zone', duration_minutes: 30 });
    toast('Irrigation started for Main Zone', 'success');
    await loadIrrigationPage();
  } catch (err) { toast(err.message, 'error'); }
});

document.getElementById('btn-stop-irrigation').addEventListener('click', async () => {
  if (!currentFarmId) return;
  try {
    await API.stopIrrigation(currentFarmId);
    toast('All irrigation stopped', 'success');
    await loadSchedules();
  } catch (err) { toast(err.message, 'error'); }
});

// Add Schedule Modal
document.getElementById('btn-add-schedule').addEventListener('click', () => {
  document.getElementById('modal-schedule').style.display = 'flex';
});
document.getElementById('modal-close-schedule').addEventListener('click', () => {
  document.getElementById('modal-schedule').style.display = 'none';
});
document.getElementById('cancel-schedule').addEventListener('click', () => {
  document.getElementById('modal-schedule').style.display = 'none';
});
document.getElementById('form-schedule').addEventListener('submit', async e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target).entries());
  if (data.duration_minutes) data.duration_minutes = parseInt(data.duration_minutes);
  if (data.moisture_threshold) data.moisture_threshold = parseFloat(data.moisture_threshold);
  try {
    await API.createSchedule(currentFarmId, data);
    toast('Schedule created!', 'success');
    document.getElementById('modal-schedule').style.display = 'none';
    e.target.reset();
    await loadSchedules();
  } catch (err) { toast(err.message, 'error'); }
});

// ── Recommendations ───────────────────────────────────────
async function loadRecommendations() {
  if (!currentFarmId) return;
  try {
    const { recommendations } = await API.getRecommendations(currentFarmId);
    const el = document.getElementById('recommendations-list');
    if (!recommendations.length) {
      el.innerHTML = `<div class="empty-state">${i18n.t('no_tips')}</div>`;
      return;
    }
    el.innerHTML = recommendations.map(r => `
      <div class="rec-card priority-${r.priority} ${r.is_read ? 'is-read' : ''}" id="rec-${r.id}">
        <div class="rec-header">
          <span class="rec-title">${r.title}</span>
          <span class="rec-category ${r.category}">${r.category}</span>
        </div>
        <div class="rec-content">${r.content}</div>
        ${r.content_rw ? `<div class="rec-content-rw">${r.content_rw}</div>` : ''}
        <div class="rec-footer">
          <span class="rec-date">${r.created_at ? new Date(r.created_at).toLocaleDateString() : ''}</span>
          ${!r.is_read ? `<button class="btn btn-sm btn-outline" onclick="markRecRead(${r.id})">${i18n.t('mark_read')}</button>` : ''}
        </div>
      </div>
    `).join('');
  } catch (err) { console.warn(err); }
}

window.markRecRead = async id => {
  try {
    await API.markRecRead(currentFarmId, id);
    const card = document.getElementById(`rec-${id}`);
    if (card) card.classList.add('is-read');
  } catch (err) { toast(err.message, 'error'); }
};

document.getElementById('btn-refresh-tips').addEventListener('click', async () => {
  if (!currentFarmId) return toast('Select a farm first', 'warning');
  try {
    await API.refreshRecommendations(currentFarmId);
    toast('Tips refreshed', 'success');
    await loadRecommendations();
  } catch (err) { toast(err.message, 'error'); }
});

// ── Alerts ────────────────────────────────────────────────
async function loadAlerts() {
  if (!currentFarmId) return;
  const unreadOnly = document.getElementById('unread-only-toggle').checked;
  try {
    const { alerts, unread_count } = await API.getAlerts(currentFarmId, unreadOnly);
    const badge = document.getElementById('alert-badge');
    if (unread_count > 0) { badge.style.display = 'flex'; badge.textContent = unread_count; }
    else badge.style.display = 'none';

    const el = document.getElementById('alerts-list');
    if (!alerts.length) { el.innerHTML = `<div class="empty-state">${i18n.t('no_alerts')}</div>`; return; }
    const icons = { warning: '⚠️', info: 'ℹ️', critical: '🚨' };
    el.innerHTML = alerts.map(a => `
      <div class="alert-item severity-${a.severity} ${a.is_read ? 'is-read' : ''}" id="alert-${a.id}">
        <span class="alert-icon">${icons[a.severity] || 'ℹ️'}</span>
        <div class="alert-body">
          <div class="alert-message">${a.message}</div>
          ${a.message_rw ? `<div class="alert-message-rw">${a.message_rw}</div>` : ''}
          <div class="alert-meta">${a.alert_type} · ${a.created_at ? new Date(a.created_at).toLocaleString() : ''}</div>
        </div>
        <div class="alert-actions">
          ${!a.is_read ? `<button class="btn btn-sm btn-outline" onclick="markAlertRead(${a.id})">${i18n.t('mark_read')}</button>` : ''}
          ${!a.is_resolved ? `<button class="btn btn-sm btn-success" onclick="resolveAlert(${a.id})">✓</button>` : ''}
        </div>
      </div>
    `).join('');
  } catch (err) { console.warn(err); }
}

window.markAlertRead = async id => {
  try {
    await API.markAlertRead(currentFarmId, id);
    const el = document.getElementById(`alert-${id}`);
    if (el) el.classList.add('is-read');
    await loadAlerts();
  } catch (err) { toast(err.message, 'error'); }
};

window.resolveAlert = async id => {
  try {
    await API.resolveAlert(currentFarmId, id);
    await loadAlerts();
    toast('Alert resolved', 'success');
  } catch (err) { toast(err.message, 'error'); }
};

document.getElementById('unread-only-toggle').addEventListener('change', () => loadAlerts());

// ── SMS Interface ─────────────────────────────────────────
async function loadSmsMessages() {
  try {
    const { messages } = await API.getSmsMessages();
    renderSmsMessages(messages.slice(0, 30).reverse());
  } catch (err) { console.warn(err); }
}

function renderSmsMessages(messages) {
  const el = document.getElementById('sms-messages');
  if (!messages.length) { el.innerHTML = '<div style="color:#555;padding:1rem">No messages yet. Try sending a command.</div>'; return; }
  el.innerHTML = messages.map(m => `
    <div class="sms-bubble ${m.direction}">
      <div>${m.content}</div>
      <div class="sms-bubble-meta">${m.phone_number} · ${m.created_at ? new Date(m.created_at).toLocaleTimeString() : ''}</div>
    </div>
  `).join('');
  el.scrollTop = el.scrollHeight;
}

document.getElementById('btn-send-sms').addEventListener('click', async () => {
  const phone = document.getElementById('sms-phone').value.trim();
  const text = document.getElementById('sms-text').value.trim();
  if (!phone || !text) return toast('Enter phone number and message', 'warning');
  try {
    await API.sendSms(phone, text);
    document.getElementById('sms-text').value = '';
    await loadSmsMessages();
  } catch (err) { toast(err.message, 'error'); }
});

document.getElementById('sms-text').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('btn-send-sms').click();
});

// ── WebSocket ─────────────────────────────────────────────
function connectWebSocket() {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
  const indicator = document.getElementById('ws-indicator');

  ws.addEventListener('open', () => {
    indicator.textContent = '🟢 Live';
    indicator.className = 'ws-indicator connected';
  });

  ws.addEventListener('message', e => {
    try {
      const msg = JSON.parse(e.data);
      if (msg.type === 'sensor_update' && msg.data) {
        const activePage = document.querySelector('.page.active')?.id;
        msg.data.forEach(({ farm_id, readings }) => {
          if (farm_id !== currentFarmId) return;
          readings.forEach(r => updateSensorCard(r));
          document.getElementById('last-update').textContent = `Live update: ${new Date().toLocaleTimeString()}`;
        });
        if (activePage === 'page-dashboard') loadDashboard();
      }
    } catch { /* ignore */ }
  });

  ws.addEventListener('close', () => {
    indicator.textContent = '🔴 Offline';
    indicator.className = 'ws-indicator disconnected';
    setTimeout(connectWebSocket, 5000);
  });

  ws.addEventListener('error', () => ws.close());
}

// ── Init ──────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  connectWebSocket();
  await loadFarms();

  // Auto-refresh dashboard every 60 seconds
  setInterval(() => {
    const activePage = document.querySelector('.page.active')?.id;
    if (activePage === 'page-dashboard' && currentFarmId) loadDashboard();
  }, 60000);
});
