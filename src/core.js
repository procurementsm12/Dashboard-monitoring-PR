/* =========================================================
   PR MONITORING DASHBOARD — CORE (server-side, tanpa I/O)
   Model data, perhitungan Lead Time SLA, Aging, Workload
   ========================================================= */

'use strict';

const ENTITIES_DEFAULT = ['AMP','BBB','BI','DBK','IBP','INT','MP','MUTU','PJK','PMI','SSJ','TP','ESE','TGX'];
const PICS_DEFAULT = [
  'Dessi Marwati','Johanes Widiantoro','Mery Fridayani','Elfie Fransiska',
  'Andika Pradana','Arie Adriadie Wibowo','Halimudin','Lifi Suhendi',
  'admin.procurement','Baroy Rohadianto','admin.intam','Thirafi Syifa Yusrina',
  'Lianna Loekman','Rudi Harijanto','Aditya Teja Laksana'
];
const AGING_BUCKETS = [
  { key: 'lt30',  label: '<30 Hari (Normal)',     min: 0,  max: 29,  color: '#22a06b' },
  { key: 'b3060', label: '30-60 Hari (Warning)',  min: 30, max: 59,  color: '#f5b544' },
  { key: 'b6090', label: '60-90 Hari (Critical)', min: 60, max: 89,  color: '#f07b3c' },
  { key: 'gt90',  label: '>90 Hari (Overdue)',    min: 90, max: 1e9, color: '#d64545' },
];
const ACHIEVEMENT_TIERS = [
  { pct: 100, mult: 1.0, color: '#22a06b' },
  { pct: 75,  mult: 1.5, color: '#7cb342' },
  { pct: 50,  mult: 2.0, color: '#f5b544' },
  { pct: 25,  mult: 3.0, color: '#f07b3c' },
  { pct: 0,   mult: Infinity, color: '#d64545' },
];

