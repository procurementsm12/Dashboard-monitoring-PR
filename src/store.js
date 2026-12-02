/* =========================================================
   PR MONITORING DASHBOARD — STORE (persistensi JSON file)
   ========================================================= */

'use strict';

const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');

const DEFAULT_SETTINGS = { slaDays: 7, cutoff: 'auto' };

function ensureDir() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
function readJSON(name, def) {
  ensureDir();
  const p = path.join(DATA_DIR, name);
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (e) {
    return def;
  }
}
function writeJSON(name, value) {
  ensureDir();
  const p = path.join(DATA_DIR, name);
  const tmp = p + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value));
  fs.renameSync(tmp, p);
}

const store = {
  getData() { return readJSON('data.json', { allpr: [], monitoring: [], meta: {} }); },
  saveData(d) { writeJSON('data.json', d); },
  getSettings() { return { ...DEFAULT_SETTINGS, ...readJSON('settings.json', {}) }; },
  saveSettings(s) { writeJSON('settings.json', s); },
  getOverrides() { return readJSON('overrides.json', {}); },
  saveOverrides(o) { writeJSON('overrides.json', o); },
  getReassignLog() { return readJSON('reassign_log.json', []); },
  saveReassignLog(l) { writeJSON('reassign_log.json', l); },
  clearData() {
    for (const f of ['data.json', 'overrides.json', 'reassign_log.json']) {
      try { fs.unlinkSync(path.join(DATA_DIR, f)); } catch (e) {}
    }
  },
};

module.exports = store;
