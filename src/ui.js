/* =========================================================
   PR MONITORING DASHBOARD — UI
   Login, navigasi, views, charts, tabel
   ========================================================= */

'use strict';

/* ---------- Role & Permission ---------- */
const ROLES = {
  superadmin: { label: 'Superadmin', canUpload: true, canReassign: true, canFilterDate: true, seeAll: true, canSettings: true, scope: 'all' },
  kasi:       { label: 'Kasi / Kabag / Kadep', canUpload: true, canReassign: true, canFilterDate: true, seeAll: true, canSettings: false, scope: 'all' },
  staff:      { label: 'Staff Procurement', canUpload: false, canReassign: false, canFilterDate: false, seeAll: false, canSettings: false, scope: 'own' },
};

function canDo(key) {
  const s = APP.session;
  if (!s) return false;
  return !!ROLES[s.role][key];
}

/* ---------- Login ---------- */
function renderLogin() {
  const app = document.getElementById('app');
  const picOptions = PICS_DEFAULT.map(p => `<option value="${esc(p)}">${esc(p)}</option>`).join('');
  app.innerHTML = `
  <div class="login-wrap">
    <div class="login-card">
      <img src="${LOGO_B64}" alt="Petrindo" class="login-logo">
      <h1>PR Monitoring Dashboard</h1>
      <p class="login-sub">Monitoring Purchase Requisition &mdash; Purchase Order<br>Lead Time berbasis SLA &middot; Distribusi PIC &middot; Workload</p>
      <div class="role-grid">
        <button class="role-btn role-staff" data-role="staff">
          <span class="role-ic">&#128100;</span>
          <span class="role-name">Staff Procurement</span>
          <span class="role-desc">Dashboard PR pribadi</span>
        </button>
        <button class="role-btn role-kasi" data-role="kasi">
          <span class="role-ic">&#128188;</span>
          <span class="role-name">Kasi / Kabag / Kadep</span>
          <span class="role-desc">Monitoring tim &amp; reassignment</span>
        </button>
        <button class="role-btn role-admin" data-role="superadmin">
          <span class="role-ic">&#9881;&#65039;</span>
          <span class="role-name">Superadmin</span>
          <span class="role-desc">Akses penuh &amp; kelola data</span>
        </button>
      </div>
      <div id="loginPicArea" style="display:none">
        <label class="lbl">Pilih nama Anda (PIC Procurement)</label>
        <select id="loginPic" class="input">${picOptions}</select>
        <button class="btn btn-primary btn-block" id="loginGo">Masuk sebagai Staff</button>
      </div>
      <div class="login-hint">Data (jika sudah pernah dimuat) tersimpan otomatis di browser ini.</div>
    </div>
  </div>`;
  document.querySelectorAll('.role-btn').forEach(b => {
    b.addEventListener('click', () => {
      const role = b.dataset.role;
      if (role === 'staff') {
        const area = document.getElementById('loginPicArea');
        area.style.display = area.style.display === 'none' ? 'block' : 'none';
      } else {
        setSession({ role, name: ROLES[role].label });
      }
    });
  });
  document.getElementById('loginGo').addEventListener('click', () => {
    const pic = document.getElementById('loginPic').value;
    setSession({ role: 'staff', name: pic });
  });
}

function setSession(sess) {
  APP.session = sess;
  LS.set('session', sess);
  initShell();
  go('dashboard');
}

function logout() {
  APP.session = null;
  LS.del('session');
  renderLogin();
}

/* ---------- Shell ---------- */
const NAV = [
  { id: 'dashboard',  label: 'Dashboard Utama',   icon: '&#128202;', roles: ['superadmin','kasi','staff'] },
  { id: 'workload',   label: 'Distribusi & Workload PIC', icon: '&#9878;&#65039;', roles: ['superadmin','kasi'] },
  { id: 'outstanding',label: 'Outstanding by Item PR', icon: '&#128220;', roles: ['superadmin','kasi'] },
  { id: 'detail',     label: 'PR Outstanding Detail', icon: '&#128269;', roles: ['superadmin','kasi'] },
  { id: 'leadtime',   label: 'KPI Lead Time PR-PO', icon: '&#9201;&#65039;', roles: ['superadmin','kasi','staff'] },
  { id: 'mypic',      label: 'Dashboard PIC',     icon: '&#128100;', roles: ['superadmin','kasi','staff'] },
  { id: 'reassign',   label: 'Reassignment PR',   icon: '&#128257;', roles: ['superadmin','kasi'] },
  { id: 'data',       label: 'Sumber Data & Pengaturan', icon: '&#128190;', roles: ['superadmin','kasi'] },
];

function initShell() {
  const s = APP.session;
  const app = document.getElementById('app');
  const navHtml = NAV.filter(n => n.roles.includes(s.role)).map(n => `
    <button class="nav-item" data-view="${n.id}" id="nav-${n.id}">
      <span class="nav-ic">${n.icon}</span><span>${n.label}</span>
    </button>`).join('');

  app.innerHTML = `
  <aside class="sidebar">
    <div class="side-logo"><img src="${LOGO_B64}" alt="Petrindo"></div>
    <div class="side-title">PR Monitoring</div>
    <nav class="nav">${navHtml}</nav>
    <div class="side-user">
      <div class="side-user-name">${esc(s.name)}</div>
      <div class="side-user-role">${esc(ROLES[s.role].label)}</div>
      <button class="btn btn-ghost btn-sm btn-block" id="btnLogout">Keluar</button>
    </div>
  </aside>
  <main class="main">
    <header class="topbar">
      <div class="topbar-title" id="topbarTitle">Dashboard</div>
      <div class="topbar-tools">
        <div class="daterange" id="dateRangeWrap" style="${canDo('canFilterDate') ? '' : 'display:none'}">
          <label>Dari</label><input type="date" id="fFrom" class="input input-sm">
          <label>s/d</label><input type="date" id="fTo" class="input input-sm">
          <button class="btn btn-sm btn-primary" id="btnApplyDate">Terapkan</button>
          <button class="btn btn-sm btn-ghost" id="btnResetDate">Reset</button>
        </div>
        <span class="badge badge-role">${esc(ROLES[s.role].label)}</span>
      </div>
    </header>
    <div class="content" id="view"></div>
  </main>`;

  document.querySelectorAll('.nav-item').forEach(b => b.addEventListener('click', () => go(b.dataset.view)));
  document.getElementById('btnLogout').addEventListener('click', logout);
  const drw = document.getElementById('dateRangeWrap');
  if (drw) {
    document.getElementById('btnApplyDate').addEventListener('click', () => {
      const from = document.getElementById('fFrom').value;
      const to = document.getElementById('fTo').value;
      APP.filter.from = from ? new Date(from + 'T00:00:00') : null;
      APP.filter.to = to ? new Date(to + 'T00:00:00') : null;
      go(APP.currentView || 'dashboard');
    });
    document.getElementById('btnResetDate').addEventListener('click', () => {
      APP.filter.from = APP.filter.to = null;
      document.getElementById('fFrom').value = '';
      document.getElementById('fTo').value = '';
      go(APP.currentView || 'dashboard');
    });
  }
}

