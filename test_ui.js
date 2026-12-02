// Smoke test UI dengan jsdom terhadap file dist final
const fs = require('fs');
const { JSDOM } = require('jsdom');

const html = fs.readFileSync(__dirname + '/dist/PR-Monitoring-Dashboard.html', 'utf8');

const virtualConsole = new (require('jsdom').VirtualConsole)();
virtualConsole.on('jsdomError', e => { if (!/Could not parse CSS|not implemented/i.test(String(e))) console.error('JSDOM ERR:', e.message); });
virtualConsole.on('error', (...a) => console.error('CONSOLE ERR:', ...a));

const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole });
const { window } = dom;
let fail = 0;
const check = (name, cond) => {
  console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name);
  if (!cond) fail++;
};

// canvas stub untuk Chart.js
window.HTMLCanvasElement.prototype.getContext = function () {
  return { canvas: this, clearRect(){}, save(){}, restore(){}, beginPath(){}, arc(){}, fill(){}, moveTo(){}, lineTo(){}, stroke(){}, closePath(){}, measureText: () => ({ width: 10 }), fillText(){}, set font(v){}, get font(){ return ''; }, set fillStyle(v){}, get fillStyle(){ return ''; }, set strokeStyle(v){}, get strokeStyle(){ return ''; }, set lineWidth(v){}, set globalAlpha(v){}, set textAlign(v){}, set textBaseline(v){}, translate(){}, rotate(){}, scale(){}, setTransform(){}, resetTransform(){}, drawImage(){}, getImageData(){ return { data: [] }; }, putImageData(){}, createImageData(){ return {}; }, setLineDash(){}, getLineDash(){ return []; }, rect(){}, clip(){}, quadraticCurveTo(){}, bezierCurveTo(){}, ellipse(){}, isPointInPath(){ return false; }, getParameter(){ return ''; }, createLinearGradient(){ return { addColorStop(){} }; }, createRadialGradient(){ return { addColorStop(){} }; }, devicePixelRatio: 1 };
};
window.addEventListener('error', e => console.error('WINDOW ERR:', e.message, e.error && e.error.stack ? '\n' + e.error.stack.split('\n').slice(0,4).join('\n') : ''));

setTimeout(() => {
  try {
    const doc = window.document;
    check('login page tampil', doc.querySelector('.login-card') !== null);
    check('logo Petrindo di login', doc.querySelector('.login-logo') !== null);

    // login sebagai Kasi
    doc.querySelector('.role-kasi').click();
    check('shell tampil (sidebar)', doc.querySelector('.sidebar') !== null);

    // belum ada data → empty state
    check('empty state muncul', doc.querySelector('.empty-state') !== null);

    // muat demo
    doc.querySelector('#emptyDemo').click();
    check('dashboard KPI tampil', doc.querySelectorAll('.kpi').length >= 5);
    const kpiVals = [...doc.querySelectorAll('.kpi-value')].map(e => e.textContent);
    console.log('   KPI:', kpiVals.join(' | '));
    check('KPI total > 0', kpiVals[0] && kpiVals[0] !== '0');

    // navigasi semua view
    for (const id of ['workload','outstanding','detail','leadtime','mypic','reassign','data','dashboard']) {
      doc.getElementById('nav-' + id).click();
      const content = doc.getElementById('view');
      check('view ' + id + ' ter-render', content && content.innerHTML.length > 200);
    }

    // view reassign: lakukan reassignment
    doc.getElementById('nav-reassign').click();
    const sel = doc.querySelector('.re-picsel');
    const btn = doc.querySelector('.re-go');
    check('reassign: pilihan PIC tersedia', sel && sel.options.length > 1);
    sel.value = sel.options[1].value;
    btn.click();
    check('reassign: chip reassigned muncul', doc.querySelector('.chip-purple') !== null);

    // logout → kembali ke login
    doc.getElementById('btnLogout').click();
    check('logout kembali ke login', doc.querySelector('.login-card') !== null);

    // login sebagai Staff → dashboard PIC pribadi
    doc.querySelector('.role-staff').click();
    const picSel = doc.getElementById('loginPic');
    picSel.value = picSel.options[0].value;
    doc.getElementById('loginGo').click();
    check('staff: shell tampil', doc.querySelector('.sidebar') !== null);
    const navIds = [...doc.querySelectorAll('.nav-item')].map(b => b.dataset.view);
    check('staff: tanpa menu reassign/data', !navIds.includes('reassign') && !navIds.includes('data'));
    doc.getElementById('nav-mypic').click();
    check('staff: dashboard PIC tampil', doc.getElementById('myTable') !== null);
    check('staff: filter tanggal disembunyikan', doc.getElementById('dateRangeWrap').style.display === 'none');

    console.log(fail === 0 ? '\nUI SMOKE TEST PASSED' : `\n${fail} UI TESTS FAILED`);
    process.exit(fail ? 1 : 0);
  } catch (e) {
    console.error('FATAL:', e);
    process.exit(1);
  }
}, 400);
