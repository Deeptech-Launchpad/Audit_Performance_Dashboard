// Gap & Similar: the Gap/Similar notes (problems found mostly on SKUs outside the audit sample) and the Re_Gap/Similar notes
// (problems found during the re-audit). They count for the Product Team member who built the SKU; the error rate is not changed.
import { useMemo, useState } from 'react';
import { download, useApi } from '../lib/api.js';
import { useFilters } from '../lib/filters.jsx';
import { date, num, pct } from '../lib/format.js';
import { Async, Card, DataTable, Info, Kpi, PageHeader } from '../components/ui.jsx';
import PageHero from '../components/PageHero.jsx';
import FilterBar from '../components/FilterBar.jsx';
import { useDetails } from '../components/Details.jsx';
import '../gaps.css';

const ALLOWED = ['from', 'to', 'week', 'month', 'builderId', 'uploadId', 'project'];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** the note with the SKU's attribute names highlighted */
function Marked({ text, attrs }) {
  if (!text) return <span className="muted">—</span>;
  if (!attrs?.length) return <>{text}</>;
  const re = new RegExp(`(${[...attrs].sort((a, b) => b.length - a.length).map((a) => esc(a).replace(/\\-|-/g, '[-–—]').replace(/\s+/g, '\\s*')).join('|')})`, 'gi');
  const parts = text.split(re);
  return <>{parts.map((p, i) => (i % 2 ? <mark key={i} className="gap-attr">{p}</mark> : p))}</>;
}

export default function Gaps() {
  const { params } = useFilters(ALLOWED);
  const st = useApi('/api/gaps', params);
  return (
    <>
      <PageHeader title="Gap & Similar" subtitle="Problems the auditors noted outside the audit sample (Gap/Similar) and during the re-audit (Re_Gap/Similar). They do not change the error rate; they show whose work has more problems beyond the sample.">
        <button className="btn" onClick={() => download('/api/gaps/export', params, 'gap-and-similar.xlsx')}>Download Excel</button>
      </PageHeader>
      <FilterBar show={['period', 'builder', 'file', 'project']} />
      <Async state={st} emptyWhen={(d) => d.notes.length === 0}
        empty={<div className="card"><div className="empty"><h3>No Gap or Re-Gap notes</h3>There are no Gap/Similar or Re_Gap/Similar notes in the files for these filters.</div></div>}>
        {(d) => <Body d={d} />}
      </Async>
    </>
  );
}