function go(view) {
  APP.currentView = view;
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  const nav = NAV.find(n => n.id === view);
  const titleEl = document.getElementById('topbarTitle');
  if (titleEl && nav) titleEl.innerHTML = nav.icon + ' ' + nav.label;
  const el = document.getElementById('view');
  for (const c of Object.values(APP.charts)) { try { c.destroy(); } catch (e) {} }
  APP.charts = {};
  if (!APP.allpr.length && view !== 'data') {
    renderNoData();
    return;
  }
  switch (view) {
    case 'dashboard':   renderDashboard(el); break;
    case 'workload':    renderWorkload(el); break;
    case 'outstanding': renderOutstanding(el); break;
    case 'detail':      renderDetail(el); break;
    case 'leadtime':    renderLeadTime(el); break;
    case 'mypic':       renderMyPIC(el); break;
    case 'reassign':    renderReassign(el); break;
    case 'data':        renderData(el); break;
    default:            renderDashboard(el);
  }
}

function renderNoData() {
  const el = document.getElementById('view');
  el.innerHTML = `
  <div class="empty-state card">
    <img src="${LOGO_B64}" alt="Petrindo" class="empty-logo">
    <h2>Belum ada data</h2>
    <p>Muat file <b>Monitoring PR-PO</b> dan <b>All Company PR</b> (format .xlsx / .csv) untuk memulai,
    atau gunakan data contoh untuk melihat cara kerja dashboard.</p>
    <div class="row gap">
      <button class="btn btn-primary" id="emptyUpload">&#128193; Muat File Excel</button>
      <button class="btn btn-outline" id="emptyDemo">&#9889; Muat Data Contoh</button>
    </div>
    <input type="file" id="emptyFile" accept=".xlsx,.xls,.csv" multiple style="display:none">
  </div>`;
  document.getElementById('emptyUpload').addEventListener('click', () => document.getElementById('emptyFile').click());
  document.getElementById('emptyDemo').addEventListener('click', loadDemo);
  document.getElementById('emptyFile').addEventListener('change', onFileUpload);
}

function loadDemo() {
  const d = generateDemoData();
  APP.allpr = d.allpr;
  APP.monitoring = d.monitoring;
  APP.meta = d.meta;
  persistData();
  go('dashboard');
}

/* ---------- Upload handler ---------- */
function onFileUpload(ev) {
  const files = [...ev.target.files];
  if (!files.length) return;
  handleFiles(files);
}
function handleFiles(files) {
  const toast = showToast('Membaca file...', true);
  let pending = files.length;
  const results = {};
  files.forEach(f => {
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const buf = new Uint8Array(e.target.result);
        const name = normKey(f.name);
        const isMon = name.includes('monitoring') || name.includes('prpo') || name.includes('pr-po');
        const parsed = isMon ? parseWorkbookMonitoring(buf) : parseWorkbookAllPR(buf);
        results[f.name] = { isMon, n: parsed.rows.length };
        if (isMon) { APP.monitoring = normalizeMonitoring(parsed.rows); APP.meta.monFile = f.name; }
        else { APP.allpr = normalizeAllPR(parsed.rows); APP.meta.allFile = f.name; }
      } catch (err) {
        results[f.name] = { error: err.message };
      }
      if (--pending === 0) {
        toast.hide();
        APP.meta.loadedAt = new Date().toISOString();
        const ok = persistData();
        const summary = Object.entries(results).map(([k, v]) =>
          v.error ? `&#10060; ${esc(k)}: ${esc(v.error)}` : `&#9989; ${esc(k)}: ${fmtNum(v.n)} baris (${v.isMon ? 'Monitoring PR-PO' : 'All Company PR'})`
        ).join('<br>');
        showToast(summary + (ok ? '' : '<br>&#9888;&#65039; Data besar — tidak tersimpan permanen di browser'), false, 8000);
        go('dashboard');
      }
    };
    reader.readAsArrayBuffer(f);
  });
}

function showToast(html, sticky, ms) {
  let t = document.getElementById('toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    document.body.appendChild(t);
  }
  t.innerHTML = html;
  t.classList.add('show');
  let timer = null;
  if (!sticky && ms !== 0) timer = setTimeout(() => t.classList.remove('show'), ms || 3500);
  return { hide: () => { if (timer) clearTimeout(timer); t.classList.remove('show'); } };
}

/* ---------- Komponen UI ---------- */
function kpiCard(label, value, sub, color, icon) {
  return `
  <div class="kpi" style="--kpi-color:${color}">
    <div class="kpi-top"><span class="kpi-label">${label}</span><span class="kpi-ic">${icon || ''}</span></div>
    <div class="kpi-value">${value}</div>
    <div class="kpi-sub">${sub || ''}</div>
  </div>`;
}
function sectionTitle(t, extra) {
  return `<div class="sec-head"><h3>${t}</h3><div class="sec-extra">${extra || ''}</div></div>`;
}
function tableWrap(id, headers, rowsHtml, emptyMsg) {
  if (!rowsHtml) return `<div class="empty-mini">${emptyMsg || 'Tidak ada data'}</div>`;
  return `<div class="tbl-wrap"><table class="tbl" id="${id}">
    <thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rowsHtml}</tbody></table></div>`;
}
function scopeItems() {
  const model = buildModel();
  let items = applyFilter(model.items);
  if (APP.session.role === 'staff') items = items.filter(i => i.pic === APP.session.name);
  return { model, items };
}
function entityOptions(selected) {
  const ents = [...new Set(APP.allpr.map(r => r.entity).filter(Boolean))].sort();
  return ents.map(e => `<option value="${esc(e)}" ${e === selected ? 'selected' : ''}>${esc(e)}</option>`).join('');
}
function picOptions(selected) {
  const pics = [...new Set(APP.allpr.map(r => r.preparer).filter(Boolean))].sort();
  return pics.map(p => `<option value="${esc(p)}" ${p === selected ? 'selected' : ''}>${esc(p)}</option>`).join('');
}

