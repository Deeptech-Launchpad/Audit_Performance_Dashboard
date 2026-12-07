// Building blocks of the Overview page (kept small on purpose: the page is meant to be read in about 10 seconds).
// Styles: overview.css + overview-cards.css (Dec 2026: plain corporate cards, weekly bar chart, mistakes donut, Top 3 cards).
// Nothing here calculates audit numbers: the page passes in what the server already worked out.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart, ReferenceLine, ResponsiveContainer, Sector, Tooltip, XAxis, YAxis } from 'recharts';
import { ANIMATE } from '../lib/motion.js';
import { LEVELS, num, pct } from '../lib/format.js';
import { AnimatedValue, Info, useRateTone } from './ui.jsx';
import { codeColor } from './charts.jsx';
import Medal from './Medal.jsx';

/** good / watch / improve for a team-level error rate */
export function rateTone(rate, target, margin) {
  if (rate == null) return null;
  return rate <= target ? 'good' : rate <= target + margin ? 'watch' : 'improve';
}

/** Two-way switch (pill tabs) */
export function Seg({ value, onChange, items, label }) {
  return (
    <div className="seg" role="tablist" aria-label={label}>
      {items.map(([k, text]) => (
        <button key={k} type="button" role="tab" aria-selected={value === k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{text}</button>))}
    </div>
  );
}

/* ---------- small line icons for the key-number cards (one grey colour) ---------- */
const TILE_ICONS = {
  box: 'M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  pie: 'M21.2 15.9A10 10 0 1 1 8 2.8M22 12A10 10 0 0 0 12 2v10z',
  alert: 'M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01',
  target: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  hourglass: 'M6 2h12M6 22h12M7 2v4l5 6 5-6V2M7 22v-4l5-6 5 6v4',
  layers: 'M12 2l10 5-10 5L2 7zM2 17l10 5 10-5M2 12l10 5 10-5',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  check: 'M22 11.1V12a10 10 0 1 1-5.9-9.1M22 4L12 14l-3-3',
};
const TileIcon = ({ name }) => (
  <span className="stat-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={TILE_ICONS[name] || TILE_ICONS.box} /></svg></span>
);

/** A key number. The whole tile is one click target (a stretched button/link) so the (i) help button inside it stays a separate control.
*/
export function StatTile({ label, value, sub, info, tone, to, onClick, hint, rate, icon }) {
  const act = to || onClick; const rt = useRateTone()(rate);
  const ariaGo = `${label}: ${typeof value === 'string' ? value : num(value)}. ${hint || 'Open details'}`;
  const isText = typeof value === 'string' && /[a-z]/i.test(value);
  return (
    <div className={`stat ${tone ? `tone-${tone}` : ''} ${act ? 'clickable' : ''}`}>
      {to && <Link className="stat-hit" to={to} aria-label={ariaGo} title={hint} />}
      {onClick && <button type="button" className="stat-hit" onClick={onClick} aria-label={ariaGo} title={hint} />}
      <div className="stat-lbl">{icon && <TileIcon name={icon} />}<span className="stat-lbl-t">{label}</span>{info && <Info text={info} />}</div>
      <div className={`stat-val ${isText ? 'is-text' : rt ? `rate rate-${rt}` : ''}`}><AnimatedValue value={value} /></div>
      {sub && <div className="stat-sub">{sub}</div>}
      {act && <span className="stat-go" aria-hidden="true">↗</span>}
    </div>
  );
}

/* ---------- most common mistakes: donut + list ---------- */
const TOP_SLICES = 5; // a donut stays readable with up to 6 parts: the 5 biggest + "Other"
const ActiveSlice = (p) => <Sector {...p} outerRadius={p.outerRadius + 5} />;

/** Donut of the mistake kinds (share of all mistakes) with the list beside it. Each row / slice opens Error Analysis for that mistake.
 *  The name, count and share are written in the list, so the colour (same as on Error Analysis) is only a helper. */
export function MistakeList({ types, total, linkFor }) {
  const nav = useNavigate();
  const [all, setAll] = useState(false); const [act, setAct] = useState(null);
  const asSlice = (t) => ({ code: t.code, name: t.name, v: t.classifications, skus: t.skus, color: codeColor(t.code) });
  const folded = types.length > TOP_SLICES + 1 ? types.slice(TOP_SLICES) : [];
  const slices = folded.length
    ? [...types.slice(0, TOP_SLICES).map(asSlice), { code: '_other', name: `Other (${folded.length} kinds)`, v: folded.reduce((a, t) => a + t.classifications, 0), color: 'var(--few)', other: true }]
    : types.map(asSlice);
  const rows = all ? types.map(asSlice) : slices;
  const sliceOf = (code) => slices.findIndex((s) => s.code === code || (s.other && folded.some((f) => f.code === code)));
  const ai = act == null ? -1 : sliceOf(act);
  const shown = ai >= 0 ? (rows.find((r) => r.code === act) || slices[ai]) : null;
  const share = (v) => pct(total ? (v / total) * 100 : null, 0);
  return (
    <div className="mkd">
      <div className="mkd-chart" role="img" aria-label={`Share of mistakes: ${slices.map((s) => `${s.name} ${s.v}`).join(', ')}`} onMouseLeave={() => setAct(null)}>
        <PieChart width={156} height={156}>
          <Pie data={slices} dataKey="v" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={70} startAngle={90} endAngle={-270} stroke="var(--surface)" strokeWidth={2}
            isAnimationActive={ANIMATE} animationDuration={900} activeIndex={ai >= 0 ? ai : undefined} activeShape={ActiveSlice}
            onMouseEnter={(_, i) => setAct(slices[i].code)} onClick={(_, i) => { const s = slices[i]; if (s.other) setAll(true); else nav(linkFor(s.code)); }}>
            {slices.map((s) => <Cell key={s.code} fill={s.color} style={{ cursor: 'pointer', outline: 'none' }} />)}
          </Pie>
        </PieChart>
        <div className="mkd-center" aria-hidden="true">
          <b>{num(shown ? shown.v : total)}</b>
          <span>{shown ? (shown.other ? 'other' : shown.code) : 'mistakes'}</span>
          {shown && <em>{share(shown.v)}</em>}
        </div>
      </div>
      <div className="mkd-side">
        <ul className="mkd-list">
          {rows.map((r, i) => {
            const inner = (<>
              <span className="mkd-dot" style={{ background: r.color }} aria-hidden="true" />
              <span className="mkd-name"><span className="mkd-nt">{r.name}</span>{!r.other && <span className="mkd-code">{r.code}</span>}</span>
              <span className="mkd-val"><b>{num(r.v)}</b> <span>{share(r.v)}</span></span>
            </>);
            return (
              <li key={r.code} style={{ '--i': i }} className={act === r.code || (r.other && ai >= 0 && slices[ai]?.other) ? 'on' : ''} onMouseEnter={() => setAct(r.code)} onMouseLeave={() => setAct(null)}>
                {r.other
                  ? <button type="button" className="mkd-row" onClick={() => setAll(true)} title="Show every kind of mistake">{inner}</button>
                  : <Link to={linkFor(r.code)} className="mkd-row" onFocus={() => setAct(r.code)} onBlur={() => setAct(null)} title={`${r.name}: ${r.v} mistakes on ${r.skus} SKU${r.skus === 1 ? '' : 's'}. Click to see them.`}>{inner}</Link>}
              </li>);
          })}
        </ul>
        {folded.length > 0 && <button type="button" className="btn small link mix-more" onClick={() => setAll((v) => !v)}>{all ? 'Show fewer' : `Show all ${types.length} kinds`}</button>}
      </div>
    </div>
  );
}

/* ---------- weekly error %: bar chart ---------- */
function TrendTip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const w = payload[0].payload;
  return (
    <div className="chart-tip trend-tip">
      <b>{w.label}</b>
      <div className="trend-tip-v">{pct(w.errorRate)} <span>error rate</span></div>
      {w.samples != null && <div className="trend-tip-s">{num(w.errorSkus)} of {num(w.samples)} audited SKUs had errors</div>}
    </div>
  );
}

