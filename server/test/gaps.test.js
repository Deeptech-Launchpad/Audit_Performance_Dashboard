// Gap & Similar page (Audit Manager, 1 Dec 2026) + PT status "Updated/Not Updated" = OK.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import { groupOf } from '../src/analytics/gaps.js';
import { ptClass } from '../src/services/followup.js';
import { DEFAULT_SETTINGS } from '../src/services/settings.js';
import { openDb } from '../src/db/index.js';
import { createApp } from '../src/app.js';
import { seedReferenceData } from '../src/services/settings.js';

test('gap notes are grouped by their words (real notes from the uploaded files)', () => {
  assert.equal(groupOf('PN not matched on the source'), 'pn');
  assert.equal(groupOf('Suffix U not matched on the source'), 'pn');
  assert.equal(groupOf('<UOM 14> value to Move <Build Val 14>'), 'move');
  assert.equal(groupOf('<Overall Width>Not valid, <Standards>Not Valid'), 'invalid');
  assert.equal(groupOf('<Product Type>Build Value Missing'), 'missing');
  assert.equal(groupOf('Compatible Grainger Part Number>>Add decision'), 'decision');
  assert.equal(groupOf('please raise query for source series BG 245 only'), 'decision');
  assert.equal(groupOf('Captured canada site (Ca)'), 'source');
  assert.equal(groupOf('PDFs are not opened. Looks like they are dynamic URLs.'), 'source');
  assert.equal(groupOf('https://www.tenaxus.com/en/professional/construction/'), 'source');
  assert.equal(groupOf('<Full Cure Time>day', ['Full Cure Time']), 'attr');
  assert.equal(groupOf('Features>>better use delimiter'), 'attr');
  assert.equal(groupOf('check similar case'), 'other');
});

test('PT status "Updated/Not Updated" is OK (done), not pending', () => {
  assert.equal(ptClass('Updated/Not Updated', DEFAULT_SETTINGS), 'completed');
  assert.equal(ptClass('Not Updated', DEFAULT_SETTINGS), 'pending');
});

/* ------------------------------------------------------------------ upload + page */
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
  // a database saved before the change still says "pending": it is changed once at start-up
  await db.run(`INSERT INTO settings (key, value) VALUES ('ptStatusMap', ?)`, [JSON.stringify({ updated: 'completed', 'not updated': 'pending', 'updated/not updated': 'pending' })]);
  await seedReferenceData(db);
  server = createApp(db).listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
  await call('POST', '/api/auth/setup', { username: 'admin', displayName: 'Admin', password: 'correct-horse-9' });
});
after(() => { server?.close(); });

test('the saved PT status meaning is changed once to OK', async () => {
  const s = await call('GET', '/api/settings');
  assert.equal(s.settings.ptStatusMap['updated/not updated'], 'completed');
});

// newer layout: Gap/Similar in H, Re_Gap/Similar in L, CFB Attr/Comments in N
const HEAD = ['SKU ID', 'SKU Build By', 'Sample', 'Audit By', 'Error Type', 'Attribute/Field', 'Audit Comments', 'Gap/Similar', 'PT Status', 'PT Comments', 'Re-Audit Comments', 'Re_Gap/Similar', 'PT Response', 'CFB Attr/Comments',
  'Att 1', 'Raw Val 1', 'Att 2', 'Raw Val 2'];
const ROWS = [
  ['G1', 'Ann', '', '', '', '', '', 'PN not matched on the source', '', '', '', '', '', '', 'Color', 'Red', 'Size', 'L'],
  ['G2', 'Ann', '', '', '', '', '', '<Size>Build Value Missing', '', '', '', '', '', '', 'Color', 'Red', 'Size', ''],
  ['G3', 'Ann', 'FA', 'Suresh N', 'DM', 'Color', '<Color>Red', '', 'Updated/Not Updated', '', 'ok', '<Color> and <Size> follow consistency', '', '', 'Color', 'Red', 'Size', 'L'],
  ['G4', 'Bob', 'FA', 'Suresh N', '', '', 'ok', '', '', '', '', '', '', '', 'Color', 'Red', 'Size', 'L'],
  ['G5', 'Bob', '', '', '', '', '', 'ok', '', '', '', '', '', '', 'Color', 'Red', 'Size', 'L'],
];

test('Gap & Similar page: Gap + Re-Gap notes, groups, outside the sample, per person; Product Team gap rate', async () => {
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([HEAD, ...ROWS]), 'Data');
  const f = new FormData(); f.append('files', new Blob([XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })]), 'FG_gap.xlsx');
  const st = await call('POST', '/api/uploads', f);
  await call('POST', `/api/uploads/${st.files[0].id}/commit`, { auditDate: '2026-11-18', project: 'Grainger' });

  const g = await call('GET', '/api/gaps');
  assert.deepEqual([g.kpis.skus, g.kpis.gapSkus, g.kpis.outsideSample, g.kpis.reGapSkus, g.kpis.gapAnySkus], [5, 2, 2, 1, 3], '"ok" in Gap is not a note');
  assert.equal(g.kpis.gapRate, 60);
  assert.deepEqual(Object.fromEntries(g.groups.map((x) => [x.key, x.notes])), { pn: 1, missing: 1, attr: 1 });
  const ann = g.members.find((m) => m.name === 'Ann');
  assert.deepEqual([ann.skus, ann.gapSkus, ann.reGapSkus, ann.gapAnySkus, ann.gapRate], [3, 2, 1, 3, 100]);
  assert.equal(g.members.some((m) => m.name === 'Bob'), false, 'nobody without notes is listed');
  const g3 = g.notes.find((n) => n.skuId === 'G3');
  assert.equal(g3.reGap, '<Color> and <Size> follow consistency'); assert.deepEqual(g3.attrs, ['Color', 'Size']);

  const ct = await call('GET', '/api/content-team');
  assert.equal(ct.members.find((m) => m.name === 'Ann').gap.gapRate, 100);
  const sku = await call('GET', '/api/skus/G3');
  assert.equal(sku.history[0].reGapSimilar, '<Color> and <Size> follow consistency');
  assert.equal(sku.history[0].ptClass, 'completed', 'Updated/Not Updated = OK');
});