/* ---------- VIEW: Dashboard Utama ---------- */
function renderDashboard(el) {
  const { model, items } = scopeItems();
  const agg = aggregate(items, model.cutoff, APP.settings.slaDays);
  const srVal = agg.serviceRatio == null ? '-' : fmtNum(agg.serviceRatio, 1) + '%';
  const srColor = agg.serviceRatio == null ? '#999' : agg.serviceRatio >= 80 ? '#22a06b' : agg.serviceRatio >= 60 ? '#f5b544' : '#d64545';
  const isStaff = APP.session.role === 'staff';

  el.innerHTML = `
  <div class="kpi-grid">
    ${kpiCard(isStaff ? 'Total Item PR Saya' : 'Total Item PR', fmtNum(agg.total), `Outstanding ${fmtNum(agg.outstanding)} item`, '#0e7490', '&#128203;')}
    ${kpiCard('PR Sudah PO', fmtNum(agg.withPO), agg.total ? fmtNum(agg.withPO / agg.total * 100, 1) + '% dari total' : '', '#22a06b', '&#9989;')}
    ${kpiCard('PR Outstanding', fmtNum(agg.outstanding), fmtIDR(agg.valueOutstanding), '#d64545', '&#9203;')}
    ${kpiCard('Avg Lead Time PR-PO', agg.avgLead == null ? '-' : fmtNum(agg.avgLead, 1) + ' hari', `SLA target ${APP.settings.slaDays} hari`, '#7c5cff', '&#128340;')}
    ${kpiCard('Service Ratio (SLA)', srVal, 'Target &ge; 80%', srColor, '&#127919;')}
  </div>

  <div class="grid-2">
    <div class="card">
      ${sectionTitle('Tren PR Terbit vs PO Terbit (harian)')}
      <div class="chart-box"><canvas id="chTrend"></canvas></div>
    </div>
    <div class="card">
      ${sectionTitle('Aging PR Outstanding')}
      <div class="chart-box chart-sm"><canvas id="chAging"></canvas></div>
    </div>
  </div>

  <div class="grid-2">
    <div class="card">
      ${sectionTitle(`Outstanding per ${isStaff ? 'Entity (PR Saya)' : 'PIC Procurement'}`, isStaff ? '' : `<button class="btn btn-sm btn-ghost" id="btnGoWorkload">Lihat detail &#8594;</button>`)}
      <div class="chart-box chart-sm"><canvas id="chPIC"></canvas></div>
    </div>
    <div class="card">
      ${sectionTitle('Top 10 Outstanding per Entity')}
      <div class="chart-box chart-sm"><canvas id="chEntity"></canvas></div>
    </div>
  </div>

  <div class="card">
    ${sectionTitle(isStaff ? 'PR Outstanding Saya (Prioritas)' : 'PR Outstanding Terlama (Prioritas)', `<button class="btn btn-sm btn-outline" id="btnExpOut">&#11015;&#65039; Export</button>`)}
    <div id="dashOutstanding"></div>
  </div>`;

  const trend = agg.trend.slice(-60);
  drawLine('chTrend', trend.map(t => t.date), [
    { label: 'PR Terbit', data: trend.map(t => t.pr), color: '#0e7490' },
    { label: 'PO Terbit', data: trend.map(t => t.po), color: '#22a06b' },
  ]);
  drawDoughnut('chAging', agg.aging.map(a => a.label), agg.aging.map(a => a.count), agg.aging.map(a => a.color));
  const picData = isStaff
    ? agg.perEntity.slice(0, 10)
    : agg.perPIC.slice(0, 10);
  drawBarH('chPIC', picData.map(p => isStaff ? p.entity : p.pic), [
    { label: 'PR with PO', data: picData.map(p => p.withPO), color: '#22a06b' },
    { label: 'Outstanding', data: picData.map(p => p.outstanding), color: '#d64545' },
  ]);
  const ent10 = agg.perEntity.slice(0, 10);
  drawBarH('chEntity', ent10.map(e => e.entity), [
    { label: 'Outstanding', data: ent10.map(e => e.outstanding), color: '#f07b3c' },
    { label: 'PR with PO', data: ent10.map(e => e.withPO), color: '#0e7490' },
  ]);

  const worst = [...items.filter(i => !i.hasPO)].sort((a, b) => (b.aging || 0) - (a.aging || 0)).slice(0, 15);
  document.getElementById('dashOutstanding').innerHTML = tableWrap('tOut',
    ['PR Number', 'Nama / Item', 'PIC', 'Entity', 'Tgl PR', 'Aging', 'Kategori', 'Nilai (IDR)'],
    worst.map(it => `<tr>
      <td class="mono">${esc(it.pr)}</td><td>${esc(it.name)}</td><td>${esc(it.pic)}</td>
      <td><span class="chip">${esc(it.entity)}</span></td><td>${fmtDate(it.created)}</td>
      <td class="${(it.aging || 0) >= 60 ? 'txt-red' : (it.aging || 0) >= 30 ? 'txt-orange' : ''}">${it.aging == null ? '-' : fmtNum(it.aging) + ' hari'}</td>
      <td><span class="dot" style="background:${agingBucket(it.aging).color}"></span>${esc(it.agingCat)}</td>
      <td class="num">${fmtIDR(it.amountIDR)}</td></tr>`).join(''),
    'Tidak ada PR outstanding');

  const btnW = document.getElementById('btnGoWorkload');
  if (btnW) btnW.addEventListener('click', () => go('workload'));
  document.getElementById('btnExpOut').addEventListener('click', () => {
    exportCSV('PR_Outstanding_Prioritas.csv',
      ['PR Number', 'Nama', 'PIC', 'Entity', 'Tanggal PR', 'Aging (hari)', 'Kategori Aging', 'Nilai IDR'],
      items.filter(i => !i.hasPO).sort((a, b) => (b.aging || 0) - (a.aging || 0))
        .map(it => [it.pr, it.name, it.pic, it.entity, fmtDate(it.created), it.aging, it.agingCat, it.amountIDR]));
  });
}

/* ---------- VIEW: Workload ---------- */
function renderWorkload(el) {
  const { model, items } = scopeItems();
  const agg = aggregate(items, model.cutoff, APP.settings.slaDays);
  el.innerHTML = `
  <div class="card">
    ${sectionTitle('Workload Balance per PIC Procurement', `
      <button class="btn btn-sm btn-outline" id="btnExpWl">&#11015;&#65039; Export</button>`)}
    <p class="hint">Diurutkan berdasarkan PR Outstanding terbanyak. PIC dengan beban tertinggi muncul paling atas &mdash; gunakan menu <b>Reassignment PR</b> bila perlu pemindahan beban.</p>
    <div id="wlTable"></div>
  </div>
  <div class="grid-2">
    <div class="card">${sectionTitle('Distribusi PR per PIC')}
      <div class="chart-box chart-sm"><canvas id="chWlPic"></canvas></div></div>
    <div class="card">${sectionTitle('Distribusi PR per Entity')}
      <div class="chart-box chart-sm"><canvas id="chWlEnt"></canvas></div></div>
  </div>
  <div class="card">
    ${sectionTitle('Distribusi Status PR')}
    <div class="chart-box chart-sm"><canvas id="chWlStatus"></canvas></div>
  </div>`;

  document.getElementById('wlTable').innerHTML = tableWrap('tWl',
    ['PIC Procurement', 'Total PR', 'PR with PO', 'PR Outstanding', '% Outstanding', 'Outstanding Value (IDR)', 'Avg Aging (hari)', 'Avg Lead Time (hari)', 'Overdue PO'],
    agg.perPIC.map(p => `<tr>
      <td><b>${esc(p.pic)}</b></td><td class="num">${fmtNum(p.total)}</td>
      <td class="num txt-green">${fmtNum(p.withPO)}</td>
      <td class="num txt-red"><b>${fmtNum(p.outstanding)}</b></td>
      <td class="num">${fmtNum(p.outstandingPct, 1)}%</td>
      <td class="num">${fmtIDR(p.valueOut)}</td>
      <td class="num ${p.avgAging != null && p.avgAging >= 60 ? 'txt-red' : ''}">${p.avgAging == null ? '-' : fmtNum(p.avgAging, 1)}</td>
      <td class="num ${p.avgLead != null && p.avgLead > APP.settings.slaDays ? 'txt-orange' : ''}">${p.avgLead == null ? '-' : fmtNum(p.avgLead, 1)}</td>
      <td class="num">${fmtNum(p.overdue)}</td></tr>`).join('')
    + `<tr class="total-row"><td><b>TEAM TOTAL</b></td>
       <td class="num"><b>${fmtNum(agg.total)}</b></td><td class="num"><b>${fmtNum(agg.withPO)}</b></td>
       <td class="num"><b>${fmtNum(agg.outstanding)}</b></td><td class="num"><b>${agg.total ? fmtNum(agg.outstanding / agg.total * 100, 1) : 0}%</b></td>
       <td class="num"><b>${fmtIDR(agg.valueOutstanding)}</b></td><td></td><td></td><td></td></tr>`);

  drawBarH('chWlPic', agg.perPIC.map(p => p.pic), [
    { label: 'Outstanding', data: agg.perPIC.map(p => p.outstanding), color: '#d64545' },
    { label: 'PR with PO', data: agg.perPIC.map(p => p.withPO), color: '#22a06b' },
  ]);
  drawBarH('chWlEnt', agg.perEntity.map(e => e.entity), [
    { label: 'Outstanding', data: agg.perEntity.map(e => e.outstanding), color: '#f07b3c' },
    { label: 'PR with PO', data: agg.perEntity.map(e => e.withPO), color: '#0e7490' },
  ]);
  drawDoughnut('chWlStatus', agg.perStatus.map(s => s.status), agg.perStatus.map(s => s.count),
    ['#0e7490', '#22a06b', '#f5b544', '#7c5cff', '#f07b3c', '#d64545', '#5a7d9a']);

  document.getElementById('btnExpWl').addEventListener('click', () => {
    exportCSV('Workload_Balance_PIC.csv',
      ['PIC', 'Total PR', 'PR with PO', 'PR Outstanding', '% Outstanding', 'Outstanding Value IDR', 'Avg Aging', 'Avg Lead Time'],
      agg.perPIC.map(p => [p.pic, p.total, p.withPO, p.outstanding, p.outstandingPct.toFixed(1), p.valueOut, p.avgAging == null ? '' : p.avgAging.toFixed(1), p.avgLead == null ? '' : p.avgLead.toFixed(1)]));
  });
}

/* ---------- VIEW: Outstanding by Item PR ---------- */
function renderOutstanding(el) {
  const { model, items } = scopeItems();
  const out = items.filter(i => !i.hasPO);
  el.innerHTML = `
  <div class="kpi-grid kpi-grid-4">
    ${kpiCard('Item PR Outstanding', fmtNum(out.length), 'dari ' + fmtNum(items.length) + ' item PR', '#d64545', '&#128220;')}
    ${kpiCard('Nilai Outstanding', fmtIDR(out.reduce((s, i) => s + i.amountIDR, 0)), 'total nilai belum PO', '#f07b3c', '&#128176;')}
    ${kpiCard('Outstanding &gt;60 Hari', fmtNum(out.filter(i => (i.aging || 0) >= 60).length), 'perlu eskalasi', '#d64545', '&#128680;')}
    ${kpiCard('Outstanding &lt;30 Hari', fmtNum(out.filter(i => (i.aging || 0) < 30).length), ' masih normal', '#22a06b', '&#128164;')}
  </div>
  <div class="card">
    ${sectionTitle('Outstanding by Item PR', `
      <input class="input input-sm" id="qOut" placeholder="Cari PR / item / PIC / entity..." value="${esc(APP.filter.q)}">
      <select class="input input-sm" id="fEntOut"><option value="">Semua Entity</option>${entityOptions(APP.filter.entity)}</select>
      <select class="input input-sm" id="fAgOut">
        <option value="">Semua Aging</option>
        ${AGING_BUCKETS.map(b => `<option value="${b.key}" ${APP.filter.aging === b.key ? 'selected' : ''}>${b.label}</option>`).join('')}
      </select>
      <button class="btn btn-sm btn-outline" id="btnExpItem">&#11015;&#65039; Export</button>`)}
    <div id="itemTable"></div>
  </div>`;

  const drawTable = () => {
    const q = document.getElementById('qOut').value;
    const ent = document.getElementById('fEntOut').value;
    const ag = document.getElementById('fAgOut').value;
    const saveQ = APP.filter.q; const saveE = APP.filter.entity; const saveA = APP.filter.aging;
    APP.filter.q = q; APP.filter.entity = ent; APP.filter.aging = ag;
    const filtered = applyFilter(items).filter(i => !i.hasPO).sort((a, b) => (b.aging || 0) - (a.aging || 0));
    APP.filter.q = saveQ; APP.filter.entity = saveE; APP.filter.aging = saveA;
    const MAX = 500;
    const shown = filtered.slice(0, MAX);
    document.getElementById('itemTable').innerHTML =
      (filtered.length > MAX ? `<p class="hint">Menampilkan ${MAX} dari ${fmtNum(filtered.length)} item &mdash; perkecil filter atau gunakan Export.</p>` : '') +
      tableWrap('tItem',
        ['PR Number', 'Entity', 'PIC', 'Item Description', 'Nilai (IDR)', 'Tgl PR', 'Aging', 'Kategori Aging', 'Status', 'PIC Reassign'],
        shown.map(it => `<tr>
          <td class="mono">${esc(it.pr)}</td>
          <td><span class="chip">${esc(it.entity)}</span></td>
          <td>${esc(it.pic)}</td>
          <td class="cut">${esc(it.name)}</td>
          <td class="num">${fmtIDR(it.amountIDR)}</td>
          <td>${fmtDate(it.created)}</td>
          <td class="num ${(it.aging || 0) >= 60 ? 'txt-red' : (it.aging || 0) >= 30 ? 'txt-orange' : ''}">${it.aging == null ? '-' : fmtNum(it.aging)}</td>
          <td><span class="dot" style="background:${agingBucket(it.aging).color}"></span>${esc(it.agingCat)}</td>
          <td><span class="chip chip-gray">${esc(it.status || '-')}</span></td>
          <td>${it.reassigned ? '<span class="chip chip-purple">Reassigned</span>' : ''}</td></tr>`).join(''),
        'Tidak ada PR outstanding sesuai filter');
  };
  drawTable();
  document.getElementById('qOut').addEventListener('input', drawTable);
  document.getElementById('fEntOut').addEventListener('change', drawTable);
  document.getElementById('fAgOut').addEventListener('change', drawTable);
  document.getElementById('btnExpItem').addEventListener('click', () => {
    APP.filter.q = document.getElementById('qOut').value;
    APP.filter.entity = document.getElementById('fEntOut').value;
    APP.filter.aging = document.getElementById('fAgOut').value;
    const filtered = applyFilter(items).filter(i => !i.hasPO);
    exportCSV('Outstanding_by_Item_PR.csv',
      ['PR Number', 'Entity', 'PIC', 'Item Description', 'Nilai IDR', 'Tgl PR', 'Aging (hari)', 'Kategori Aging', 'Status', 'PO Number'],
      filtered.map(it => [it.pr, it.entity, it.pic, it.name, it.amountIDR, fmtDate(it.created), it.aging, it.agingCat, it.status, it.poNumbers.join(', ')]));
  });
}

/* ---------- VIEW: PR Outstanding Detail ---------- */
function renderDetail(el) {
  const { model, items } = scopeItems();
  const out = items.filter(i => !i.hasPO);
  el.innerHTML = `
  <div class="card">
    ${sectionTitle('PR Outstanding Detail (tanpa PO)', `
      <input class="input input-sm" id="qDet" placeholder="Cari PR / PIC / entity..." value="${esc(APP.filter.q)}">
      <select class="input input-sm" id="fPicDet"><option value="">Semua PIC</option>${picOptions(APP.filter.pic)}</select>
      <button class="btn btn-sm btn-outline" id="btnExpDet">&#11015;&#65039; Export</button>`)}
    <p class="hint">PR Outstanding = PR di <b>All Company PR</b> yang tidak ditemukan di <b>Monitoring PR-PO</b>. Klik header kolom untuk mengurutkan.</p>
    <div id="detTable"></div>
  </div>`;

  let sortKey = 'aging', sortDir = -1;
  const drawTable = () => {
    const saveQ = APP.filter.q, saveP = APP.filter.pic;
    APP.filter.q = document.getElementById('qDet').value;
    APP.filter.pic = document.getElementById('fPicDet').value;
    let filtered = applyFilter(items).filter(i => !i.hasPO);
    APP.filter.q = saveQ; APP.filter.pic = saveP;
    filtered.sort((a, b) => {
      const va = a[sortKey], vb = b[sortKey];
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      if (typeof va === 'string') return va.localeCompare(vb) * sortDir;
      return (va - vb) * sortDir;
    });
    const MAX = 500;
    const shown = filtered.slice(0, MAX);
    const H = ['PR Number', 'Entity', 'PIC', 'Nama / Item', 'Preparer', 'Status PR', 'Tgl PR', 'Aging', 'Kategori', 'Nilai (IDR)', 'Pending Approver'];
    document.getElementById('detTable').innerHTML =
      (filtered.length > MAX ? `<p class="hint">Menampilkan ${MAX} dari ${fmtNum(filtered.length)} PR.</p>` : '') +
      tableWrap('tDet', H.map((h, i) => `<th><span class="sortable" data-k="${['pr','entity','pic','name','preparer','status','created','aging','agingCat','amountIDR','pendingApprover'][i]}">${h}</span></th>`),
        shown.map(it => `<tr>
          <td class="mono">${esc(it.pr)}</td>
          <td><span class="chip">${esc(it.entity)}</span></td>
          <td>${esc(it.pic)}</td>
          <td class="cut">${esc(it.name)}</td>
          <td>${esc(it.preparer)}</td>
          <td><span class="chip chip-gray">${esc(it.status || '-')}</span></td>
          <td>${fmtDate(it.created)}</td>
          <td class="num ${(it.aging || 0) >= 60 ? 'txt-red' : (it.aging || 0) >= 30 ? 'txt-orange' : ''}">${it.aging == null ? '-' : fmtNum(it.aging)}</td>
          <td><span class="dot" style="background:${agingBucket(it.aging).color}"></span>${esc(it.agingCat)}</td>
          <td class="num">${fmtIDR(it.amountIDR)}</td>
          <td class="cut">${esc(it.pendingApprover)}</td></tr>`).join(''),
        'Tidak ada data');
    document.querySelectorAll('#tDet .sortable').forEach(s => s.addEventListener('click', () => {
      const k = s.dataset.k;
      if (sortKey === k) sortDir *= -1; else { sortKey = k; sortDir = 1; }
      drawTable();
    }));
  };
  drawTable();
  document.getElementById('qDet').addEventListener('input', drawTable);
  document.getElementById('fPicDet').addEventListener('change', drawTable);
  document.getElementById('btnExpDet').addEventListener('click', () => {
    APP.filter.q = document.getElementById('qDet').value;
    APP.filter.pic = document.getElementById('fPicDet').value;
    const filtered = applyFilter(items).filter(i => !i.hasPO);
    exportCSV('PR_Outstanding_Detail.csv',
      ['PR Number', 'Entity', 'PIC', 'Nama', 'Preparer', 'Status', 'Tgl PR', 'Aging (hari)', 'Kategori', 'Nilai IDR', 'Pending Approver'],
      filtered.map(it => [it.pr, it.entity, it.pic, it.name, it.preparer, it.status, fmtDate(it.created), it.aging, it.agingCat, it.amountIDR, it.pendingApprover]));
  });
}

/* ---------- VIEW: KPI Lead Time ---------- */
function renderLeadTime(el) {
  const { model, items } = scopeItems();
  const agg = aggregate(items, model.cutoff, APP.settings.slaDays);
  const withPO = items.filter(i => i.hasPO);
  el.innerHTML = `
  <div class="kpi-grid kpi-grid-4">
    ${kpiCard('Avg Lead Time', agg.avgLead == null ? '-' : fmtNum(agg.avgLead, 1) + ' hari', 'PR terbit &#8594; PO terbit', '#7c5cff', '&#128340;')}
    ${kpiCard('Median Lead Time', agg.medLead == null ? '-' : fmtNum(agg.medLead, 1) + ' hari', 'nilai tengah', '#0e7490', '&#128200;')}
    ${kpiCard('Max Lead Time', agg.maxLead == null ? '-' : fmtNum(agg.maxLead) + ' hari', 'terlama', '#d64545', '&#128293;')}
    ${kpiCard('On-Time (100%)', fmtNum(agg.onTime), `dari ${fmtNum(withPO.length)} PR dengan PO`, '#22a06b', '&#9989;')}
  </div>
  <div class="grid-2">
    <div class="card">
      ${sectionTitle('Distribusi Achievement SLA', `<span class="hint">SLA: ${APP.settings.slaDays} hari</span>`)}
      <div class="chart-box chart-sm"><canvas id="chAch"></canvas></div>
    </div>
    <div class="card">
      ${sectionTitle('Sebaran Lead Time (histogram)')}
      <div class="chart-box chart-sm"><canvas id="chLeadHist"></canvas></div>
    </div>
  </div>
  <div class="card">
    ${sectionTitle('Lead Time per PIC (rata-rata)', `<button class="btn btn-sm btn-outline" id="btnExpLt">&#11015;&#65039; Export</button>`)}
    <div id="ltTable"></div>
  </div>`;

  drawDoughnut('chAch', agg.achDist.map(a => a.pct + '%'), agg.achDist.map(a => a.count), agg.achDist.map(a => a.color));

  const lts = withPO.map(i => i.leadTime).filter(v => v != null);
  const bins = [1, 2, 3, 5, 7, 10, 14, 21, 31, 1000];
  const binLabels = ['&le;1', '2', '3-4', '5-6', '7', '8-10', '11-14', '15-21', '22-30', '>30'];
  const hist = bins.map((b, i) => lts.filter(v => v <= b && (i === 0 || v > bins[i - 1])).length);
  drawBar('chLeadHist', binLabels, [{ label: 'Jumlah PR', data: hist, color: '#7c5cff' }], 'Lead Time (hari)');

  document.getElementById('ltTable').innerHTML = tableWrap('tLt',
    ['PIC', 'PR with PO', 'Avg Lead Time', 'vs SLA (' + APP.settings.slaDays + ' hari)', 'On-Time 100%', 'Overdue', 'Service Ratio'],
    agg.perPIC.filter(p => p.withPO > 0).map(p => {
      const sr = p.withPO ? (p.withPO - p.overdue) / p.withPO * 100 : null;
      return `<tr>
        <td><b>${esc(p.pic)}</b></td>
        <td class="num">${fmtNum(p.withPO)}</td>
        <td class="num">${p.avgLead == null ? '-' : fmtNum(p.avgLead, 1) + ' hari'}</td>
        <td>${p.avgLead == null ? '-' : p.avgLead <= APP.settings.slaDays
          ? '<span class="chip chip-green">Memenuhi SLA</span>'
          : '<span class="chip chip-red">Melebihi SLA</span>'}</td>
        <td class="num txt-green">${fmtNum(p.withPO - p.overdue)}</td>
        <td class="num txt-red">${fmtNum(p.overdue)}</td>
        <td class="num">${sr == null ? '-' : fmtNum(sr, 1) + '%'}</td></tr>`;
    }).join(''),
    'Belum ada PR dengan PO');

  document.getElementById('btnExpLt').addEventListener('click', () => {
    exportCSV('KPI_Lead_Time_per_PIC.csv',
      ['PIC', 'PR with PO', 'Avg Lead Time (hari)', 'On-Time', 'Overdue'],
      agg.perPIC.filter(p => p.withPO > 0).map(p => [p.pic, p.withPO, p.avgLead == null ? '' : p.avgLead.toFixed(1), p.withPO - p.overdue, p.overdue]));
  });
}

/* ---------- VIEW: Dashboard PIC ---------- */
function renderMyPIC(el) {
  const { model, items } = scopeItems();
  const isStaff = APP.session.role === 'staff';
  const selectedPic = isStaff ? APP.session.name : (APP.filter.pic || (items[0] && items[0].pic) || '');
  const pics = [...new Set(items.map(i => i.pic))].sort();
  const mine = isStaff ? items : items.filter(i => i.pic === selectedPic);
  const agg = aggregate(mine, model.cutoff, APP.settings.slaDays);
  const out = mine.filter(i => !i.hasPO);

  el.innerHTML = `
  ${isStaff ? '' : `<div class="card card-flat">
    <div class="row gap vcenter">
      <label class="lbl">Pilih PIC:</label>
      <select class="input input-sm" id="picSel" style="max-width:280px">${pics.map(p => `<option ${p === selectedPic ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>
    </div></div>`}
  <div class="kpi-grid">
    ${kpiCard('Total Item PR', fmtNum(agg.total), `milik ${esc(selectedPic)}`, '#0e7490', '&#128203;')}
    ${kpiCard('PR Sudah PO', fmtNum(agg.withPO), agg.total ? fmtNum(agg.withPO / agg.total * 100, 1) + '%' : '', '#22a06b', '&#9989;')}
    ${kpiCard('PR Outstanding', fmtNum(agg.outstanding), fmtIDR(agg.valueOutstanding), '#d64545', '&#9203;')}
    ${kpiCard('Avg Aging Outstanding', agg.perPIC.length && agg.perPIC[0].avgAging != null ? fmtNum(agg.perPIC[0].avgAging, 1) + ' hari' : (out.length ? fmtNum(out.reduce((s, i) => s + (i.aging || 0), 0) / out.length, 1) + ' hari' : '-'), 'rata-rata umur PR', '#f5b544', '&#128198;')}
    ${kpiCard('Avg Lead Time', agg.avgLead == null ? '-' : fmtNum(agg.avgLead, 1) + ' hari', `SLA ${APP.settings.slaDays} hari`, '#7c5cff', '&#128340;')}
  </div>
  <div class="grid-2">
    <div class="card">${sectionTitle('Aging PR Outstanding Saya')}
      <div class="chart-box chart-sm"><canvas id="chMyAging"></canvas></div></div>
    <div class="card">${sectionTitle('Achievement SLA PR Saya')}
      <div class="chart-box chart-sm"><canvas id="chMyAch"></canvas></div></div>
  </div>
  <div class="card">
    ${sectionTitle('PR Outstanding Saya (urut terlama)', `<button class="btn btn-sm btn-outline" id="btnExpMy">&#11015;&#65039; Export</button>`)}
    <div id="myTable"></div>
  </div>`;

  drawDoughnut('chMyAging', agg.aging.map(a => a.label), agg.aging.map(a => a.count), agg.aging.map(a => a.color));
  drawDoughnut('chMyAch', agg.achDist.map(a => a.pct + '%'), agg.achDist.map(a => a.count), agg.achDist.map(a => a.color));

  document.getElementById('myTable').innerHTML = tableWrap('tMy',
    ['PR Number', 'Nama / Item', 'Entity', 'Tgl PR', 'Aging', 'Kategori', 'Nilai (IDR)', 'Status'],
    out.sort((a, b) => (b.aging || 0) - (a.aging || 0)).slice(0, 300).map(it => `<tr>
      <td class="mono">${esc(it.pr)}</td><td class="cut">${esc(it.name)}</td>
      <td><span class="chip">${esc(it.entity)}</span></td><td>${fmtDate(it.created)}</td>
      <td class="num ${(it.aging || 0) >= 60 ? 'txt-red' : (it.aging || 0) >= 30 ? 'txt-orange' : ''}">${it.aging == null ? '-' : fmtNum(it.aging)}</td>
      <td><span class="dot" style="background:${agingBucket(it.aging).color}"></span>${esc(it.agingCat)}</td>
      <td class="num">${fmtIDR(it.amountIDR)}</td>
      <td><span class="chip chip-gray">${esc(it.status || '-')}</span></td></tr>`).join(''),
    'Tidak ada PR outstanding. Kerja bagus! &#127881;');

  if (!isStaff) document.getElementById('picSel').addEventListener('change', e => {
    APP.filter.pic = e.target.value;
    renderMyPIC(el);
  });
  document.getElementById('btnExpMy').addEventListener('click', () => {
    exportCSV('Dashboard_PIC_' + selectedPic.replace(/[^\w]+/g, '_') + '.csv',
      ['PR Number', 'Nama', 'Entity', 'Tgl PR', 'Aging', 'Kategori', 'Nilai IDR', 'Status'],
      out.map(it => [it.pr, it.name, it.entity, fmtDate(it.created), it.aging, it.agingCat, it.amountIDR, it.status]));
  });
}

/* ---------- VIEW: Reassignment ---------- */
function renderReassign(el) {
  const { model, items } = scopeItems();
  const pics = [...new Set(APP.allpr.map(r => r.preparer).filter(Boolean))].sort();
  const out = items.filter(i => !i.hasPO).sort((a, b) => (b.aging || 0) - (a.aging || 0));

  el.innerHTML = `
  <div class="card">
    ${sectionTitle('Reassignment Manual PR', `<button class="btn btn-sm btn-ghost" id="btnRl">&#128220; Riwayat Reassignment</button>`)}
    <p class="hint">Pindahkan PR dari satu PIC ke PIC lain untuk mencegah penumpukan beban kerja. Pemilihan dapat dilakukan langsung di tabel di bawah (Kasi/Kabag/Kadep &amp; Superadmin).</p>
    <div id="reTable"></div>
  </div>
  <div id="reLogArea"></div>`;

  const drawTable = () => {
    const MAX = 300;
    const shown = out.slice(0, MAX);
    document.getElementById('reTable').innerHTML =
      (out.length > MAX ? `<p class="hint">Menampilkan ${MAX} PR outstanding terlama dari ${fmtNum(out.length)}.</p>` : '') +
      tableWrap('tRe',
        ['PR Number', 'Nama / Item', 'Entity', 'PIC Saat Ini', 'Aging', 'Nilai (IDR)', 'Pindahkan ke PIC'],
        shown.map(it => `<tr>
          <td class="mono">${esc(it.pr)}</td><td class="cut">${esc(it.name)}</td>
          <td><span class="chip">${esc(it.entity)}</span></td>
          <td><b>${esc(it.pic)}</b> ${it.reassigned ? '<span class="chip chip-purple">reassigned</span>' : ''}</td>
          <td class="num ${(it.aging || 0) >= 60 ? 'txt-red' : ''}">${it.aging == null ? '-' : fmtNum(it.aging)}</td>
          <td class="num">${fmtIDR(it.amountIDR)}</td>
          <td><div class="row gap-sm vcenter">
            <select class="input input-sm re-picsel" data-pr="${esc(it.pr)}" style="max-width:200px">
              <option value="">-- pilih PIC --</option>
              ${pics.filter(p => p !== it.pic).map(p => `<option>${esc(p)}</option>`).join('')}
            </select>
            <button class="btn btn-sm btn-primary re-go" data-pr="${esc(it.pr)}" ${it.reassigned ? '' : ''}>Reassign</button>
            ${it.reassigned ? `<button class="btn btn-sm btn-ghost re-revert" data-pr="${esc(it.pr)}">Batalkan</button>` : ''}
          </div></td></tr>`).join(''),
        'Tidak ada PR outstanding');

    document.querySelectorAll('.re-go').forEach(b => b.addEventListener('click', () => {
      const pr = b.dataset.pr;
      const sel = document.querySelector(`.re-picsel[data-pr="${CSS.escape(pr)}"]`);
      if (!sel.value) { showToast('&#9888;&#65039; Pilih PIC tujuan terlebih dahulu'); return; }
      reassignPR(pr, sel.value, 'Reassignment manual dari menu Reassignment');
      showToast(`&#9989; PR <b>${esc(pr)}</b> dipindahkan ke <b>${esc(sel.value)}</b>`);
      renderReassign(el);
    }));
    document.querySelectorAll('.re-revert').forEach(b => b.addEventListener('click', () => {
      revertPR(b.dataset.pr);
      showToast('Pemindahan dibatalkan, kembali ke PIC awal');
      renderReassign(el);
    }));
  };
  drawTable();

  document.getElementById('btnRl').addEventListener('click', () => {
    const area = document.getElementById('reLogArea');
    if (area.innerHTML) { area.innerHTML = ''; return; }
    area.innerHTML = `<div class="card">
      ${sectionTitle('Riwayat Reassignment (tersimpan di browser ini)')}
      ${tableWrap('tRl', ['Waktu', 'PR Number', 'Dari PIC', 'Ke PIC', 'Oleh', 'Alasan'],
        APP.reassignLog.map(l => `<tr>
          <td>${new Date(l.at).toLocaleString('id-ID')}</td>
          <td class="mono">${esc(l.pr)}</td><td>${esc(l.from)}</td><td><b>${esc(l.to)}</b></td>
          <td>${esc(l.by)}</td><td class="cut">${esc(l.reason)}</td></tr>`).join(''),
        'Belum ada riwayat reassignment')}
    </div>`;
  });
}

