/* =========================================================
   PR MONITORING DASHBOARD — PARSER EXCEL (server-side)
   ========================================================= */

'use strict';

const XLSX = require('xlsx');
const { normKey, parseNum, parseDateVal } = require('./core');

const COL_ALIASES = {
  prNumber:    ['purchaserequisition', 'prnumber', 'prno', 'requisitionnumber', 'purchaserequisitionnumber'],
  name:        ['name', 'prname', 'itemname', 'itemdescription', 'productname', 'description'],
  preparer:    ['preparer', 'preparedby', 'requestedby', 'requester', 'pic', 'picprocurement', 'createdby'],
  projectId:   ['projectid', 'project'],
  entity:      ['dataarea', 'entity', 'company', 'companycode', 'companyid', 'prcompany', 'purchaserequisitioncompany'],
  status:      ['status', 'prstatus', 'purchaserequisitionstatus'],
  createdDate: ['createddate', 'prcreateddate', 'purchaserequisitioncreateddate', 'creationdate', 'date', 'prdate'],
  submittedDate: ['submitteddate', 'submissiondate', 'approvaldate', 'purchaserequisitionapprovaldate'],
  purpose:     ['requisitionpurpose', 'purpose', 'businessjustification', 'purchaserequisitionbusinessjustification', 'justification'],
  costCenter:  ['costcenter', 'cc'],
  amountUSD:   ['totalamountusd', 'amountusd', 'usd', 'totalusd'],
  amountIDR:   ['totalamountidr', 'amountidr', 'idr', 'totalidr', 'amount', 'lineamount', 'purchaserequisitionlineamount', 'purchaseorderlineamount'],
  pendingApprover: ['pendingapprove', 'pendingapprover', 'pendingapproval', 'approver'],
  pendingDue:  ['pendingapprovalduedate', 'pendingapprovaduedate', 'approvalduedate'],
  poNumber:    ['purchaseordernumber', 'ponumber', 'po'],
  poStatus:    ['purchaseorderstatus', 'postatus', 'postatuss'],
  poCreatedDate: ['purchaseordercreateddate', 'pocreateddate', 'podate', 'podatecreated'],
  poOrderer:   ['purchaseorderorderer', 'poorderer', 'orderby'],
  poContractType: ['purchaseordercontracttype', 'contracttype'],
  vendorName:  ['vendorname', 'suppliername', 'vendor'],
  vendorId:    ['vendorid', 'supplierid'],
  prLineNo:    ['purchaserequisitionlinenumber', 'prlinenumber', 'lineno', 'itemno'],
  prProduct:   ['purchaserequisitionproductname', 'prproductname', 'productname', 'itemdescription'],
  poLineNo:    ['purchaseorderlinenumber', 'polinenumber'],
  poProduct:   ['purchaseorderproductname', 'poproductname'],
  prAmount:    ['purchaserequisitionlineamount', 'prlineamount', 'lineamount', 'amount'],
  poAmount:    ['purchaseorderlineamount', 'polineamount'],
  leadTimeCol: ['leadtime', 'leadtimedays'],
};

function mapHeaders(headers) {
  const map = {};
  const normed = headers.map(h => normKey(h));
  for (const field of Object.keys(COL_ALIASES)) {
    const aliases = COL_ALIASES[field].map(normKey);
    let idx = normed.findIndex(h => aliases.includes(h));
    if (idx === -1) {
      idx = normed.findIndex(h => aliases.some(a => a.length > 4 && h.includes(a)));
    }
    if (idx !== -1) map[field] = idx;
  }
  return map;
}

function findHeaderRow(rows, requiredKeys) {
  let best = { idx: -1, score: 0 };
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const normed = rows[i].map(normKey);
    let score = 0;
    for (const field of Object.keys(COL_ALIASES)) {
      const aliases = COL_ALIASES[field].map(normKey);
      if (normed.some(h => aliases.includes(h) || aliases.some(a => a.length > 4 && h.includes(a)))) score++;
    }
    if (score > best.score) best = { idx: i, score };
    if (score >= requiredKeys) break;
  }
  return best;
}

