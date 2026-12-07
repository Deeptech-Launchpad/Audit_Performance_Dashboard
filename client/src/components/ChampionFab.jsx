// "Champions" button in the bottom-right corner of the Overview. It opens a panel with the best people of one week or one month:
// Product Team = up to 3 people with the lowest error %, only at or under the error rate set in Settings (the server decides), Audit Team = the one auditor who found the most. Same rows as the Overview's Top 3. Styles: champion.css
import { useEffect, useRef, useState } from 'react';
import { useApi } from '../lib/api.js';
import { monthLabel, num, pct, weekLabel } from '../lib/format.js';
import { ListRow } from './OverviewParts.jsx';

const Trophy = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" />
  </svg>
);
const weekName = (w) => `${weekLabel(w)} ${new Date(w).getUTCFullYear()}`;

/** Two or more choices in one pill. items: [key, label, disabled?, title?] */
const Switch = ({ label, value, items, onChange }) => (
  <div className="ch-switch" role="group" aria-label={label}>
    {items.map(([k, l, off, title]) => <button key={k} type="button" aria-pressed={value === k} className={value === k ? 'on' : ''} disabled={off} title={title} onClick={() => onChange(k)}>{l}</button>)}
  </div>
);

const Team = ({ name, rule, empty, children }) => (
  <section className="ch-team">
    <div className="ch-team-h"><h3>{name}</h3><span>{rule}</span></div>
    {children.length ? <ol className="t3-list">{children}</ol> : <p className="ch-empty">{empty}</p>}
  </section>
);

export default function ChampionFab() {
  const [open, setOpen] = useState(false); const root = useRef();
  const [period, setPeriod] = useState('week'); const [picked, setPicked] = useState(''); // picked = one older week or month; empty = the latest
  const [basis, setBasis] = useState('attr'); // both teams: attribute based or SKU based
  const st = useApi('/api/champions', { period, ...(picked ? { [period]: picked } : {}) }, { skip: !open });
  useEffect(() => { if (!open) setPicked(''); }, [open]); // every time it is opened it starts at the newest period again
  useEffect(() => {
    if (!open) return undefined;
    const key = (e) => e.key === 'Escape' && setOpen(false);
    const click = (e) => { if (root.current && !root.current.contains(e.target)) setOpen(false); };
    window.addEventListener('keydown', key); document.addEventListener('mousedown', click);
    return () => { window.removeEventListener('keydown', key); document.removeEventListener('mousedown', click); };
  }, [open]);

  const d = st.data; const monthly = d?.period === 'month';
  const current = monthly ? d.month : d?.week?.start; const list = (monthly ? d?.months : d?.weeks) || []; const nameOf = monthly ? monthLabel : weekName;
  const hasAttr = d?.teamAttrErrorRate != null; const attr = basis === 'attr' && hasAttr; // no attribute columns in this period -> SKU based
  const people = (attr ? d?.productAttr : d?.product) || [];
  const topAuditor = ((attr ? d?.auditAttr : d?.audit) || []).slice(0, 1); // a small team: one topper
  const teamRate = attr ? d?.teamAttrErrorRate : d?.teamErrorRate;
  const link = (page, key, id) => `${page}?${new URLSearchParams({ [key]: id, [monthly ? 'month' : 'week']: current })}`; // opens the person for the same week or month

  return (
    <div className="ch-root" ref={root}>
      {open && (
        <div className="ch-panel" role="dialog" aria-label="Champions">
          <div className="ch-head">
            <div><h2>{period === 'month' ? 'Champions of the month' : 'Champions of the week'}</h2>
              <p>{current ? `${nameOf(current)}${d.latest ? ` · latest ${monthly ? 'month' : 'week'} with data` : ''}` : st.loading ? 'Loading…' : 'No audit data yet'}</p></div>
            <button type="button" className="ch-x" onClick={() => setOpen(false)} aria-label="Close">×</button>
          </div>
          <div className="ch-tools">
            <Switch label="Period" value={period} items={[['week', 'Week'], ['month', 'Month']]} onChange={(k) => { setPeriod(k); setPicked(''); }} />
            {list.length > 0 && <select aria-label={monthly ? 'Choose a month' : 'Choose a week'} value={current} onChange={(e) => setPicked(e.target.value)}>{list.map((x) => <option key={x} value={x}>{nameOf(x)}</option>)}</select>}
            <Switch label="Rank both teams by" value={attr ? 'attr' : 'sku'} items={[['sku', 'SKU based'], ['attr', 'Attribute based', !!d && !hasAttr, d && !hasAttr ? 'The files of this period have no attribute columns' : undefined]]} onChange={setBasis} />
          </div>
          {st.loading && !d && <div className="skeleton" style={{ height: 250 }} />}
          {st.error && <div className="alert error"><div>{st.error.message}</div></div>}
          {d && !current && <p className="ch-empty">No audit data yet. Upload an audit file first.</p>}
          {current && (
            <div className="ch-body" key={`${current}${attr}`}>
              <Team name="Product Team" rule={`${attr ? 'Attribute' : 'SKU'} error ${d.target}% or lower${teamRate != null ? ` · whole team ${pct(teamRate)}` : ''}`} empty={d.ranked ? `Nobody is at or under the ${d.target}% error rate in this ${monthly ? 'month' : 'week'}.` : `Nobody had ${d.minSample} or more audited SKUs, so nobody can be ranked fairly.`}>
                {people.map((x, i) => {
                  const rate = attr ? x.attrErrorRate : x.errorRate;
                  return <ListRow key={x.id ?? x.name} n={i + 1} name={x.name} to={link('/content', 'builderId', x.id)} valueText={pct(rate)} rate={rate}
                    line={attr ? `${num(x.attrErrors)} of ${num(x.attrsAudited)} audited attributes had errors` : `${x.errorSkus} of ${x.samples} audited SKUs had errors`} />;
                })}
              </Team>
              <Team name="Audit Team" rule={attr ? 'Most wrong attributes found' : 'Most error types found'} empty="No auditor recorded an error in this period.">
                {topAuditor.map((x) => (
                  <ListRow key={x.id ?? x.name} n={1} name={x.name} to={link('/audit', 'auditorId', x.id)}
                    valueText={attr ? `${num(x.attrErrors)} wrong attribute${x.attrErrors === 1 ? '' : 's'}` : `${num(x.classifications)} error type${x.classifications === 1 ? '' : 's'}`}
                    line={`${attr ? `found in ${num(x.attrsAudited)} attributes` : `found on ${num(x.errorSkus)} of ${num(x.skusAudited)} SKUs`}${x.cases ? ` · ${x.closedCases} of ${x.cases} cases closed` : ''}`} />))}
              </Team>
              <p className="ch-note">All projects and files. Updates by itself when newer files are uploaded.</p>
            </div>
          )}
        </div>
      )}
      <button type="button" className="ch-btn" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Champions" title="Champions"><Trophy /></button>
    </div>
  );
}