'use strict';

// Internationalization (i18n) module
const TRANSLATIONS = {
  en: {
    simulate: 'Simulate Sensors',
    refresh: 'Refresh',
    irrigation_management: 'Irrigation Management',
    start_now: 'Start Now',
    stop_all: 'Stop All',
    schedules: 'Schedules',
    add_schedule: 'Add Schedule',
    irrigation_log: 'Irrigation Log',
    no_schedules: 'No schedules yet.',
    no_logs: 'No irrigation activity yet.',
    farming_tips: 'Farming Tips & Advice',
    refresh_tips: 'Refresh Tips',
    no_tips: 'No tips available. Run a sensor simulation first.',
    alerts: 'Alerts & Notifications',
    unread_only: 'Unread only',
    no_alerts: 'No alerts.',
    sms_interface: 'SMS Interface',
    sms_subtitle: 'For farmers without smartphones — use simple SMS commands.',
    sms_terminal: 'SMS Terminal',
    commands: 'Available Commands',
    command: 'Command',
    description: 'Description',
    cmd_status: 'Check all sensor readings',
    cmd_irrigate: 'Start irrigation',
    cmd_stop: 'Stop irrigation',
    cmd_alerts: 'Get recent alerts',
    cmd_tips: 'Get farming advice',
    cmd_register: 'Register your farm',
    cmd_help: 'Show help',
    send: 'Send',
    add_farm: 'Add Farm',
    farm_name: 'Farm Name *',
    owner_name: 'Owner Name *',
    phone: 'Phone Number',
    location: 'Location',
    area_ha: 'Area (hectares)',
    crop_type: 'Crop Type',
    language: 'Language',
    save: 'Save',
    cancel: 'Cancel',
    zone_name: 'Zone Name',
    mode: 'Mode',
    start_time: 'Start Time',
    days_of_week: 'Days of Week',
    duration_minutes: 'Duration (minutes)',
    moisture_threshold: 'Moisture Threshold (%)',
    soil_moisture: 'Soil Moisture',
    temperature: 'Temperature',
    humidity: 'Humidity',
    rainfall: 'Rainfall',
    soil_ph: 'Soil pH',
    light: 'Light',
    optimal: 'Optimal',
    low: 'Low',
    high: 'High',
    irrigation_sessions_7d: 'Irrigation Sessions (7d)',
    water_used_7d: 'Water Used (7d)',
    unread_alerts: 'Unread Alerts',
    active_tips: 'Active Tips',
    mark_read: 'Mark Read',
    resolve: 'Resolve',
    delete: 'Delete',
    edit: 'Edit',
    start: 'Start',
    stop: 'Stop'
  },
  rw: {
    simulate: 'Kora Sensors',
    refresh: 'Vugurura',
    irrigation_management: 'Gucunga Guhira',
    start_now: 'Tangira Ubu',
    stop_all: 'Hagarika Byose',
    schedules: 'Gahunda',
    add_schedule: 'Ongeraho Gahunda',
    irrigation_log: 'Inyandikomvugo',
    no_schedules: 'Nta gahunda ihari.',
    no_logs: 'Nta mirimo yo guhira ihari.',
    farming_tips: 'Inama zo Guhinga',
    refresh_tips: 'Vugurura Inama',
    no_tips: 'Nta nama zihari. Kora simulation.',
    alerts: 'Impanuro & Amakuru',
    unread_only: 'Itarasomwa gusa',
    no_alerts: 'Nta mpanuro.',
    sms_interface: 'Ubunyamabanga bwa SMS',
    sms_subtitle: 'Ku bahinzi badafite telefone zinonosoye — koresha SMS.',
    sms_terminal: 'SMS Terminal',
    commands: 'Amategeko Ahari',
    command: 'Itegeko',
    description: 'Ibisobanuro',
    cmd_status: 'Reba sensors zose',
    cmd_irrigate: 'Tangira guhira',
    cmd_stop: 'Hagarika guhira',
    cmd_alerts: 'Reba impanuro',
    cmd_tips: 'Reba inama',
    cmd_register: 'Iyandikishe murima',
    cmd_help: 'Reba ubufasha',
    send: 'Ohereza',
    add_farm: 'Ongeraho Murima',
    farm_name: 'Izina ry\'Umusozi *',
    owner_name: 'Izina ry\'Nyir\'Umusozi *',
    phone: 'Nimero ya Telefone',
    location: 'Aho Umusozi Ari',
    area_ha: 'Ubuso (hectares)',
    crop_type: 'Ubwoko bw\'Ibihingwa',
    language: 'Ururimi',
    save: 'Bika',
    cancel: 'Reka',
    zone_name: 'Izina ry\'Akarere',
    mode: 'Uburyo',
    start_time: 'Isaha yo Gutangira',
    days_of_week: 'Iminsi y\'Icyumweru',
    duration_minutes: 'Igihe (Iminota)',
    moisture_threshold: 'Ubunyihe buke (%)',
    soil_moisture: 'Ubunyihe bw\'Ubutaka',
    temperature: 'Ubushyuhe',
    humidity: 'Ubunyihe bw\'Ikirere',
    rainfall: 'Imvura',
    soil_ph: 'pH y\'Ubutaka',
    light: 'Urumuri',
    optimal: 'Nziza',
    low: 'Hasi',
    high: 'Hejuru',
    irrigation_sessions_7d: 'Imirimo yo Guhira (7d)',
    water_used_7d: 'Amazi Yakoreshejwe (7d)',
    unread_alerts: 'Impanuro Zitarasomwa',
    active_tips: 'Inama Zihari',
    mark_read: 'Somoye',
    resolve: 'Rangiza',
    delete: 'Siba',
    edit: 'Hindura',
    start: 'Tangira',
    stop: 'Hagarika'
  }
};

let currentLang = localStorage.getItem('aguka-lang') || 'en';

function t(key) {
  return (TRANSLATIONS[currentLang] || TRANSLATIONS.en)[key] || key;
}

function setLang(lang) {
  if (!TRANSLATIONS[lang]) return;
  currentLang = lang;
  localStorage.setItem('aguka-lang', lang);
  applyTranslations();
}

function getLang() {
  return currentLang;
}

function applyTranslations() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    el.textContent = t(key);
  });
}

// Apply on load
document.addEventListener('DOMContentLoaded', () => {
  const select = document.getElementById('lang-select');
  if (select) {
    select.value = currentLang;
    select.addEventListener('change', e => setLang(e.target.value));
  }
  applyTranslations();
});

window.i18n = { t, setLang, getLang, applyTranslations };
