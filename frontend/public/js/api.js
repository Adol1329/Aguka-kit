'use strict';

// API client module
const BASE_URL = window.location.origin;

async function fetchJSON(path, opts = {}) {
  const res = await fetch(BASE_URL + path, {
    headers: { 'Content-Type': 'application/json', ...opts.headers },
    ...opts
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

const API = {
  // Farms
  getFarms: () => fetchJSON('/api/farms'),
  createFarm: data => fetchJSON('/api/farms', { method: 'POST', body: JSON.stringify(data) }),
  updateFarm: (id, data) => fetchJSON(`/api/farms/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteFarm: id => fetchJSON(`/api/farms/${id}`, { method: 'DELETE' }),

  // Sensors
  getLatestSensors: farmId => fetchJSON(`/api/sensors/${farmId}/latest`),
  getSensorHistory: (farmId, type, limit) => fetchJSON(`/api/sensors/${farmId}/history/${type}?limit=${limit || 24}`),
  recordSensorReading: (farmId, data) => fetchJSON(`/api/sensors/${farmId}/readings`, { method: 'POST', body: JSON.stringify(data) }),
  simulateSensors: farmId => fetchJSON(`/api/sensors/${farmId}/simulate`, { method: 'POST' }),

  // Irrigation
  getSchedules: farmId => fetchJSON(`/api/irrigation/${farmId}/schedules`),
  createSchedule: (farmId, data) => fetchJSON(`/api/irrigation/${farmId}/schedules`, { method: 'POST', body: JSON.stringify(data) }),
  updateSchedule: (farmId, id, data) => fetchJSON(`/api/irrigation/${farmId}/schedules/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteSchedule: (farmId, id) => fetchJSON(`/api/irrigation/${farmId}/schedules/${id}`, { method: 'DELETE' }),
  startIrrigation: (farmId, data) => fetchJSON(`/api/irrigation/${farmId}/start`, { method: 'POST', body: JSON.stringify(data) }),
  stopIrrigation: (farmId, data) => fetchJSON(`/api/irrigation/${farmId}/stop`, { method: 'POST', body: JSON.stringify(data || {}) }),
  getIrrigationLogs: farmId => fetchJSON(`/api/irrigation/${farmId}/logs`),

  // Recommendations & Alerts
  getRecommendations: farmId => fetchJSON(`/api/recommendations/${farmId}`),
  refreshRecommendations: farmId => fetchJSON(`/api/recommendations/${farmId}/refresh`, { method: 'POST' }),
  markRecRead: (farmId, id) => fetchJSON(`/api/recommendations/${farmId}/${id}/read`, { method: 'PUT' }),
  getAlerts: (farmId, unreadOnly) => fetchJSON(`/api/alerts/${farmId}?unread=${!!unreadOnly}`),
  markAlertRead: (farmId, id) => fetchJSON(`/api/alerts/${farmId}/${id}/read`, { method: 'PUT' }),
  resolveAlert: (farmId, id) => fetchJSON(`/api/alerts/${farmId}/${id}/resolve`, { method: 'PUT' }),

  // SMS
  sendSms: (phone, text) => fetchJSON('/api/sms/receive', { method: 'POST', body: JSON.stringify({ phone_number: phone, text }) }),
  getSmsMessages: () => fetchJSON('/api/sms/messages')
};

window.API = API;