/* ---------- VIEW: Data & Pengaturan ---------- */
function renderData(el) {
  const s = APP.settings;
  el.innerHTML = `
  <div class="grid-2">
    <div class="card">
      ${sectionTitle('Sumber Data Saat Ini')}
      <table class="kv">
        <tr><td>File All Company PR</td><td>${APP.meta.allFile ? esc(APP.meta.allFile) : '<span class="txt-red">belum dimuat</span>'}</td></tr>
        <tr><td>File Monitoring PR-PO</td><td>${APP.meta.monFile ? esc(APP.meta.monFile) : '<span class="txt-red">belum dimuat</span>'}</td></tr>
        <tr><td>Jumlah baris All Company PR</td><td><b>${fmtNum(APP.allpr.length)}</b></td></tr>
        <tr><td>Jumlah baris Monitoring PR-PO</td><td><b>${fmtNum(APP.monitoring.length)}</b></td></tr>
        <tr><td>Terakhir dimuat</td><td>${APP.meta.loadedAt ? new Date(APP.meta.loadedAt).toLocaleString('id-ID') : '-'}</td></tr>
      </table>
      <div class="row gap" style="margin-top:12px">
        <button class="btn btn-primary" id="btnUpload2">&#128193; Muat / Perbarui File Excel</button>
        <button class="btn btn-outline" id="btnDemo">&#9889; Data Contoh</button>
        <button class="btn btn-danger" id="btnClear">&#128465;&#65039; Hapus Data</button>
      </div>
      <input type="file" id="file2" accept=".xlsx,.xls,.csv" multiple style="display:none">
      <div class="hint-box">
        <b>Format file yang didukung</b><br>
        1. <b>All Company PR</b> &mdash; berisi kolom: Purchase requisition, Name, Preparer, Data area, Status, Created date, Total amount (IDR/USD).<br>
        2. <b>Monitoring PR-PO</b> &mdash; berisi kolom: Purchase requisition number, Purchase order created date, Purchase order number, Purchase order status, Lead Time, dst.<br>
        Nama file yang mengandung kata <i>"monitoring"</i> otomatis dikenali sebagai Monitoring PR-PO; selain itu dianggap All Company PR. Kedua file bisa dipilih sekaligus.
      </div>
    </div>
    <div class="card">
      ${sectionTitle('Pengaturan')}
      <div class="form-row">
        <label class="lbl">SLA Lead Time PR &#8594; PO (hari)</label>
        <input type="number" class="input" id="setSla" value="${s.slaDays}" min="1" max="60">
        <span class="hint">Lead Time &le; SLA = achievement 100%, &le; 1.5&times; = 75%, &le; 2&times; = 50%, &le; 3&times; = 25%, selainnya 0%.</span>
      </div>
      <div class="form-row">
        <label class="lbl">Cut-off Date (untuk perhitungan Aging)</label>
        <input type="date" class="input" id="setCutoff" value="${s.cutoff && s.cutoff !== 'auto' ? s.cutoff : ''}">
        <label class="lbl lbl-inline"><input type="checkbox" id="setCutoffAuto" ${!s.cutoff || s.cutoff === 'auto' ? 'checked' : ''}> Otomatis (tanggal terbaru di data)</label>
      </div>
      <button class="btn btn-primary" id="btnSaveSet">&#128190; Simpan Pengaturan</button>
      <hr class="sep">
      ${sectionTitle('Master PIC Procurement')}
      <div class="chip-cloud">${[...new Set(APP.allpr.map(r => r.preparer).filter(Boolean))].sort().map(p => `<span class="chip chip-gray">${esc(p)}</span>`).join('')}</div>
      ${sectionTitle('Master Entity')}
      <div class="chip-cloud">${[...new Set(APP.allpr.map(r => r.entity).filter(Boolean))].sort().map(p => `<span class="chip">${esc(p)}</span>`).join('')}</div>
    </div>
  </div>`;

  document.getElementById('btnUpload2').addEventListener('click', () => document.getElementById('file2').click());
  document.getElementById('file2').addEventListener('change', onFileUpload);
  document.getElementById('btnDemo').addEventListener('click', () => { loadDemo(); renderData(el); });
  document.getElementById('btnClear').addEventListener('click', () => {
    if (!confirm('Hapus semua data yang tersimpan di browser ini?')) return;
    LS.del('allpr'); LS.del('monitoring'); LS.del('meta'); LS.del('overrides'); LS.del('reassignLog');
    APP.allpr = []; APP.monitoring = []; APP.overrides = {}; APP.reassignLog = [];
    APP.meta = { monFile: '', allFile: '', loadedAt: null };
    renderData(el);
  });
  document.getElementById('btnSaveSet').addEventListener('click', () => {
    APP.settings.slaDays = Math.max(1, parseInt(document.getElementById('setSla').value, 10) || 7);
    APP.settings.cutoff = document.getElementById('setCutoffAuto').checked
      ? 'auto'
      : (document.getElementById('setCutoff').value || 'auto');
    saveSettings();
    showToast('&#9989; Pengaturan tersimpan');
    renderData(el);
  });
}

