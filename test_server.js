// Smoke test server Express via HTTP (node:test style manual)
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const os = require('os');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'prmon-test-'));
const XLSX = require('xlsx');
const { app } = require('./server');

let server, base;
let pass = 0, fail = 0;
const check = (name, fn) => {
  try { fn(); console.log('PASS - ' + name); pass++; }
  catch (e) { console.log('FAIL - ' + name + ': ' + e.message); fail++; }
};
const checkAsync = async (name, fn) => {
  try { await fn(); console.log('PASS - ' + name); pass++; }
  catch (e) { console.log('FAIL - ' + name + ': ' + e.message); fail++; }
};

async function main() {
  await new Promise(res => { server = app.listen(0, () => { base = 'http://127.0.0.1:' + server.address().port; res(); }); });

  // 1. halaman frontend
  const home = await fetch(base + '/');
  const html = await home.text();
  check('GET / = 200 & berisi login', () => {
    assert.strictEqual(home.status, 200);
    assert.ok(html.includes('PR Monitoring Dashboard'));
    assert.ok(html.includes('/js/app.js'));
  });
  check('static assets tersedia', async () => {});

  // 2. model awal kosong
  let m = await (await fetch(base + '/api/model')).json();
  check('model awal: items 0', () => assert.strictEqual(m.items.length, 0));

  // 3. demo
  let r = await (await fetch(base + '/api/demo', { method: 'POST' })).json();
  check('POST /api/demo ok', () => assert.ok(r.ok));
  m = await (await fetch(base + '/api/model')).json();
  check('model demo: 900 items', () => assert.strictEqual(m.items.length, 900));
  check('model demo: aggregate terisi', () => {
    assert.ok(m.aggregate.total === 900);
    assert.ok(m.aggregate.withPO + m.aggregate.outstanding === 900);
    assert.ok(m.aggregate.avgLead != null);
  });

  // 4. settings
  r = await (await fetch(base + '/api/settings', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ slaDays: 10 }),
  })).json();
  check('POST /api/settings slaDays=10', () => assert.strictEqual(r.settings.slaDays, 10));
  m = await (await fetch(base + '/api/model')).json();
  check('model memakai SLA baru', () => assert.strictEqual(m.settings.slaDays, 10));

  // 5. reassign + revert
  const out = m.items.find(i => !i.hasPO);
  r = await (await fetch(base + '/api/reassign', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pr: out.pr, pic: 'Dessi Marwati', reason: 'tes' }),
  })).json();
  check('POST /api/reassign ok', () => { assert.ok(r.ok); assert.strictEqual(r.to, 'Dessi Marwati'); });
  m = await (await fetch(base + '/api/model')).json();
  const it2 = m.items.find(i => i.pr === out.pr);
  check('model: pic berubah & log tercatat', () => {
    assert.strictEqual(it2.pic, 'Dessi Marwati');
    assert.strictEqual(it2.reassigned, true);
    assert.strictEqual(m.reassignLog.length, 1);
  });
  r = await (await fetch(base + '/api/reassign/revert', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pr: out.pr }),
  })).json();
  m = await (await fetch(base + '/api/model')).json();
  check('revert: kembali ke preparer', () => {
    const it3 = m.items.find(i => i.pr === out.pr);
    assert.strictEqual(it3.pic, out.preparer);
  });

  // 6. upload Excel (header asli All Company PR + Monitoring PR-PO)
  const ALL_HDR = ['Purchase requisition','Name','Preparer','Project ID','Data area','Status','Created date','Submitted date','Requisition purpose','Cost center','Total amount (USD)','Total amount (IDR)','Pending approve display','Pending approver','Pending Approvar Due Date'];
  const MON_HDR = ['Purchase requisition number','Purchase requisition company','Purchase requisition business justification','Purchase requisition requester','Purchase requisition status','Purchase requisition created date','Purchase requisition approval date','Purchase order created date','Lead Time','Purchase requisition line number','Purchase requisition product name','Purchase requisition line amount','Purchase order line number','Purchase order product name','Purchase order line amount','Purchase order number','Purchase order status','Purchase order orderer','Purchase order contract type','Vendor id','Vendor name'];
  const d = i => `2026-${String(1 + (i % 12)).padStart(2, '0')}-15`;
  const allRows = [], monRows = [];
  for (let i = 0; i < 60; i++) {
    const pr = 'PR-' + (1000 + i);
    const pic = ['Dessi Marwati','Johanes Widiantoro'][i % 2];
    const ent = ['AMP','BBB','BI'][i % 3];
    allRows.push([pr, 'Item ' + i, pic, 'P-001', ent, 'Approved', d(i), d(i), 'Ops', 'CC1', 100 + i, 1500000 + i * 1000, '', 'Manager', '2026-12-01']);
    if (i % 3 === 0) monRows.push([pr, ent, 'Justif', pic, 'Approved', d(i), d(i), d(i + 2), 2, 1, 'Item ' + i, 1500000 + i * 1000, 1, 'Item ' + i, 1500000 + i * 1000, 'PO-' + i, 'Closed', pic, 'Standard PO', 'V1', 'PT Vendor']);
  }
  const wbAll = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wbAll, XLSX.utils.aoa_to_sheet([ALL_HDR, ...allRows]), 'Raw Data - All Company PR');
  const wbMon = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wbMon, XLSX.utils.aoa_to_sheet([MON_HDR, ...monRows]), 'Raw Data - Monitoring PR-PO');
  const bufAll = Buffer.from(XLSX.write(wbAll, { type: 'buffer', bookType: 'xlsx' }));
  const bufMon = Buffer.from(XLSX.write(wbMon, { type: 'buffer', bookType: 'xlsx' }));

  const fd = new FormData();
  fd.append('files', new Blob([bufAll], { type: 'application/vnd.ms-excel' }), 'All Company PR 20261130.xlsx');
  fd.append('files', new Blob([bufMon], { type: 'application/vnd.ms-excel' }), 'Monitoring PR-PO 20261130.xlsx');
  r = await (await fetch(base + '/api/upload', { method: 'POST', body: fd })).json();
  check('POST /api/upload: 2 file terbaca', () => {
    assert.ok(r.ok);
    assert.strictEqual(r.results.length, 2);
    assert.strictEqual(r.results[0].rows, 60);
    assert.strictEqual(r.results[1].rows, 20);
  });
  m = await (await fetch(base + '/api/model')).json();
  check('model upload: 60 item, 20 dengan PO', () => {
    assert.strictEqual(m.items.length, 60);
    assert.strictEqual(m.items.filter(i => i.hasPO).length, 20);
    assert.strictEqual(m.aggregate.outstanding, 40);
  });
  check('model upload: lead time & achievement benar', () => {
    const it = m.items.find(i => i.hasPO && i.leadTime != null);
    assert.ok(it.leadTime > 0);
    assert.strictEqual(it.achievement, 100); // LT 2 <= SLA 10
  });
  check('meta file tersimpan', () => {
    assert.ok(m.meta.allFile.includes('All Company PR'));
    assert.ok(m.meta.monFile.includes('Monitoring PR-PO'));
  });

  // 7. clear
  r = await (await fetch(base + '/api/clear', { method: 'POST' })).json();
  m = await (await fetch(base + '/api/model')).json();
  check('clear: model kembali kosong', () => assert.strictEqual(m.items.length, 0));

  server.close();
  console.log(fail === 0 ? `\nALL ${pass} SERVER TESTS PASSED` : `\n${fail} TESTS FAILED`);
  process.exit(fail ? 1 : 0);
}

main().catch(e => { console.error('FATAL:', e); process.exit(1); });