function parseSheetToRows(sheet, sourceLabel) {
  const data = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: null, blankrows: false });
  if (!data.length) return { rows: [], warn: 'Sheet kosong' };
  const header = findHeaderRow(data, 5);
  if (header.idx === -1) return { rows: [], warn: 'Header tidak ditemukan' };
  const hdr = data[header.idx];
  const map = mapHeaders(hdr);
  const rows = [];
  for (let r = header.idx + 1; r < data.length; r++) {
    const line = data[r];
    if (!line || !line.some(c => c != null && String(c).trim() !== '')) continue;
    const obj = { _src: sourceLabel };
    for (const field of Object.keys(map)) {
      obj[field] = line[map[field]];
    }
    obj._prRaw = obj.prNumber != null ? String(obj.prNumber).trim() : '';
    if (obj._prRaw) rows.push(obj);
  }
  return { rows, map, headerRow: header.idx };
}

function pickSheet(wb, keywords) {
  for (const kw of keywords) {
    const hit = wb.SheetNames.find(n => normKey(n).includes(kw));
    if (hit) return wb.Sheets[hit];
  }
  return null;
}

function parseMonitoringWorkbook(buf) {
  const wb = XLSX.read(buf, { type: 'buffer', cellDates: true });
  let sheet = pickSheet(wb, ['monitoring', 'prpo', 'rawdatamonitoring']);
  if (!sheet) sheet = wb.Sheets[wb.SheetNames[0]];
  return parseSheetToRows(sheet, 'monitoring');
}

function parseAllPRWorkbook(buf) {
  const wb = XLSX.read(buf, { type: 'buffer', cellDates: true });
  let sheet = pickSheet(wb, ['allcompany', 'allpr', 'rawdataall', 'companypr']);
  if (!sheet) sheet = wb.Sheets[wb.SheetNames[0]];
  return parseSheetToRows(sheet, 'allpr');
}

function normalizeAllPR(rows) {
  return rows.map(r => ({
    pr: r._prRaw,
    name: r.name != null ? String(r.name).trim() : '',
    preparer: r.preparer != null ? String(r.preparer).trim() : '',
    entity: r.entity != null ? String(r.entity).trim().toUpperCase() : '',
    status: r.status != null ? String(r.status).trim() : '',
    created: parseDateVal(r.createdDate),
    submitted: parseDateVal(r.submittedDate),
    purpose: r.purpose != null ? String(r.purpose).trim() : '',
    costCenter: r.costCenter != null ? String(r.costCenter).trim() : '',
    amountIDR: parseNum(r.amountIDR) || 0,
    amountUSD: parseNum(r.amountUSD) || 0,
    pendingApprover: r.pendingApprover != null ? String(r.pendingApprover).trim() : '',
  })).filter(r => r.pr);
}

function normalizeMonitoring(rows) {
  return rows.map(r => ({
    pr: r._prRaw,
    entity: r.entity != null ? String(r.entity).trim().toUpperCase() : '',
    status: r.status != null ? String(r.status).trim() : '',
    created: parseDateVal(r.createdDate),
    approved: parseDateVal(r.submittedDate),
    poCreated: parseDateVal(r.poCreatedDate),
    leadTimeCol: parseNum(r.leadTimeCol),
    prProduct: r.prProduct != null ? String(r.prProduct).trim() : (r.name != null ? String(r.name).trim() : ''),
    poProduct: r.poProduct != null ? String(r.poProduct).trim() : '',
    prAmount: parseNum(r.prAmount) || 0,
    poAmount: parseNum(r.poAmount) || 0,
    amountIDR: parseNum(r.amountIDR) || 0,
    poNumber: r.poNumber != null ? String(r.poNumber).trim() : '',
    poStatus: r.poStatus != null ? String(r.poStatus).trim() : '',
    poOrderer: r.poOrderer != null ? String(r.poOrderer).trim() : '',
    contractType: r.poContractType != null ? String(r.poContractType).trim() : '',
    vendor: r.vendorName != null ? String(r.vendorName).trim() : '',
    requester: r.preparer != null ? String(r.preparer).trim() : '',
  })).filter(r => r.pr);
}

module.exports = {
  parseMonitoringWorkbook, parseAllPRWorkbook, normalizeAllPR, normalizeMonitoring,
  mapHeaders, findHeaderRow,
};