function Body({ d }) {
  const { openSku } = useDetails();
  const [group, setGroup] = useState(''); const [kind, setKind] = useState('');
  const k = d.kpis; const maxG = Math.max(1, ...d.groups.map((g) => g.notes));
  const rows = useMemo(() => d.notes.filter((n) => (!group || n.group === group) && (!kind || (kind === 'gap' ? n.gap : n.reGap))), [d, group, kind]);

  const memberCols = [
    { key: 'name', label: 'Product Team member', render: (m) => <b>{m.name}</b> },
    { key: 'skus', label: 'All SKUs', num: true },
    { key: 'gapSkus', label: <>Gap SKUs <Info text="Their SKUs with a Gap/Similar note." /></>, num: true },
    { key: 'reGapSkus', label: <>Re-Gap SKUs <Info text="Their SKUs with a Re_Gap/Similar note (found during the re-audit)." /></>, num: true },
    { key: 'gapRate', label: <>Gap rate <Info text="SKUs with a Gap or Re-Gap note ÷ all their SKUs × 100." /></>, num: true, sort: (m) => m.gapRate ?? -1, render: (m) => <b>{m.gapRate == null ? '—' : pct(m.gapRate)}</b> },
    { key: 'topGroup', label: 'Most common', render: (m) => m.topGroup || '—' },
  ];
  const noteCols = [
    { key: 'skuId', label: 'SKU', render: (n) => <><b>{n.skuId}</b><div className="small muted">{date(n.auditDate)}</div></> },
    { key: 'builder', label: 'Built by' },
    { key: 'sampled', label: 'In sample', sort: (n) => (n.sampled ? 1 : 0), render: (n) => (n.sampled ? <span className="badge info">Audited</span> : <span className="badge plain">Outside</span>) },
    { key: 'groupName', label: 'Group', render: (n) => <span className={`gap-g gap-g-${n.group}`}>{n.groupName}</span> },
    { key: 'gap', label: 'Gap/Similar', render: (n) => <div className="gap-text"><Marked text={n.gap} attrs={n.attrs} /></div> },
    { key: 'reGap', label: 'Re_Gap/Similar', render: (n) => <div className="gap-text"><Marked text={n.reGap} attrs={n.attrs} /></div> },
  ];

  return (
    <>
      <PageHero eyebrow="Gap & Similar" title={`${num(k.gapAnySkus)} of ${num(k.skus)} SKUs ${k.gapAnySkus === 1 ? 'has' : 'have'} a gap note.`}
        fig={k.gapRate == null ? undefined : { value: pct(k.gapRate), fill: k.gapRate, label: 'Gap rate', line: `${num(k.outsideSample)} outside the audit sample` }} />
      <div className="grid g4 mb">
        <Kpi icon="gap" label="SKUs with a Gap note" value={num(k.gapSkus)} sub={`of ${num(k.skus)} SKUs`} info="SKUs whose Gap/Similar column has a note." />
        <Kpi icon="box" label="Outside the audit sample" value={num(k.outsideSample)} sub="problems found beyond the sample" info="SKUs with a Gap note that were NOT in the audit sample: the auditor found the same kind of problem on other SKUs." />
        <Kpi icon="search" label="SKUs with a Re-Gap note" value={num(k.reGapSkus)} sub="found during the re-audit" info="SKUs whose Re_Gap/Similar column has a note. Only the newer file layout (column L) has this column." />
        <Kpi icon="pie" label="Gap rate" value={k.gapRate == null ? '—' : pct(k.gapRate)} sub={`${num(k.gapAnySkus)} SKUs with any note · ${num(k.attrsNamed)} attributes named`} info="SKUs with a Gap or Re-Gap note ÷ all SKUs × 100. Attributes named = attribute names of the SKU written in the notes (checked against the SKU's own attribute list)." />
      </div>

      <div className="grid g2 mb">
        <Card title="What kind of gaps" info="Each note is put in one group by its words, checked in this order: PN not matched, Value move, Invalid / wrong, Value missing, Decision / query, Source / URL, Attribute fix (an attribute is named), Other. Click a group to see its notes below.">
          <div className="gap-groups">{d.groups.map((g) => (
            <button key={g.key} className={`gap-grow ${group === g.key ? 'on' : ''}`} onClick={() => setGroup(group === g.key ? '' : g.key)}>
              <span className="gap-gname">{g.name}</span>
              <span className="gap-bar"><i className={`gap-g-${g.key}`} style={{ width: `${(g.notes / maxG) * 100}%` }} /></span>
              <b>{num(g.notes)}</b><span className="muted small">{num(g.skus)} SKUs</span>
            </button>))}</div>
        </Card>
        <Card title="Most named attributes" info="Attribute names of the SKU written in the Gap or Re-Gap notes, and on how many SKUs.">
          {d.topAttributes.length ? <div className="gap-attrs">{d.topAttributes.map((a) => <span key={a.attribute} className="tag">{a.attribute} <b>{a.skus}</b></span>)}</div>
            : <div className="empty">No attribute names in these notes.</div>}
        </Card>
      </div>

      <Card title="By Product Team member" className="mb" flush info="Gap and Re-Gap notes count for the person who built the SKU. The error rate is not changed by them.">
        <div className="card-b"><DataTable columns={memberCols} rows={d.members} rowKey={(m) => m.id ?? m.name} initialSort={{ key: 'gapSkus', dir: 'desc' }} pageSize={10} /></div>
      </Card>

      <Card title={`All notes (${num(rows.length)})`} flush
        actions={<div className="row gap-s">
          <select aria-label="Kind" value={kind} onChange={(e) => setKind(e.target.value)}><option value="">Gap and Re-Gap</option><option value="gap">Gap/Similar only</option><option value="regap">Re_Gap/Similar only</option></select>
          <select aria-label="Group" value={group} onChange={(e) => setGroup(e.target.value)}><option value="">All groups</option>{d.groups.map((g) => <option key={g.key} value={g.key}>{g.name}</option>)}</select>
        </div>}>
        <div className="card-b"><DataTable columns={noteCols} rows={rows} rowKey={(n) => n.id} onRowClick={(n) => openSku(n.skuId)} pageSize={15} /></div>
      </Card>
    </>
  );
}
