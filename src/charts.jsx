import React, { useState, useId, useRef, useLayoutEffect } from 'react';
import {
  metrics,
  dates,
  colors,
  palette,
  unitFor,
  fmt,
  markerIndices,
  validPeriod,
  periodText,
  name,
  stat,
  date,
  val,
  range,
  ranked,
  share,
} from './data';
import { useFormat } from './controls';
import { ChevronDown, Info, Maximize2, ChartNoAxesCombined, CalendarRange } from 'lucide-react';

function paths(values, x, y) {
  const all = [];
  let points = [];
  const finish = () => {
    if (!points.length) return;
    let d = 'M' + points[0].join(' ');
    for (let j = 1; j < points.length; j++) {
      const [a, b] = points[j - 1],
        [c, e] = points[j],
        w = (c - a) * 0.32;
      const slope = (i) => {
        if (i === 0 || i === points.length - 1) return 0;
        const l = points[i][1] - points[i - 1][1],
          r = points[i + 1][1] - points[i][1];
        return l * r <= 0 ? 0 : (2 * l * r) / (l + r);
      };
      d +=
        ' C' +
        (a + w) +
        ' ' +
        (b + 0.32 * slope(j - 1)) +
        ' ' +
        (c - w) +
        ' ' +
        (e - 0.32 * slope(j)) +
        ' ' +
        c +
        ' ' +
        e;
    }
    all.push({ d, left: points[0][0], right: points.at(-1)[0], last: points.at(-1) });
    points = [];
  };
  values.forEach((v, i) => {
    if (v == null) finish();
    else points.push([x(i), y(v)]);
  });
  finish();
  return all;
}
export function Spark({ t, k, b, color, span }) {
  const { points } = useFormat();
  const id = useId(),
    all = range(t, span).map((i) => val(i, k, b)),
    valid = all.filter((x) => x != null);
  if (valid.length < 2) return <div className="spark" />;
  const lo = Math.min(...valid),
    hi = Math.max(...valid);
  const xpos = (i) => 3 + (i * 194) / (all.length - 1),
    ypos = (v) => (hi === lo ? 20 : 33 - (29 * (v - lo)) / (hi - lo));
  return (
    <svg aria-hidden="true" className="spark" preserveAspectRatio="none" viewBox="0 0 200 42">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".18" />
          <stop offset="1" stopColor={color} stopOpacity=".005" />
        </linearGradient>
      </defs>
      {paths(all, xpos, ypos).map(({ d, left, right }, i) => (
        <g key={i}>
          <path d={d + ' L' + right + ' 42 H' + left + ' Z'} fill={'url(#' + id + ')'} />
          <path
            d={d}
            fill="none"
            stroke={color}
            strokeWidth="1.85"
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
          />
        </g>
      ))}
      {markerIndices(all, points).map((i) => (
        <circle
          key={i}
          cx={xpos(i)}
          cy={ypos(all[i])}
          r={all.length > 70 ? 1.2 : 2.05}
          fill={color}
          stroke="var(--card)"
          strokeWidth=".7"
        />
      ))}
    </svg>
  );
}
export function Empty({ children }) {
  return (
    <div className="empty">
      <ChartNoAxesCombined size={29} />
      <div>{children || 'За выбранный период нет данных'}</div>
    </div>
  );
}
export function Trend({
  t,
  k,
  banks,
  span,
  mode,
  setMode,
  periods,
  setDate,
  color = colors[0],
  onInfo,
  big = false,
  open,
  choice,
  compact = false,
}) {
  const { num, points, digits } = useFormat();
  const id = useId(),
    ref = useRef(),
    [width, setWidth] = useState(600),
    [hover, setHover] = useState(null);
  useLayoutEffect(() => {
    const ob = new ResizeObserver((entries) => setWidth(Math.max(200, entries[0].contentRect.width)));
    ob.observe(ref.current);
    return () => ob.disconnect();
  }, []);
  const multi = banks.length > 1,
    ts = range(t, span),
    lines = banks.map((b, i) => ({ b, c: multi ? colors[i] : color, values: ts.map((j) => val(j, k, b)) }));
  const values = lines.flatMap((o) => o.values).filter((x) => x != null),
    min = Math.min(...values),
    max = Math.max(...values);
  const [div, unit] = unitFor(Math.max(Math.abs(min), Math.abs(max)), k);
  const h = big ? 360 : compact ? 175 : 222,
    upper = 14,
    lower = h - 32;
  const span0 = (max - min || Math.abs(max) * 0.3 || 1) / div,
    firstStep = span0 / 4.3;
  const log = Math.pow(10, Math.floor(Math.log10(firstStep)));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((a) => a * log).find((a) => a >= firstStep) || 1;
  const lo = Math.floor(min / div / step) * step,
    hi = Math.max(lo + step, Math.ceil(max / div / step) * step);
  const steps = values.length ? Math.round((hi - lo) / step) : 0;
  // A small tick step may need more precision to avoid repeating the same label.
  let axisPrecision = digits(k);
  while (axisPrecision < 6 && step * 10 ** axisPrecision < 0.999999) axisPrecision++;
  const tick = (v) => fmt(Math.abs(v) < step * 1e-9 ? 0 : v, axisPrecision);
  const left = values.length ? Math.max(32, Math.max(tick(hi).length, tick(lo).length) * 7 + 12) : 35,
    right = width - 13;
  const x = (i) => left + (right - left) * (ts.length === 1 ? 0.5 : i / (ts.length - 1)),
    y = (v) => upper + ((hi - v / div) / (hi - lo)) * (lower - upper);
  const nLabels = Math.min(ts.length, Math.max(2, Math.min(7, Math.floor((width - left) / 78) + 1)));
  const active = hover == null ? null : Math.max(0, Math.min(ts.length - 1, hover));
  const locate = (e) =>
    Math.min(
      ts.length - 1,
      Math.max(
        0,
        Math.round(
          ((e.clientX - e.currentTarget.getBoundingClientRect().left - left) / (right - left)) *
            (ts.length - 1),
        ),
      ),
    );
  return (
    <section className={'panel trend ' + (big ? 'expanded' : '')}>
      <div className="panelhead">
        <div className="chartTitle">
          {choice || <h2>Динамика {metrics[k].title}</h2>}
          {onInfo && (
            <button className="icon mini" aria-label="Как рассчитано" onClick={onInfo}>
              <Info size={15} />
            </button>
          )}
        </div>
        <div className="flex ranges">
          {!compact && (
            <div className="segments">
              {[
                ['year', '1Г'],
                ['three', '3Г'],
                ['five', '5Л'],
                ['all', 'Всё'],
              ].map(([s, label]) => (
                <button
                  key={s}
                  onClick={() => {
                    setMode(s);
                    setHover(null);
                  }}
                  disabled={!validPeriod(t, s)}
                  aria-pressed={s === mode}
                >
                  {label}
                </button>
              ))}
              <button
                className="calendarshort"
                title="Период изменения"
                aria-label="Другой период"
                onClick={periods}
                aria-pressed={!['year', 'three', 'five', 'all'].includes(mode)}
              >
                <CalendarRange size={15} />
              </button>
            </div>
          )}
          {open && (
            <button className="mini icon expand" aria-label="Развернуть график" onClick={open}>
              <Maximize2 size={16} />
            </button>
          )}
        </div>
      </div>
      <div className="chartmeta">
        {values.length ? unit : 'Нет значений'}
        <span>{periodText(t, mode)}</span>
        {['old', 'p'].includes(k) && !multi && <span>С 1 февраля начинается новый годовой период</span>}
        {multi &&
          lines.map((o) => (
            <span key={o.b}>
              <i style={{ background: o.c }} />
              {name(o.b)}
            </span>
          ))}
      </div>
      <div className="plot" ref={ref}>
        {!values.length ? (
          <Empty />
        ) : (
          <svg
            preserveAspectRatio="none"
            viewBox={'0 0 ' + width + ' ' + h}
            style={{ height: h }}
            role="img"
            aria-label={metrics[k].label + ' за период с ' + date(ts[0]) + ' по ' + date(t)}
            onPointerMove={(e) => setHover(locate(e))}
            onPointerLeave={() => setHover(null)}
            onClick={(e) => setDate && setDate(ts[locate(e)])}
          >
            <defs>
              <linearGradient id={id} x2="0" y2="1">
                <stop offset="0" stopColor={color} stopOpacity=".23" />
                <stop offset="1" stopColor={color} stopOpacity=".012" />
              </linearGradient>
            </defs>
            {Array.from({ length: steps + 1 }, (_, i) => {
              let v = lo + i * step,
                Y = y(v * div);
              return (
                <g key={i}>
                  <line
                    x1={left}
                    y1={Y}
                    x2={right}
                    y2={Y}
                    stroke="var(--rule)"
                    strokeDasharray={i ? '4 4' : 'none'}
                  />
                  <text x={left - 11} y={Y + 4} textAnchor="end">
                    {tick(v)}
                  </text>
                </g>
              );
            })}
            {Array.from({ length: nLabels }, (_, j) => {
              let i = Math.round((j * (ts.length - 1)) / (nLabels - 1 || 1));
              return (
                <text
                  key={i}
                  y={h - 5}
                  x={x(i)}
                  textAnchor={j === 0 ? 'start' : j === nLabels - 1 ? 'end' : 'middle'}
                >
                  {ts.length > 100 ? date(ts[i], 'num').slice(6) : date(ts[i], 'short')}
                </text>
              );
            })}
            {lines.map((o) => (
              <g key={o.b}>
                {paths(o.values, x, y).map(({ d, left, right }, i) => (
                  <g key={i}>
                    {!multi && <path d={d + ' V' + lower + ' H' + left + ' Z'} fill={'url(#' + id + ')'} />}
                    <path
                      d={d}
                      fill="none"
                      stroke={o.c}
                      strokeWidth={multi ? 2.25 : 2.8}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  </g>
                ))}
                {markerIndices(o.values, points).map((i) => {
                  const end =
                    i === o.values.findIndex((v) => v != null) ||
                    i === o.values.findLastIndex((v) => v != null);
                  const r = end
                    ? multi
                      ? 3.8
                      : 4.4
                    : Math.max(
                        1.7,
                        Math.min(3.6, (((right - left) * points) / Math.max(1, ts.length - 1)) * 0.33),
                      );
                  return (
                    <circle
                      className="valuepoint"
                      key={'mark' + i}
                      cx={x(i)}
                      cy={y(o.values[i])}
                      r={r}
                      fill={o.c}
                      stroke="var(--card)"
                      strokeWidth={end ? 1.6 : Math.min(1.4, r / 2.5)}
                    />
                  );
                })}
              </g>
            ))}
            {active != null && (
              <>
                <line
                  x1={x(active)}
                  x2={x(active)}
                  y1={upper}
                  y2={lower}
                  stroke="var(--sub)"
                  strokeDasharray="4 3"
                />
                {lines.map(
                  (o) =>
                    o.values[active] != null && (
                      <circle
                        key={o.b}
                        cx={x(active)}
                        cy={y(o.values[active])}
                        r={5}
                        fill={o.c}
                        stroke="var(--card)"
                        strokeWidth="2"
                      />
                    ),
                )}
              </>
            )}
          </svg>
        )}
        {active != null && values.length > 0 && (
          <div
            className="tip"
            style={{
              left: Math.max(0, Math.min(width - 220, x(active) + (x(active) > width / 2 ? -230 : 12))),
            }}
          >
            <strong>{date(ts[active])}</strong>
            {lines.map((o) => (
              <div key={o.b}>
                <i style={{ background: o.c }} />
                <span>{multi ? name(o.b) : metrics[k].label}</span>{' '}
                <b>{o.values[active] != null ? num(o.values[active] / div, k) + ' ' + unit : '—'}</b>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
export function Distribution({ t, k, setK, pick }) {
  const { pct } = useFormat();
  const [hover, setHover] = useState(null);
  const m = metrics[k],
    all = ranked(t, k).filter((b) => val(t, k, b) > 0),
    top = all.slice(0, 5),
    shares = top.map((b) => ({ b, x: share(t, k, b), label: name(b) }));
  const total = shares.reduce((s, a) => s + a.x, 0);
  if (all.length > 5) shares.push({ label: 'Остальные', x: Math.max(0, 100 - total), b: -1 });
  let shift = 0;
  const hit = shares[hover],
    coverage = stat(t, k);
  return (
    <section className="panel distribution">
      <div className="panelhead">
        <h2>Доли рынка</h2>
        <label className="native">
          {m.label}
          <ChevronDown size={15} />
          <select aria-label="Показатель долей" value={k} onChange={(e) => setK(e.target.value)}>
            {['a', 'j', 'd', 'f', 'g', 'l', 'v', 'early']
              .filter((z) => z !== 'early' || datesEarly(t))
              .map((z) => (
                <option key={z} value={z}>
                  {metrics[z].label}
                </option>
              ))}
          </select>
        </label>
      </div>
      {!shares.length ? (
        <Empty />
      ) : (
        <>
          <div className="donutrow">
            <div className="donut" onMouseLeave={() => setHover(null)}>
              <svg
                viewBox="0 0 200 200"
                role="img"
                aria-label={'Доля крупнейших банков ' + pct(total) + '%'}
              >
                {shares.map(({ b, x }, i) => {
                  const off = shift;
                  shift += x;
                  return (
                    <circle
                      key={b}
                      cx="100"
                      cy="100"
                      r="83"
                      pathLength="100"
                      stroke={palette[i]}
                      strokeWidth={hover === i ? 29 : 24}
                      strokeDasharray={Math.max(0, x - 0.48) + ' 100'}
                      strokeDashoffset={-off}
                      fill="none"
                      opacity={hit && hover !== i ? 0.55 : 1}
                      transform="rotate(-90 100 100)"
                      onPointerEnter={() => setHover(i)}
                      onClick={() => b >= 0 && pick(b)}
                      style={{ cursor: b >= 0 ? 'pointer' : 'default' }}
                    />
                  );
                })}
              </svg>
              <div className="donutlabel">
                <strong>{pct(hit ? hit.x : total)}%</strong>
                <span>{hit ? hit.label : 'Топ-' + top.length + ' банков'}</span>
              </div>
            </div>
            <div className="donutlist">
              {shares.map(({ b, x, label }, i) => (
                <button
                  key={b}
                  aria-label={label + ' ' + pct(x) + '%'}
                  onPointerEnter={() => setHover(i)}
                  onPointerLeave={() => setHover(null)}
                  onClick={() => b >= 0 && pick(b)}
                  disabled={b < 0}
                >
                  <i style={{ background: palette[i] }} />
                  <span title={label}>{label}</span>
                  <b>{pct(x)}%</b>
                </button>
              ))}
            </div>
          </div>
          {coverage.n < coverage.total && (
            <div className="hint">
              Охват по показателю · {coverage.n} из {coverage.total} банков
            </div>
          )}
        </>
      )}
    </section>
  );
}
function datesEarly(t) {
  return dates[t] < '2009-09-01';
}
