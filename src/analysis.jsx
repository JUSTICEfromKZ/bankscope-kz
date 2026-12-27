import React from 'react';
import { ChevronRight } from 'lucide-react';
import {
  metrics,
  available,
  base,
  comparable,
  periodText,
  date,
  val,
  delta,
  name,
  colors,
  ranked,
} from './data';
import { useFormat } from './controls';

export function Growth({ t, mode, k, pick }) {
  const { cash } = useFormat();
  if (metrics[k].ratio || !comparable(t, k, mode)) return null;
  const prev = base(t, k, mode),
    x = val(t, k),
    y = val(prev, k);
  if (x == null || y == null) return null;
  const pairs = ranked(t, k).filter((b) => val(prev, k, b) != null && val(t, k, b) != null);
  const differences = pairs
    .map((b) => [b, val(t, k, b) - val(prev, k, b)])
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const part = differences.slice(0, 5);
  if (differences.length > 5) part.push([-1, differences.slice(5).reduce((a, b) => a + b[1], 0)]);
  const residue = x - y - differences.reduce((a, b) => a + b[1], 0);
  if (Math.abs(residue) > 0.01) part.push([-2, residue]);
  const max = Math.max(1, ...part.map((p) => Math.abs(p[1])));
  return (
    <section className="panel growth">
      <div className="panelhead">
        <h2>Вклад в изменение показателя</h2>
        <strong>
          {x > y ? '+' : ''}
          {cash(x - y, k)}
        </strong>
      </div>
      <p className="hint">
        {metrics[k].label} · {date(prev, 'num')} — {date(t, 'num')}
      </p>
      <div className="bars">
        {part.map(([b, v]) => (
          <button key={b} disabled={b < 0} onClick={() => pick(b)}>
            <span>{b === -1 ? 'Другие банки' : b === -2 ? 'Изменение охвата' : name(b)}</span>
            <div>
              <i
                style={{
                  [v < 0 ? 'right' : 'left']: '50%',
                  width: Math.abs((v / max) * 50) + '%',
                  background: v < 0 ? '#f3a852' : 'var(--accent)',
                }}
              />
            </div>
            <b>
              {v > 0 ? '+' : ''}
              {cash(v, k)}
            </b>
          </button>
        ))}
      </div>
      {Math.abs(residue) > 0.01 && (
        <p className="note">
          Изменение охвата включает банки, у которых значение есть лишь на одной из дат.
        </p>
      )}
    </section>
  );
}
function DeltaBar({ v, all, risk }) {
  const { withSign } = useFormat();
  const lo = Math.min(0, ...all),
    hi = Math.max(0, ...all),
    span = hi - lo || 1;
  const zero = (-lo / span) * 100;
  const left = v < 0 ? ((v - lo) / span) * 100 : zero;
  const color = !risk ? 'var(--accent)' : v > 0 ? 'var(--red)' : v < 0 ? 'var(--green)' : 'var(--sub)';
  return (
    <div className="barcell">
      <small>{risk ? 'NPL 90+' : 'Портфель'}</small>
      <div className="rail" aria-hidden="true">
        <span style={{ left: zero + '%' }} />
        {v != null && (
          <i style={{ left: left + '%', width: (Math.abs(v) / span) * 100 + '%', background: color }} />
        )}
      </div>
      <b style={{ color: v == null ? 'var(--sub)' : risk ? color : 'var(--ink)' }}>
        {v == null ? '—' : withSign(v) + (risk ? ' п. п.' : '%')}
      </b>
    </div>
  );
}
export function RiskComparison({ t, mode, banks, pick }) {
  const points = banks.map((b, i) => ({ b, i, x: delta(t, 'j', b, mode), y: delta(t, 'n', b, mode) }));
  const xs = points.map((p) => p.x).filter((v) => v != null),
    ys = points.map((p) => p.y).filter((v) => v != null);
  return (
    <section className="panel riskcompare">
      <h2>Рост портфеля и изменение NPL 90+</h2>
      <p className="hint">
        {periodText(t, mode)} · Снижение доли просрочки отмечено зелёным, рост — красным.
      </p>
      <div className="riskgrid labels">
        <span>Банк</span>
        <span>Изменение портфеля, %</span>
        <span>Изменение доли NPL 90+, п. п.</span>
        <span />
      </div>
      {points.map((p) => (
        <button className="riskgrid" key={p.b} onClick={() => pick(p.b)}>
          <span className="riskbank">
            <i style={{ background: colors[p.i] }} />
            {name(p.b)}
          </span>
          <DeltaBar all={xs} v={p.x} />
          <DeltaBar all={ys} v={p.y} risk />
          <ChevronRight size={16} />
        </button>
      ))}
      {(xs.length < banks.length || ys.length < banks.length) && (
        <p className="hint">
          Прочерк означает, что для сравнения не хватает данных или нет положительной базы роста.
        </p>
      )}
    </section>
  );
}
export function RiskBuckets({ t, b }) {
  const { cash, pct } = useFormat();
  const good = available(t, b).filter(
    (r) => [17, 19, 21].every((j) => r[j] != null) && r[17] >= r[19] && r[19] >= r[21] && r[21] >= 0,
  );
  const sum = (i) => good.reduce((a, r) => a + r[i], 0);
  const parts = [sum(17) - sum(19), sum(19) - sum(21), sum(21)];
  if (!sum(17)) return null;
  return (
    <section className="panel buckets">
      <h2>Кредиты с просрочкой свыше 7 дней</h2>
      <p className="hint">
        Отдельные интервалы без пересечений · Охват {good.length} из {available(t, b).length} банков
      </p>
      <div className="bucketbar">
        {parts.map((v, i) => (
          <i key={i} style={{ background: colors[[0, 2, 4][i]], width: (100 * v) / sum(17) + '%' }} />
        ))}
      </div>
      <div className="bucketvalues">
        {parts.map((v, i) => (
          <div key={i}>
            <small>
              <i style={{ background: colors[[0, 2, 4][i]] }} />
              {['8–30 дней', '31–90 дней', 'Свыше 90 дней'][i]}
            </small>
            <strong>{cash(v, 'v')}</strong>
            <span>{pct((v * 100) / sum(17))}%</span>
          </div>
        ))}
      </div>
    </section>
  );
}