/* ---------- Util ---------- */
function normKey(s) {
  return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
}
function parseNum(v) {
  if (v == null) return null;
  if (typeof v === 'number') return isNaN(v) ? null : v;
  const s = String(v).replace(/[^0-9,\-.]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.');
  if (s === '' || s === '-' || s === '.') return null;
  const n = parseFloat(s);
  return isNaN(n) ? null : n;
}
function parseDateVal(v) {
  if (v == null || v === '') return null;
  if (v instanceof Date) return isNaN(v) ? null : v;
  if (typeof v === 'number') {
    if (v > 20000 && v < 80000) {
      const d = new Date(Date.UTC(1899, 11, 30) + v * 86400000);
      return isNaN(d) ? null : d;
    }
    return null;
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
  if (m) {
    let dd = +m[1], mm = +m[2], yy = +m[3];
    if (yy < 100) yy += 2000;
    const d = new Date(yy, mm - 1, dd);
    return isNaN(d) ? null : d;
  }
  m = s.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/);
  if (m) {
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return isNaN(d) ? null : d;
  }
  const d = new Date(s);
  return isNaN(d) ? null : d;
}
function isoDay(v) {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return isNaN(d) ? null : d.toISOString().slice(0, 10);
}
function daysBetween(a, b) {
  if (!a || !b) return null;
  return Math.round((b - a) / 86400000);
}
function median(arr) {
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
function agingBucket(days) {
  if (days == null) return AGING_BUCKETS[0];
  return AGING_BUCKETS.find(b => days >= b.min && days <= b.max) || AGING_BUCKETS[0];
}
function achievementPct(leadDays, slaDays) {
  if (leadDays == null) return null;
  for (const t of ACHIEVEMENT_TIERS) {
    if (leadDays <= slaDays * t.mult) return t.pct;
  }
  return 0;
}

/* ---------- Pembangun model ---------- */
function effectiveCutoff(items, settings) {
  if (settings.cutoff && settings.cutoff !== 'auto') {
    const d = new Date(settings.cutoff + 'T00:00:00');
    if (!isNaN(d)) return d;
  }
  let max = null;
  for (const r of items) {
    if (r.created && (!max || r.created > max)) max = r.created;
  }
  return max || new Date();
}

function buildModel(allpr, monitoring, overrides, settings) {
  const byPR = new Map();
  for (const r of allpr) {
    if (!byPR.has(r.pr)) byPR.set(r.pr, []);
    byPR.get(r.pr).push(r);
  }
  const poAgg = new Map();
  for (const m of monitoring) {
    if (!poAgg.has(m.pr)) poAgg.set(m.pr, { poNumbers: new Set(), firstPODate: null, leadTimes: [], poStatuses: new Set(), vendors: new Set(), lines: 0, prCreated: null });
    const a = poAgg.get(m.pr);
    if (m.poNumber) a.poNumbers.add(m.poNumber);
    if (m.poCreated && (!a.firstPODate || m.poCreated < a.firstPODate)) a.firstPODate = m.poCreated;
    if (m.prCreated && (!a.prCreated || m.prCreated < a.prCreated)) a.prCreated = m.prCreated;
    let lt = m.leadTimeCol;
    if ((lt == null || lt <= 0) && m.poCreated) lt = daysBetween(m.created || m.prCreated, m.poCreated);
    if (lt != null && lt >= 0) a.leadTimes.push(lt);
    if (m.poStatus) a.poStatuses.add(m.poStatus);
    if (m.vendor) a.vendors.add(m.vendor);
    a.lines++;
  }

  const items = [];
  for (const [pr, rows] of byPR) {
    const r0 = rows[0];
    const po = poAgg.get(pr) || null;
    const picOverride = overrides[pr];
    const pic = (picOverride ? picOverride.pic : '') || r0.preparer || r0.name || '(Tidak diketahui)';
    const hasPO = !!(po && (po.poNumbers.size > 0 || po.leadTimes.length > 0));
    const firstPODate = po ? po.firstPODate : null;
    let leadFinal = null;
    if (po && po.leadTimes.length) {
      leadFinal = Math.min(...po.leadTimes);
    } else if (hasPO && firstPODate) {
      const lt2 = daysBetween(r0.created || po.prCreated, firstPODate);
      leadFinal = (lt2 != null && lt2 >= 0) ? lt2 : null;
    }
    const it = {
      pr, name: r0.name, preparer: r0.preparer, pic, reassigned: !!picOverride,
      entity: r0.entity, status: r0.status, created: r0.created, submitted: r0.submitted,
      purpose: r0.purpose, pendingApprover: r0.pendingApprover,
      amountIDR: rows.reduce((s, x) => s + (x.amountIDR || 0), 0),
      hasPO, poCount: po ? po.poNumbers.size : 0,
      poNumbers: po ? [...po.poNumbers] : [],
      firstPODate, leadTime: leadFinal,
      poStatus: po ? [...po.poStatuses].join(', ') : '',
      vendor: po ? [...po.vendors].join('; ') : '',
      monLines: po ? po.lines : 0,
    };
    if (!it.name && po) {
      const mrow = monitoring.find(m => m.pr === pr && m.prProduct);
      if (mrow) it.name = mrow.prProduct;
    }
    if (!it.entity && po) {
      const mrow = monitoring.find(m => m.pr === pr && m.entity);
      if (mrow) it.entity = mrow.entity;
    }
    if (!it.created && po) {
      const mrow = monitoring.find(m => m.pr === pr && m.created);
      if (mrow) it.created = mrow.created;
    }
    if (!it.amountIDR && po) {
      const mrow = monitoring.find(m => m.pr === pr && m.amountIDR);
      if (mrow) it.amountIDR = mrow.amountIDR;
    }
    items.push(it);
  }

  const cutoff = effectiveCutoff(items, settings);
  for (const it of items) {
    it.aging = it.hasPO ? null : daysBetween(it.created, cutoff);
    it.agingCat = agingBucket(it.aging).label;
    it.achievement = it.hasPO ? achievementPct(it.leadTime, settings.slaDays) : null;
    it.leadStatus = !it.hasPO
      ? 'BELUM PO'
      : (it.leadTime == null ? 'PO (tanpa tanggal)' : (it.leadTime <= settings.slaDays ? 'ON TRACK' : 'OVERDUE'));
  }
  return { items, cutoff };
}

/* ---------- Filter & agregasi ---------- */
function applyFilter(items, f) {
  f = f || {};
  const q = (f.q || '').toLowerCase().trim();
  return items.filter(it => {
    if (f.from && it.created && it.created < f.from) return false;
    if (f.to && it.created) {
      const toEnd = new Date(f.to); toEnd.setHours(23, 59, 59);
      if (it.created > toEnd) return false;
    }
    if (f.entity && it.entity !== f.entity) return false;
    if (f.pic && it.pic !== f.pic) return false;
    if (f.aging && !it.hasPO) {
      if (agingBucket(it.aging).key !== f.aging) return false;
    }
    if (f.aging && it.hasPO) return false;
    if (q) {
      const hay = [it.pr, it.name, it.pic, it.entity, it.poNumbers.join(' '), it.vendor, it.status].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function aggregate(items, cutoff, slaDays) {
  const total = items.length;
  const withPO = items.filter(i => i.hasPO);
  const outstanding = items.filter(i => !i.hasPO);
  const valueTotal = items.reduce((s, i) => s + (i.amountIDR || 0), 0);
  const valueOutstanding = outstanding.reduce((s, i) => s + (i.amountIDR || 0), 0);

  const leadTimes = withPO.map(i => i.leadTime).filter(v => v != null);
  const avgLead = leadTimes.length ? leadTimes.reduce((a, b) => a + b, 0) / leadTimes.length : null;
  const maxLead = leadTimes.length ? Math.max(...leadTimes) : null;
  const medLead = leadTimes.length ? median(leadTimes) : null;

  const achList = withPO.map(i => i.achievement).filter(v => v != null);
  const serviceRatio = achList.length ? achList.reduce((a, b) => a + b, 0) / achList.length : null;
  const onTime = withPO.filter(i => i.achievement != null && i.achievement >= 100).length;

  const aging = AGING_BUCKETS.map(b => ({
    ...b, count: outstanding.filter(i => agingBucket(i.aging).key === b.key).length,
    value: outstanding.filter(i => agingBucket(i.aging).key === b.key).reduce((s, i) => s + (i.amountIDR || 0), 0),
  }));

  const achDist = ACHIEVEMENT_TIERS.map(t => ({
    ...t, count: withPO.filter(i => i.achievement === t.pct).length,
  }));

  const picMap = new Map();
  const entMap = new Map();
  for (const it of items) {
    if (!picMap.has(it.pic)) picMap.set(it.pic, { pic: it.pic, total: 0, withPO: 0, outstanding: 0, valueOut: 0, valueTotal: 0, leadTimes: [], agingSum: 0, agingN: 0, overdue: 0 });
    const p = picMap.get(it.pic);
    p.total++;
    p.valueTotal += it.amountIDR || 0;
    if (it.hasPO) {
      p.withPO++;
      if (it.leadTime != null) p.leadTimes.push(it.leadTime);
      if (it.leadStatus === 'OVERDUE') p.overdue++;
    } else {
      p.outstanding++;
      p.valueOut += it.amountIDR || 0;
      if (it.aging != null) { p.agingSum += it.aging; p.agingN++; }
    }
    if (!entMap.has(it.entity || '(Kosong)')) entMap.set(it.entity || '(Kosong)', { entity: it.entity || '(Kosong)', total: 0, withPO: 0, outstanding: 0, valueOut: 0 });
    const e = entMap.get(it.entity || '(Kosong)');
    e.total++;
    if (it.hasPO) e.withPO++; else { e.outstanding++; e.valueOut += it.amountIDR || 0; }
  }
  const perPIC = [...picMap.values()].map(p => ({
    ...p,
    avgLead: p.leadTimes.length ? p.leadTimes.reduce((a, b) => a + b, 0) / p.leadTimes.length : null,
    avgAging: p.agingN ? p.agingSum / p.agingN : null,
    outstandingPct: p.total ? (p.outstanding / p.total * 100) : 0,
  })).sort((a, b) => b.outstanding - a.outstanding);

  const perEntity = [...entMap.values()].sort((a, b) => b.outstanding - a.outstanding);

  const trendMap = new Map();
  for (const it of items) {
    if (!it.created) continue;
    const k = isoDay(it.created);
    if (!trendMap.has(k)) trendMap.set(k, { date: k, pr: 0, po: 0 });
    trendMap.get(k).pr++;
    if (it.hasPO && it.firstPODate) {
      const kp = isoDay(it.firstPODate);
      if (!trendMap.has(kp)) trendMap.set(kp, { date: kp, pr: 0, po: 0 });
      trendMap.get(kp).po++;
    }
  }
  const trend = [...trendMap.values()].sort((a, b) => a.date.localeCompare(b.date));

  const statusMap = new Map();
  for (const it of items) {
    const k = it.status || '(Kosong)';
    statusMap.set(k, (statusMap.get(k) || 0) + 1);
  }
  const perStatus = [...statusMap.entries()].map(([status, count]) => ({ status, count })).sort((a, b) => b.count - a.count);

  return {
    total, withPO: withPO.length, outstanding: outstanding.length,
    valueTotal, valueOutstanding,
    avgLead, maxLead, medLead, serviceRatio, onTime,
    aging, achDist, perPIC, perEntity, trend, perStatus,
    cutoff,
  };
}

/* ---------- Demo data ---------- */
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function generateDemoData() {
  const rnd = mulberry32(20261130);
  const pick = arr => arr[Math.floor(rnd() * arr.length)];
  const entities = ENTITIES_DEFAULT;
  const pics = PICS_DEFAULT;
  const itemsName = [
    'Sparepart Excavator PC200', 'Oli Hydraulic Shell Tellus', 'Filter Udara Donaldson',
    'Ban Alloader 17.5-25', 'Kabel NYY 4x10mm', 'Bearing SKF 6205', 'Coolant Radiator',
    'Adaptor Hydraulic', 'Grease Multipurpose', 'Battery Truck 12V 100Ah', 'V-Belt Bando',
    'Sparepart Dump Truck HD785', 'Hose Hydraulic R2 1/2 inch', 'Lampu LED Perahu',
    'Grounding Cable', 'Fitting Stainless SS316', 'Tire Changer', 'Pompa Air Centrifugal',
    'Sensor Pressure Danfoss', 'Panel Listrik Distribution', 'Kompressor Sparepart',
    'Hydraulic Oil AW 68', 'Webbing Sling 4 Ton', 'Kunci Combination Set',
  ];
  const purposes = ['Operational Site', 'Maintenance Unit', 'General Affair', 'Project Expansion', 'Safety Stock'];
  const statuses = ['Approved', 'Approved', 'Approved', 'Submitted', 'Pending approval', 'Draft'];
  const today = new Date(); today.setHours(0, 0, 0, 0);

  const allpr = [], monitoring = [];
  const N = 900;
  for (let i = 0; i < N; i++) {
    const pr = 'PR-2026' + String(10000 + i);
    const daysAgo = Math.floor(rnd() * 150);
    const created = new Date(today - daysAgo * 86400000);
    const pic = pick(pics);
    const entity = pick(entities);
    const status = pick(statuses);
    const amount = Math.floor((50 + rnd() * 5000) * 25000 / 1000) * 1000;
    allpr.push({
      pr, name: pick(itemsName), preparer: pic, entity, status,
      created, submitted: new Date(created.getTime() + Math.floor(rnd() * 3) * 86400000),
      purpose: pick(purposes), amountIDR: amount, amountUSD: Math.round(amount / 15800),
      pendingApprover: rnd() > 0.7 ? pick(pics) : '',
    });
    if (status === 'Approved' && rnd() < 0.42) {
      const sla = rnd() < 0.3 ? 14 : 7;
      const lead = Math.max(1, Math.round(sla * (0.3 + rnd() * 1.4)));
      const poCreated = new Date(created.getTime() + lead * 86400000);
      if (poCreated > today) continue;
      monitoring.push({
        pr, entity, status, created,
        poCreated, leadTimeCol: lead,
        prProduct: allpr[allpr.length - 1].name,
        prAmount: amount, poAmount: amount, amountIDR: amount,
        poNumber: 'PO-2026' + String(50000 + i),
        poStatus: pick(['Closed', 'Open', 'Closed']),
        poOrderer: pic, contractType: pick(['Standard PO', 'Blanket PO']),
        vendor: pick(['PT Sumber Makmur', 'PT Trakindo Utama', 'PT United Tractors', 'CV Berkah Jaya', 'PT Hexindo Aditama']),
        requester: pic,
      });
    }
  }
  return { allpr, monitoring, meta: { monFile: 'DEMO Monitoring PR-PO.xlsx', allFile: 'DEMO All Company PR.xlsx', loadedAt: new Date().toISOString() } };
}

module.exports = {
  ENTITIES_DEFAULT, PICS_DEFAULT, AGING_BUCKETS, ACHIEVEMENT_TIERS,
  normKey, parseNum, parseDateVal, daysBetween, median, agingBucket, achievementPct,
  effectiveCutoff, buildModel, applyFilter, aggregate, generateDemoData, isoDay,
};
