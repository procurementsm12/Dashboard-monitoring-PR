/* =========================================================
   PR MONITORING DASHBOARD — ROUTES (REST API)
   ========================================================= */

'use strict';

const express = require('express');
const multer = require('multer');
const core = require('./core');
const excel = require('./excel');
const store = require('./store');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

function createRouter() {
  const router = express.Router();

  const getState = () => {
    const data = store.getData();
    const settings = store.getSettings();
    const overrides = store.getOverrides();
    const model = core.buildModel(data.allpr, data.monitoring, overrides, settings);
    return { data, settings, overrides, model };
  };

  const toISO = v => {
    if (!v) return null;
    const d = v instanceof Date ? v : new Date(v);
    return isNaN(d) ? null : d.toISOString();
  };
  const serializeItem = it => ({
    ...it,
    created: toISO(it.created),
    submitted: toISO(it.submitted),
    firstPODate: toISO(it.firstPODate),
  });
  const serializeAgg = agg => ({ ...agg, cutoff: toISO(agg.cutoff) });

  router.get('/model', (req, res) => {
    try {
      const { data, settings, overrides, model } = getState();
      const agg = core.aggregate(model.items, model.cutoff, settings.slaDays);
      res.json({
        items: model.items.map(serializeItem),
        aggregate: serializeAgg(agg),
        settings,
        overrides,
        reassignLog: store.getReassignLog(),
        meta: data.meta || {},
        pics: core.PICS_DEFAULT,
        entities: core.ENTITIES_DEFAULT,
        agingBuckets: core.AGING_BUCKETS,
        achievementTiers: core.ACHIEVEMENT_TIERS,
      });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/upload', upload.array('files', 5), (req, res) => {
    try {
      const files = req.files || [];
      if (!files.length) return res.status(400).json({ error: 'Tidak ada file yang diunggah' });
      const data = store.getData();
      const results = [];
      for (const f of files) {
        const nameNorm = core.normKey(f.originalname);
        const isMon = nameNorm.includes('monitoring') || nameNorm.includes('prpo') || nameNorm.includes('pr-po');
        try {
          if (isMon) {
            const parsed = excel.parseMonitoringWorkbook(f.buffer);
            data.monitoring = excel.normalizeMonitoring(parsed.rows);
            data.meta = data.meta || {};
            data.meta.monFile = f.originalname;
            results.push({ file: f.originalname, type: 'Monitoring PR-PO', rows: data.monitoring.length });
          } else {
            const parsed = excel.parseAllPRWorkbook(f.buffer);
            data.allpr = excel.normalizeAllPR(parsed.rows);
            data.meta = data.meta || {};
            data.meta.allFile = f.originalname;
            results.push({ file: f.originalname, type: 'All Company PR', rows: data.allpr.length });
          }
        } catch (err) {
          results.push({ file: f.originalname, error: err.message });
        }
      }
      data.meta.loadedAt = new Date().toISOString();
      store.saveData(data);
      res.json({ ok: true, results, meta: data.meta });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/demo', (req, res) => {
    try {
      const d = core.generateDemoData();
      store.saveData({ allpr: d.allpr, monitoring: d.monitoring, meta: d.meta });
      res.json({ ok: true, meta: d.meta, allprRows: d.allpr.length, monitoringRows: d.monitoring.length });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/clear', (req, res) => {
    try {
      store.clearData();
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  router.get('/settings', (req, res) => {
    res.json(store.getSettings());
  });

  router.post('/settings', (req, res) => {
    try {
      const body = req.body || {};
      const s = store.getSettings();
      if (body.slaDays != null) {
        const n = parseInt(body.slaDays, 10);
        if (!isNaN(n) && n >= 1 && n <= 60) s.slaDays = n;
      }
      if (body.cutoff != null) s.cutoff = body.cutoff === 'auto' ? 'auto' : String(body.cutoff).slice(0, 10);
      store.saveSettings(s);
      res.json({ ok: true, settings: s });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/reassign', (req, res) => {
    try {
      const { pr, pic, reason } = req.body || {};
      if (!pr || !pic) return res.status(400).json({ error: 'pr dan pic wajib diisi' });
      const { model } = getState();
      const it = model.items.find(x => x.pr === pr);
      const oldPic = it ? it.pic : '';
      const overrides = store.getOverrides();
      overrides[pr] = { pic, reason: reason || '', at: new Date().toISOString() };
      store.saveOverrides(overrides);
      const log = store.getReassignLog();
      log.unshift({ pr, from: oldPic, to: pic, reason: reason || '', at: new Date().toISOString() });
      if (log.length > 500) log.length = 500;
      store.saveReassignLog(log);
      res.json({ ok: true, pr, from: oldPic, to: pic });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/reassign/revert', (req, res) => {
    try {
      const { pr } = req.body || {};
      if (!pr) return res.status(400).json({ error: 'pr wajib diisi' });
      const overrides = store.getOverrides();
      delete overrides[pr];
      store.saveOverrides(overrides);
      res.json({ ok: true, pr });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  router.get('/reassign/log', (req, res) => {
    res.json(store.getReassignLog());
  });

  return router;
}

module.exports = { createRouter };
