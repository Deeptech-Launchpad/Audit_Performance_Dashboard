// "Gap & Similar" page: the Gap/Similar notes (problems the auditor found, mostly on SKUs OUTSIDE the audit sample) and the
// Re_Gap/Similar notes (problems found during the re-audit). They never change the error rate; they get their own numbers.
// Decisions (Audit Manager, 1 Dec 2026): Gap rate is shown here AND on the Product Team page; Re-Gap notes count for the
// Product Team member who built the SKU; everyone can see the page.

const EMPTY = /^(ok|okay|na|n\/a|nil|none|no|-+|\.+|x)$/i; // a cell with only this is not a note

/** The groups, checked in this order; the first that matches names the note. */
export const GAP_GROUPS = [
  { key: 'pn', name: 'PN not matched', test: (t) => /\b(pn|p\/n|part\s*(no|number|#)|mpn|suffix|model)\b[^.|]*\bnot\s*match/i.test(t) || /\bnot\s*match[^.|]*\b(pn|part\s*(no|number)|mpn|suffix)\b/i.test(t) },
  { key: 'move', name: 'Value move', test: (t) => /\bmov(e|ed|es|ing)\b/i.test(t) },
  { key: 'invalid', name: 'Invalid / wrong', test: (t) => /\b(not\s*valid|invalid|in-valid|wrong|incorrect)\b/i.test(t) },
  { key: 'missing', name: 'Value missing', test: (t) => /\b(missing|missed|not\s+captured|not\s+found|left\s+empty)\b/i.test(t) },
  { key: 'decision', name: 'Decision / query', test: (t) => /\b(decision|query|queries|raise|confirm)\b/i.test(t) },
  { key: 'source', name: 'Source / URL', test: (t) => /(https?:\/\/|www\.)|\b(url|urls|source|site|link|links)\b|\bpdfs?\b[^.|]*\bnot\s+open/i.test(t) },
  { key: 'attr', name: 'Attribute fix', test: (t, attrs) => attrs.length > 0 || />>|<[^<>]{2,60}>/.test(t) },
  { key: 'other', name: 'Other', test: () => true },
];
export const groupOf = (text, attrs = []) => GAP_GROUPS.find((g) => g.test(text, attrs)).key;
const isNote = (s) => !!s && !EMPTY.test(s.trim());

/** one row per record that has a Gap or Re-Gap note */
export function gapNotes(recs) {
  const out = [];
  for (const r of recs) {
    const gap = isNote(r.gap) ? r.gap : ''; const reGap = isNote(r.reGap) ? r.reGap : '';
    if (!gap && !reGap) continue;
    out.push({ r, gap, reGap, group: groupOf([gap, reGap].filter(Boolean).join(' | '), r.gapAttrs || []) });
  }
  return out;
}

/** Gap numbers of one group of records (a person, or everyone): SKUs with a note ÷ all their SKUs. */
export function gapStats(recs) {
  const skus = new Set(); const gapSkus = new Set(); const reGapSkus = new Set(); const anySkus = new Set();
  for (const r of recs) {
    skus.add(r.skuId);
    if (isNote(r.gap)) { gapSkus.add(r.skuId); anySkus.add(r.skuId); }
    if (isNote(r.reGap)) { reGapSkus.add(r.skuId); anySkus.add(r.skuId); }
  }
  return { skus: skus.size, gapSkus: gapSkus.size, reGapSkus: reGapSkus.size, gapAnySkus: anySkus.size,
    gapRate: skus.size ? Math.round((anySkus.size / skus.size) * 10000) / 100 : null };
}

export function gapsPage(recs, upNames = {}) {
  const notes = gapNotes(recs);
  const sampledSkus = new Set(recs.filter((r) => r.sampled).map((r) => r.skuId));
  const team = gapStats(recs);
  const outside = new Set(notes.filter((n) => n.gap && !sampledSkus.has(n.r.skuId)).map((n) => n.r.skuId));
  const attrCount = new Map(); // attribute -> SKUs
  for (const n of notes) for (const a of n.r.gapAttrs || []) { if (!attrCount.has(a)) attrCount.set(a, new Set()); attrCount.get(a).add(n.r.skuId); }
  const groups = GAP_GROUPS.map((g) => {
    const ns = notes.filter((n) => n.group === g.key);
    return { key: g.key, name: g.name, notes: ns.length, skus: new Set(ns.map((n) => n.r.skuId)).size };
  }).filter((g) => g.notes > 0);
  // per Product Team member (the person who built the SKU): Gap + Re-Gap notes count for them
  const byMember = new Map();
  for (const r of recs) { const k = r.builderId ?? `name:${r.builder}`; if (!byMember.has(k)) byMember.set(k, []); byMember.get(k).push(r); }
  const members = [...byMember.values()].map((rs) => {
    const st = gapStats(rs); const ns = gapNotes(rs); const cnt = {};
    for (const n of ns) cnt[n.group] = (cnt[n.group] || 0) + 1;
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    return { id: rs[0].builderId, name: rs[0].builder, ...st, notes: ns.length, topGroup: top ? GAP_GROUPS.find((g) => g.key === top[0]).name : null };
  }).filter((m) => m.notes > 0).sort((a, b) => b.gapAnySkus - a.gapAnySkus || (b.gapRate ?? 0) - (a.gapRate ?? 0) || String(a.name).localeCompare(String(b.name)));
  return {
    kpis: { skus: team.skus, gapSkus: team.gapSkus, outsideSample: outside.size, reGapSkus: team.reGapSkus, gapAnySkus: team.gapAnySkus, gapRate: team.gapRate,
      attrsNamed: [...attrCount.values()].reduce((a, s) => a + s.size, 0), hasReGapColumn: recs.some((r) => r.reGap !== undefined) },
    groups, members,
    topAttributes: [...attrCount.entries()].map(([attribute, s]) => ({ attribute, skus: s.size })).sort((a, b) => b.skus - a.skus || a.attribute.localeCompare(b.attribute)).slice(0, 12),
    notes: notes.map(({ r, gap, reGap, group }) => ({
      id: r.id, skuId: r.skuId, auditDate: r.auditDate, file: upNames[r.uploadId] || '', builder: r.builder, builderId: r.builderId,
      sampled: r.sampled, errorType: (r.codes || []).join(' | '), gap, reGap, group, groupName: GAP_GROUPS.find((g) => g.key === group).name, attrs: r.gapAttrs || [],
    })),
  };
}
