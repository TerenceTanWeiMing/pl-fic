/* A small SVG line chart: one y-axis, recessive grid, end labels, crosshair tooltip, and a table view. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { moneyShort, money } from '../format';

export interface Series { key: string; name: string; color: string; values: (number | null)[] }

export function LineChart({ x, xLabel, series, gap, height = 220, title }: {
  x: number[];
  xLabel: string;
  series: Series[];
  /** Shade between series[over] and series[under]; `values` is the shortfall the engine worked out (≤ 0 means none). */
  gap?: { over: number; under: number; label: string; values: number[] };
  height?: number;
  title: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  // Draw at the container's real width so text stays at its set size at any screen width.
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(560);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(320, el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [table]);
  const H = height, L = 52, R = 84, T = 12, B = 24;
  const all = useMemo(() => series.flatMap((s) => s.values.filter((v): v is number => v !== null)), [series]);
  const max = niceMax(Math.max(0, ...all));
  const min = Math.min(0, ...all);
  const sx = (i: number) => L + (x.length <= 1 ? 0 : (i / (x.length - 1)) * (W - L - R));
  const sy = (v: number) => T + (1 - (v - min) / (max - min || 1)) * (H - T - B);
  const path = (vals: (number | null)[]) => vals.map((v, i) => (v === null ? '' : `${i && vals[i - 1] !== null ? 'L' : 'M'}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`)).join('');
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => min + f * (max - min));
  const xTicks = x.map((v, i) => ({ v, i })).filter(({ i }) => i === 0 || i === x.length - 1 || i % Math.ceil(x.length / 6) === 0);

  let gapPath = '';
  if (gap) {
    const o = series[gap.over].values, u = series[gap.under].values;
    // Geometry only: the shaded band's top edge is whichever line is higher.
    const top = o.map((v, i) => `${i ? 'L' : 'M'}${sx(i)},${Math.min(sy(v ?? 0), sy(u[i] ?? 0))}`).join('');
    const bottom = u.map((v, i) => [i, v] as const).reverse().map(([i, v]) => `L${sx(i)},${sy(v ?? 0)}`).join('');
    gapPath = `${top}${bottom}Z`;
  }
  // End labels, nudged apart so they never collide.
  const ends = series.map((s, k) => ({ k, y: sy(s.values.at(-1) ?? 0) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
  // Keep the stack inside the plot: if it runs past the baseline, slide it back up.
  const over = (ends.at(-1)?.y ?? 0) - (H - B);
  if (over > 0) ends.forEach((e) => { e.y -= over; });

  if (table) return (
    <div className="chart" ref={box}>
      <div className="chart-head"><span>{title}</span><button className="link" onClick={() => setTable(false)}>Show chart</button></div>
      <div className="table-scroll"><table className="data">
        <thead><tr><th>{xLabel}</th>{series.map((s) => <th key={s.key}>{s.name}</th>)}{gap && <th>{gap.label}</th>}</tr></thead>
        <tbody>{x.map((v, i) => <tr key={v}><td>{v}</td>{series.map((s) => <td key={s.key}>{money(s.values[i])}</td>)}
          {gap && <td>{shortfall(gap.values[i])}</td>}</tr>)}</tbody>
      </table></div>
    </div>
  );
  return (
    <div className="chart" ref={box}>
      <div className="chart-head"><span>{title} · by {xLabel.toLowerCase()}</span><button className="link" onClick={() => setTable(true)}>Show table</button></div>
      <div className="legend">{series.map((s) => <span key={s.key}><i style={{ background: s.color }} />{s.name}</span>)}
        {gap && <span><i className="gap-swatch" />{gap.label}</span>}</div>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const box = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((e.clientX - box.left) / box.width) * W;
          const i = Math.round(((px - L) / (W - L - R)) * (x.length - 1));
          setHover(i >= 0 && i < x.length ? i : null);
        }}>
        {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={sy(t)} y2={sy(t)} className="grid" />
          <text x={L - 6} y={sy(t) + 4} className="tick" textAnchor="end">{moneyShort(t)}</text></g>)}
        {xTicks.map(({ v, i }) => <text key={v} x={sx(i)} y={H - 8} className="tick" textAnchor="middle">{v}</text>)}
        {gap && <path d={gapPath} className="gap" />}
        {series.map((s) => <path key={s.key} d={path(s.values)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" />)}
        {ends.map(({ k, y }) => <text key={k} x={W - R + 6} y={y + 4} className="end-label">{series[k].name}</text>)}
        {hover !== null && <g>
          <line x1={sx(hover)} x2={sx(hover)} y1={T} y2={H - B} className="crosshair" />
          {series.map((s) => s.values[hover] !== null && <circle key={s.key} cx={sx(hover)} cy={sy(s.values[hover]!)} r={4} fill={s.color} stroke="var(--surface)" strokeWidth={2} />)}
        </g>}
      </svg>
      {hover !== null && <div className="tooltip">
        <b>{xLabel} {x[hover]}</b>
        {series.map((s) => <div key={s.key}><i style={{ background: s.color }} />{s.name}: {money(s.values[hover])}</div>)}
        {gap && <div><i className="gap-swatch" />{gap.label}: {shortfall(gap.values[hover])}</div>}
      </div>}
    </div>
  );
}

const shortfall = (v: number | undefined) => (v === undefined ? '—' : v > 0 ? money(v) : 'None');

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v)!;
}
