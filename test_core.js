// Smoke test core.js: demo model + parsing workbook dengan header asli
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// stub localStorage
const store = {};
const localStorage = {
  getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: k => { delete store[k]; },
};

const XLSX = require(path.join(__dirname, 'vendor', 'xlsx.full.min.js'));

const ctx = { console, localStorage, XLSX, Date, Math, JSON, isNaN, parseFloat, parseInt, Number, String, Array, Object, Set, Map, Infinity };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'src', 'core.js'), 'utf8'), ctx);

let fail = 0;
const check = (name, cond) => {
  console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name);
  if (!cond) fail++;
};

// ---------- 1. Demo data pipeline ----------
const demo = vm.runInContext('generateDemoData()', ctx);
check('demo: allpr > 500', demo.allpr.length > 500);
check('demo: monitoring > 100', demo.monitoring.length > 100);

vm.runInContext('APP.allpr = __demo.allpr; APP.monitoring = __demo.monitoring;', Object.assign(ctx, { __demo: demo }));
ctx.__demo = demo;
vm.runInContext('APP.allpr = __demo.allpr; APP.monitoring = __demo.monitoring;', ctx);
const model = vm.runInContext('buildModel()', ctx);
check('model: items == allpr', model.items.length === demo.allpr.length);
ctx.__model = model;
const agg = vm.runInContext('aggregate(applyFilter(__model.items), __model.cutoff, APP.settings.slaDays)', ctx);
check('agg: total > 0', agg.total > 0);
check('agg: withPO + outstanding == total', agg.withPO + agg.outstanding === agg.total);
check('agg: avgLead != null', agg.avgLead != null);
check('agg: serviceRatio 0..100', agg.serviceRatio >= 0 && agg.serviceRatio <= 100);
check('agg: aging buckets sum == outstanding', agg.aging.reduce((s, a) => s + a.count, 0) === agg.outstanding);
check('agg: perPIC > 5', agg.perPIC.length > 5);
check('agg: perEntity == 14', agg.perEntity.length === 14);
check('agg: trend > 10 hari', agg.trend.length > 10);
check('agg: achDist sum == withPO', agg.achDist.reduce((s, a) => s + a.count, 0) === agg.withPO);

// ---------- 2. Reassignment ----------
vm.runInContext('APP.session = { role: "kasi", name: "Kasi Test" };', ctx);
const anyOut = model.items.find(i => !i.hasPO);
vm.runInContext('reassignPR(__pr, "Dessi Marwati", "tes")', Object.assign(ctx, { __pr: anyOut.pr }));
const m2 = vm.runInContext('buildModel()', ctx);
const it2 = m2.items.find(i => i.pr === anyOut.pr);
check('reassign: pic berubah', it2.pic === 'Dessi Marwati');
check('reassign: flag reassigned', it2.reassigned === true);
const logLen = vm.runInContext('APP.reassignLog.length', ctx);
check('reassign: log ada', logLen === 1);
vm.runInContext('revertPR(__pr)', ctx);
const it3 = vm.runInContext('buildModel()', ctx).items.find(i => i.pr === anyOut.pr);
check('revert: kembali ke preparer', it3.pic === anyOut.preparer);

