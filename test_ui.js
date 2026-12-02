const fs = require('fs');
const path = require('path');
const os = require('os');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'prmon-ui-'));
const { JSDOM, VirtualConsole } = require('jsdom');
const { app } = require('/workspace/github__procurementsm12__Dashboard-monitoring-PR/server');

let fail = 0, pass = 0;
const check = (name, cond) => { console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name); cond ? pass++ : fail++; };

const vc = new VirtualConsole();
vc.on('jsdomError', e => { if (!/Could not parse CSS|not implemented|ResizeObserver/i.test(String(e))) console.error('JSDOM ERR:', e.message); });

async function main() {
  const server = app.listen(0, () => {});
  await new Promise(r => server.on('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;

  await fetch(base + '/api/demo', { method: 'POST' });

  const html = await (await fetch(base + '/')).text();
  let baseRef = base;
  const dom = new JSDOM(html, { url: base, runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(window) {
      window.fetch = (u, o) => fetch(u.startsWith('http') ? u : baseRef + u, o);
    } });
  const { window } = dom;
  window.HTMLCanvasElement.prototype.getContext = function () {
    const stub = { canvas: this, measureText: () => ({ width: 10 }), getParameter: () => '', createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), getImageData: () => ({ data: [] }) };
    return new Proxy(stub, { get: (t, k) => t[k] !== undefined ? t[k] : (() => {}), set: () => true });
  };
  window.Error.prototype.stack = window.Error.prototype.stack;

  await new Promise(r => setTimeout(r, 600));

  const doc = window.document;
  check('login tampil', doc.querySelector('.login-card') !== null);
  check('logo Petrindo di login', doc.querySelector('.login-logo') !== null);

  doc.querySelector('.role-kasi').click();
  check('shell tampil', doc.querySelector('.sidebar') !== null);
  check('dashboard KPI tampil (demo 900)', [...doc.querySelectorAll('.kpi-value')].some(e => e.textContent === '900'));

  for (const id of ['workload', 'outstanding', 'detail', 'leadtime', 'mypic', 'reassign', 'data']) {
    doc.getElementById('nav-' + id).click();
    check('view ' + id + ' ter-render', doc.getElementById('view').innerHTML.length > 300);
  }

  // reassignment end-to-end via UI
  doc.getElementById('nav-reassign').click();
  const sel = doc.querySelector('.re-picsel');
  const btn = doc.querySelector('.re-go');
  check('reassign: opsi PIC tersedia', sel && sel.options.length > 1);
  sel.value = sel.options[1].value;
  btn.click();
  await new Promise(r => setTimeout(r, 500));
  check('reassign: chip reassigned muncul', doc.querySelector('.chip-purple') !== null);

  doc.getElementById('btnLogout').click();
  check('logout → login', doc.querySelector('.login-card') !== null);

  doc.querySelector('.role-staff').click();
  const picSel = doc.getElementById('loginPic');
  picSel.value = picSel.options[0].value;
  doc.getElementById('loginGo').click();
  await new Promise(r => setTimeout(r, 300));
  check('staff: sidebar tampil', doc.querySelector('.sidebar') !== null);
  const navIds = [...doc.querySelectorAll('.nav-item')].map(b => b.dataset.view);
  check('staff: tanpa menu reassign', !navIds.includes('reassign'));
  check('staff: filter tanggal hidden', doc.getElementById('dateRangeWrap').style.display === 'none');
  doc.getElementById('nav-mypic').click();
  check('staff: dashboard PIC tampil', doc.getElementById('myTable') !== null);

  server.close();
  console.log(fail === 0 ? `\nUI SMOKE TEST PASSED (${pass} checks)` : `\n${fail} UI TESTS FAILED`);
  process.exit(fail ? 1 : 0);
}
main().catch(e => { console.error('FATAL:', e); process.exit(1); });