/** Weekly error % as bars, each bar coloured by its level (lowest / moderate / high, as everywhere in the app), with the set error rate as a dashed line. */
export function ErrorTrend({ data, target, margin = 15, height = 250 }) {
  const maxRate = Math.max(0, ...data.map((d) => d.errorRate || 0));
  const top = Math.max(target * 1.6, maxRate * 1.2, 10); const step = top <= 25 ? 5 : top <= 50 ? 10 : 20; // clean side labels: 0 / 10 / 20 …
  const yMax = Math.ceil(top / step) * step; const ticks = Array.from({ length: yMax / step + 1 }, (_, i) => i * step);
  const tone = (r) => rateTone(r, target, margin) || 'few';
  const labelAll = data.length <= 10; // a value on every bar only while there are few bars; otherwise just the latest week
  const lastIdx = data.reduce((a, d, i) => (d.errorRate != null ? i : a), -1);
  const used = ['good', 'watch', 'improve'].filter((t) => data.some((d) => d.errorRate != null && tone(d.errorRate) === t));
  const keyText = { good: `${LEVELS.good.label} (${target}% or lower)`, watch: `${LEVELS.watch.label} (up to ${target + margin}%)`, improve: `${LEVELS.improve.label} (above ${target + margin}%)` };
  return (
    <>
      <div className="trend-box" style={{ minHeight: height }}><div className="trend-fill">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ left: 0, right: 80, top: 22, bottom: 0 }} barCategoryGap="30%">
            <CartesianGrid vertical={false} stroke="var(--line-2)" />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: 'var(--line)' }} />
            <YAxis tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} width={44} domain={[0, yMax]} ticks={ticks} interval={0} />
            <Tooltip content={<TrendTip />} cursor={{ fill: 'var(--surface-2)', opacity: 0.7 }} />
            <Bar dataKey="errorRate" name="Error %" maxBarSize={40} radius={[4, 4, 0, 0]} isAnimationActive={ANIMATE} animationDuration={900} animationEasing="ease-out">
              {data.map((d, i) => <Cell key={d.week ?? i} fill={`var(--${tone(d.errorRate)})`} />)}
              <LabelList dataKey="errorRate" position="top" offset={6} className="trend-lbl"
                content={(p) => (p.value == null || (!labelAll && p.index !== lastIdx) ? null
                  : <text x={p.x + p.width / 2} y={p.y - 7} textAnchor="middle" className="trend-lbl">{pct(p.value)}</text>)} />
            </Bar>
            <ReferenceLine y={target} stroke="var(--ink-2)" strokeOpacity={0.8} strokeWidth={1.5} strokeDasharray="5 4" ifOverflow="extendDomain"
              label={{ value: `Set rate ${target}%`, position: 'right', fontSize: 11, fill: 'var(--ink-2)', fontWeight: 650 }} />
          </BarChart>
        </ResponsiveContainer>
      </div></div>
      {used.length > 0 && (
        <ul className="trend-key" aria-label="Bar colours">
          {used.map((t) => <li key={t}><i className={`k-${t}`} aria-hidden="true" />{keyText[t]}</li>)}
        </ul>)}
    </>
  );
}