// ---------- 3. Parsing workbook dgn header asli ----------
const ALL_HDR = ['Purchase requisition','Name','Preparer','Project ID','Data area','Status','Created date','Submitted date','Requisition purpose','Cost center','Total amount (USD)','Total amount (IDR)','Pending approve display','Pending approver','Pending Approvar Due Date'];
const MON_HDR = ['Purchase requisition number','Purchase requisition company','Purchase requisition business justification','Purchase requisition requester','Purchase requisition status','Purchase requisition created date','Purchase requisition approval date','Purchase order created date','Lead Time','Purchase requisition line number','Purchase requisition product name','Purchase requisition line amount','Purchase order line number','Purchase order product name','Purchase order line amount','Purchase order number','Purchase order status','Purchase order orderer','Purchase order contract type','Vendor id','Vendor name'];
const d = s => `2026-${String(1 + (s % 12)).padStart(2, '0')}-15`;
const allRows = [];
const monRows = [];
for (let i = 0; i < 50; i++) {
  const pr = 'PR-' + (1000 + i);
  const pic = ['Dessi Marwati','Johanes Widiantoro'][i % 2];
  const ent = ['AMP','BBB','BI'][i % 3];
  allRows.push([pr, 'Item ' + i, pic, 'P-001', ent, 'Approved', d(i), d(i), 'Ops', 'CC1', 100 + i, 1500000 + i * 1000, '', 'Manager', '2026-12-01']);
  if (i % 3 === 0) {
    monRows.push([pr, ent, 'Justif', pic, 'Approved', d(i), d(i), d(i + 2), 2, 1, 'Item ' + i, 1500000 + i * 1000, 1, 'Item ' + i, 1500000 + i * 1000, 'PO-' + i, 'Closed', pic, 'Standard PO', 'V1', 'PT Vendor']);
  }
}
const wbAll = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wbAll, XLSX.utils.aoa_to_sheet([ALL_HDR, ...allRows]), 'Raw Data - All Company PR');
const wbMon = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wbMon, XLSX.utils.aoa_to_sheet([MON_HDR, ...monRows]), 'Raw Data - Monitoring PR-PO');
const bufAll = XLSX.write(wbAll, { type: 'array', bookType: 'xlsx' });
const bufMon = XLSX.write(wbMon, { type: 'array', bookType: 'xlsx' });

ctx.__bufAll = bufAll; ctx.__bufMon = bufMon;
const pAll = vm.runInContext('normalizeAllPR(parseWorkbookAllPR(__bufAll).rows)', ctx);
const pMon = vm.runInContext('normalizeMonitoring(parseWorkbookMonitoring(__bufMon).rows)', ctx);
check('parse: allpr 50', pAll.length === 50);
check('parse: monitoring 17', pMon.length === 17);
check('parse: tanggal terbaca', pAll[0].created instanceof Date && pAll[0].created.getFullYear() === 2026);
check('parse: entity', pAll[0].entity === 'AMP');
check('parse: pic', pAll[0].preparer === 'Dessi Marwati');
check('parse: amount', pAll[0].amountIDR === 1500000);
check('parse: poNumber', pMon[0].poNumber === 'PO-0');

ctx.__pAll = pAll; ctx.__pMon = pMon;
vm.runInContext('APP.allpr = __pAll; APP.monitoring = __pMon;', ctx);
const m3 = vm.runInContext('buildModel()', ctx);
check('model2: 50 item', m3.items.length === 50);
const withPO = m3.items.filter(i => i.hasPO).length;
check('model2: 17 dengan PO', withPO === 17);
const itLT = m3.items.find(i => i.hasPO && i.leadTime != null);
check('model2: leadTime > 0', itLT && itLT.leadTime > 0);
ctx.__m3 = m3;
const a3 = vm.runInContext('aggregate(applyFilter(__m3.items), __m3.cutoff, 7)', ctx);
check('model2: serviceRatio 100 (semua LT=2 <= SLA 7)', a3.serviceRatio === 100);
check('model2: outstanding == 33', a3.outstanding === 33);
const aging90 = a3.aging;
check('model2: cutoff otomatis = max created', m3.cutoff.getFullYear() === 2026);

// filter tanggal
vm.runInContext('APP.filter = { from: new Date(2026,0,1), to: new Date(2026,2,1), entity: "", pic: "", q: "", aging: "" };', ctx);
const f1 = vm.runInContext('applyFilter(__m3.items).length', ctx);
check('filter tanggal Jan-Feb: 10 PR (5+5)', f1 === 10);
vm.runInContext('APP.filter = { from: null, to: null, entity: "AMP", pic: "", q: "", aging: "" };', ctx);
const f2 = vm.runInContext('applyFilter(__m3.items).length', ctx);
check('filter entity AMP: 17', f2 === 17);

console.log(fail === 0 ? '\nALL TESTS PASSED' : `\n${fail} TESTS FAILED`);
process.exit(fail ? 1 : 0);
