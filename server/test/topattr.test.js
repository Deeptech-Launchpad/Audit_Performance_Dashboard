// Overview "Top 3 – Product Team" is attribute based (user's choice, 30 Nov 2026): lowest attribute error % first.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import { openDb } from '../src/db/index.js';
import { createApp } from '../src/app.js';
import { seedReferenceData } from '../src/services/settings.js';

process.env.AUDIT_NO_LAUNCH = '1';
let db, server, base; let cookie = '';
const H = { 'x-requested-with': 'audit-app' };
async function call(method, url, body) {
  const isForm = body instanceof FormData;
  const res = await fetch(base + url, { method, headers: { ...H, ...(body && !isForm ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) }, body: body ? (isForm ? body : JSON.stringify(body)) : undefined });
  const sc = res.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
  return res.json();
}
before(async () => {
  db = await openDb({ client: 'sqlite', path: ':memory:' });
  await seedReferenceData(db);
  server = createApp(db).listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
  await call('POST', '/api/auth/setup', { username: 'admin', displayName: 'Admin', password: 'correct-horse-9' });
});
after(() => { server?.close(); });

const HEAD = ['SKU ID', 'SKU Build By', 'Sample', 'Audit By', 'Error Type', 'Attribute/Field', 'Audit Comments', 'PT Status', 'PT Comments', 'Re-Audit Comments', 'Gap/Similar', 'PT Response', 'CFB Attribute', 'CFB Comments',
  'Att 1', 'Raw Val 1', 'Att 2', 'Raw Val 2', 'Att 3', 'Raw Val 3', 'Att 4', 'Raw Val 4'];
const ATTS = ['Color', 'v', 'Size', 'v', 'Width', 'v', 'Material', 'v'];
// 6 audited SKUs each, 4 attributes each (24 audited attributes). Ann and Bob both have 1 SKU with errors (same SKU error % 16.7),
// but Ann's has 1 wrong attribute (4.2 %) and Bob's has 3 (12.5 %, two of them only in the comment). Cy has none (0 %).
function rows() {
  const out = [];
  for (const [who, err] of [['Ann', ['DM', 'Color', '<Color>Red']], ['Bob', ['DM', 'Color', '<Color>Red, <Size>L, <Width>2 in']], ['Cy', null]]) {
    for (let i = 0; i < 6; i++) {
      const e = i === 0 && err ? err : ['', '', 'ok'];
      out.push([`${who}${i}`, who, 'FA', 'Suresh N', e[0], e[1], e[2], '', '', '', '', '', '', '', ...ATTS]);
    }
  }
  return out;
}

test('Top 3 – Product Team: ranked by attribute error % (comment attributes included), not SKU error %', async () => {
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([HEAD, ...rows()]), 'Data');
  const f = new FormData(); f.append('files', new Blob([XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })]), 'top.xlsx');
  const st = await call('POST', '/api/uploads', f);
  await call('POST', `/api/uploads/${st.files[0].id}/commit`, { auditDate: '2026-11-24', project: 'Top' });

  await call('PUT', '/api/settings', { errorTargetPct: 20 }); // everybody's attribute % is at or under 20
  let top = (await call('GET', '/api/overview')).top;
  assert.equal(top.basis, 'attribute');
  assert.deepEqual(top.content.map((x) => [x.name, x.attrErrors, x.attrsAudited, x.attrErrorRate]), [['Cy', 0, 24, 0], ['Ann', 1, 24, 4.17], ['Bob', 3, 24, 12.5]]);
  assert.deepEqual(top.content.map((x) => x.rank), [1, 2, 3]);

  await call('PUT', '/api/settings', { errorTargetPct: 5 });  // Bob's 12.5 % is above the set error rate -> left out
  top = (await call('GET', '/api/overview')).top;
  assert.deepEqual(top.content.map((x) => x.name), ['Cy', 'Ann']);
  assert.deepEqual((await call('GET', '/api/champions')).productAttr.map((x) => x.name), ['Cy', 'Ann']); // the champion pop-up follows the same limit
});

test('champion pop-up, Audit Team: SKU based = most error types found, attribute based = most attributes marked wrong', async () => {
  const row = (sku, auditor, e) => [sku, 'Dee', 'FA', auditor, ...(e || ['', '', 'ok']), '', '', '', '', '', '', '', ...ATTS];
  // Xan: 2 SKUs with one wrong attribute each (2 error types, 2 attributes). Yve: 1 SKU with three wrong attributes (1 error type, 3 attributes). Zed: no errors.
  const data = [row('X1', 'Xan', ['DM', 'Color', '<Color>Red']), row('X2', 'Xan', ['DM', 'Size', '<Size>L']), row('Y1', 'Yve', ['DM', 'Color', '<Color>Red, <Size>L, <Width>2 in']), row('Z1', 'Zed')];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([HEAD, ...data]), 'Data');
  const f = new FormData(); f.append('files', new Blob([XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })]), 'auditors.xlsx');
  const st = await call('POST', '/api/uploads', f);
  await call('POST', `/api/uploads/${st.files[0].id}/commit`, { auditDate: '2026-12-01', project: 'Top' });
  const c = await call('GET', '/api/champions');
  assert.deepEqual(c.audit.map((a) => [a.name, a.classifications]), [['Xan', 2], ['Yve', 1]]);
  assert.deepEqual(c.auditAttr.map((a) => [a.name, a.attrErrors]), [['Yve', 3], ['Xan', 2]]);
});