/* ---------- Chart helpers ---------- */
const CHART_DEFAULTS = {
  responsive: true, maintainAspectRatio: false,
  plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } },
};

function drawLine(id, labels, datasets) {
  const ctx = document.getElementById(id);
  if (!ctx) return;
  APP.charts[id] = new Chart(ctx, {
    type: 'line',
    data: { labels, datasets: datasets.map(d => ({
      label: d.label, data: d.data, borderColor: d.color, backgroundColor: d.color + '22',
      fill: true, tension: 0.3, pointRadius: 0, borderWidth: 2,
    })) },
    options: { ...CHART_DEFAULTS,
      scales: { x: { ticks: { maxTicksLimit: 10, font: { size: 10 } } }, y: { beginAtZero: true, ticks: { precision: 0 } } } },
  });
}

function drawBarH(id, labels, datasets) {
  const ctx = document.getElementById(id);
  if (!ctx) return;
  APP.charts[id] = new Chart(ctx, {
    type: 'bar',
    data: { labels, datasets: datasets.map(d => ({ label: d.label, data: d.data, backgroundColor: d.color, borderRadius: 4 })) },
    options: { ...CHART_DEFAULTS, indexAxis: 'y',
      scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { ticks: { font: { size: 10 } } } } },
  });
}