/** "Latest week" chip for the chart header: the latest week's error % and the change from the week before (lower = better). */
export function TrendChip({ weeks }) {
  const w = weeks.filter((x) => x.errorRate != null && x.samples > 0); const last = w[w.length - 1]; const prev = w[w.length - 2];
  if (!last) return null;
  const diff = prev ? Math.round((last.errorRate - prev.errorRate) * 10) / 10 : null;
  const dir = diff == null || diff === 0 ? 'flat' : diff < 0 ? 'down' : 'up';
  return (
    <span className={`trend-chip ${dir}`} title={prev ? `Latest week ${last.label}: ${pct(last.errorRate)} · week before (${prev.label}): ${pct(prev.errorRate)}` : `Latest week ${last.label}`}>
      <span className="trend-chip-k">Latest week</span><b>{pct(last.errorRate)}</b>
      {diff != null && <span className="trend-chip-d"><i aria-hidden="true">{dir === 'down' ? '▼' : dir === 'up' ? '▲' : '●'}</i>{dir === 'flat' ? 'no change' : `${Math.abs(diff)} pts ${dir === 'down' ? 'lower' : 'higher'}`}</span>}
    </span>
  );
}

/* ---------- Top 3: one row per person with a gold, silver or bronze medal ---------- */
export function ListRow({ n, name, to, line, valueText, rate }) {
  const rt = useRateTone()(rate);
  const m = /^([\d.,]+%?)\s*(.*)$/.exec(String(valueText ?? '')); // "35 error types" -> "35" + "error types"
  return (
    <li className="t3" style={{ '--i': n - 1 }}>
      <Medal place={n} />
      <div className="t3-who">
        <Link to={to} className="t3-name" title={name}>{name}</Link>
        <div className="t3-line">{line}</div>
      </div>
      <div className={`t3-fig ${rt ? `rate rate-${rt}` : ''}`}>
        {m ? <><span className="t3-num"><AnimatedValue value={m[1]} /></span>{m[2] && <span className="t3-unit">{m[2]}</span>}</> : <span className="t3-num">{valueText}</span>}
      </div>
    </li>
  );
}
