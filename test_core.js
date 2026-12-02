// Smoke test modul core (murni, tanpa server)
const assert = require('assert');
const core = require('./src/core');

let pass = 0, fail = 0;
const check = (name, fn) => {
  try { fn(); console.log('PASS - ' + name); pass++; }
  catch (e) { console.log('FAIL - ' + name + ': ' + e.message); fail++; }
};

const demo = core.generateDemoData();
check('demo: allpr > 500', () => assert.ok(demo.allpr.length > 500));
check('demo: monitoring > 100', () => assert.ok(demo.monitoring.length > 100));

const settings = { slaDays: 7, cutoff: 'auto' };
const model = core.buildModel(demo.allpr, demo.monitoring, {}, settings);
check('model: items == allpr', () => assert.strictEqual(model.items.length, demo.allpr.length));

const agg = core.aggregate(model.items, model.cutoff, settings.slaDays);
check('agg: withPO + outstanding == total', () => assert.strictEqual(agg.withPO + agg.outstanding, agg.total));
check('agg: avgLead != null', () => assert.ok(agg.avgLead != null));
check('agg: serviceRatio 0..100', () => assert.ok(agg.serviceRatio >= 0 && agg.serviceRatio <= 100));
check('agg: aging buckets sum == outstanding', () => assert.strictEqual(agg.aging.reduce((s, a) => s + a.count, 0), agg.outstanding));
check('agg: perPIC > 5', () => assert.ok(agg.perPIC.length > 5));
check('agg: perEntity == 14', () => assert.strictEqual(agg.perEntity.length, 14));
check('agg: trend > 10', () => assert.ok(agg.trend.length > 10));
check('agg: achDist sum == withPO', () => assert.strictEqual(agg.achDist.reduce((s, a) => s + a.count, 0), agg.withPO));

check('reassign via override: pic berubah', () => {
  const anyOut = model.items.find(i => !i.hasPO);
  const m2 = core.buildModel(demo.allpr, demo.monitoring, { [anyOut.pr]: { pic: 'Dessi Marwati' } }, settings);
  const it2 = m2.items.find(i => i.pr === anyOut.pr);
  assert.strictEqual(it2.pic, 'Dessi Marwati');
  assert.strictEqual(it2.reassigned, true);
});

check('achievement: LT 7 & SLA 7 = 100%', () => assert.strictEqual(core.achievementPct(7, 7), 100));
check('achievement: LT 10 & SLA 7 = 75%', () => assert.strictEqual(core.achievementPct(10, 7), 75));
check('achievement: LT 22 & SLA 7 = 0%', () => assert.strictEqual(core.achievementPct(22, 7), 0));
check('aging bucket: 95 hari = gt90', () => assert.strictEqual(core.agingBucket(95).key, 'gt90'));

// parseDateVal
check('parseDateVal: dd/mm/yyyy', () => {
  const d = core.parseDateVal('15/03/2026');
  assert.strictEqual(d.getFullYear(), 2026);
  assert.strictEqual(d.getMonth(), 2);
});
check('parseNum: format IDR', () => assert.strictEqual(core.parseNum('Rp 1.500.000'), 1500000));

// filter
check('filter: entity', () => {
  const f = core.applyFilter(model.items, { entity: 'AMP' });
  assert.ok(f.every(i => i.entity === 'AMP'));
  assert.ok(f.length > 0);
});
check('filter: q pencarian', () => {
  const target = model.items[0].pic;
  const f = core.applyFilter(model.items, { q: target.toLowerCase() });
  assert.ok(f.length > 0);
});

console.log(fail === 0 ? `\nALL ${pass} CORE TESTS PASSED` : `\n${fail} TESTS FAILED`);
process.exit(fail ? 1 : 0);