function drawBar(id, labels, datasets, xLabel) {
  const ctx = document.getElementById(id);
  if (!ctx) return;
  APP.charts[id] = new Chart(ctx, {
    type: 'bar',
    data: { labels, datasets: datasets.map(d => ({ label: d.label, data: d.data, backgroundColor: d.color, borderRadius: 4 })) },
    options: { ...CHART_DEFAULTS,
      scales: { x: { title: { display: !!xLabel, text: xLabel || '' }, ticks: { font: { size: 10 } } }, y: { beginAtZero: true, ticks: { precision: 0 } } } },
  });
}

function drawDoughnut(id, labels, data, colors) {
  const ctx = document.getElementById(id);
  if (!ctx) return;
  APP.charts[id] = new Chart(ctx, {
    type: 'doughnut',
    data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 2, borderColor: '#fff' }] },
    options: { ...CHART_DEFAULTS, cutout: '58%',
      plugins: { ...CHART_DEFAULTS.plugins, tooltip: { callbacks: { label: c => ` ${c.label}: ${fmtNum(c.parsed)}` } } } },
  });
}

/* ---------- Init ---------- */
window.addEventListener('DOMContentLoaded', () => {
  loadDataFromStorage();
  if (APP.session && ROLES[APP.session.role]) {
    initShell();
    go('dashboard');
  } else {
    renderLogin();
  }
});
