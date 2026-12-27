import React, { createContext, useContext, useState } from 'react';
import { CalendarRange, Check, ChevronDown, RotateCcw, ArrowRight } from 'lucide-react';
import {
  metrics,
  dates,
  val,
  last,
  base,
  validPeriod,
  isCustom,
  presets,
  periodLabel,
  periodText,
  asMoney,
  fmt,
  rounded,
  sign,
  markerIndices,
} from './data';

export const standard = { amount: 2, percent: 2, points: 1 };
export const SettingsContext = createContext(standard);
export function readPreferences(text) {
  let prefs = { ...standard };
  try {
    const p = JSON.parse(text);
    for (const key of ['amount', 'percent'])
      if (Number.isInteger(p?.[key]) && p[key] >= 0 && p[key] <= 4) prefs[key] = p[key];
    if ([0, 1, 2, 4, 6].includes(p?.points)) prefs.points = p.points;
  } catch {}
  return prefs;
}
export function useFormat() {
  const prefs = useContext(SettingsContext);
  const digits = (k) => (metrics[k].ratio ? prefs.percent : prefs.amount);
  return {
    ...prefs,
    digits,
    num: (x, k) => rounded(x, digits(k)),
    cash: (x, k) => asMoney(x, k, digits(k)),
    pct: (x) => rounded(x, prefs.percent),
    withSign: (x) => sign(x, prefs.percent),
  };
}
const steps = [
  [0, 'Начало и конец'],
  [1, 'Каждая точка'],
  [2, 'Каждая вторая'],
  [4, 'Каждая четвёртая'],
  [6, 'Каждая шестая'],
];
function Preview({ every }) {
  const dots = [17, 13, 15, 10, 12, 6, 10, 7, 11, 6, 8, 4, 6];
  const x = (i) => 4 + 8 * i;
  return (
    <svg viewBox="0 0 104 22" width="110" height="24" aria-hidden="true">
      <polyline
        points={dots.map((v, i) => x(i) + ',' + v).join(' ')}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      {markerIndices(dots, every).map((i) => (
        <circle
          key={i}
          cx={x(i)}
          cy={dots[i]}
          r="2.45"
          fill="currentColor"
          stroke="var(--card)"
          strokeWidth=".9"
        />
      ))}
    </svg>
  );
}
export function Preferences({ current, apply }) {
  const [draft, set] = useState(current);
  return (
    <div className="preferences">
      <h3>Знаков после запятой</h3>
      {['amount', 'percent'].map((key) => {
        const label = key === 'amount' ? 'Суммы' : 'Проценты и п. п.';
        return (
          <div className="precisionrow" key={key}>
            <div>
              <b>{label}</b>
              <small>
                {key === 'amount'
                  ? asMoney(val(last, 'a'), 'a', draft.amount)
                  : fmt(val(last, 'n'), draft.percent) + '%'}
              </small>
            </div>
            <div role="group" aria-label={label} className="digitgroup">
              {[0, 1, 2, 3, 4].map((n) => (
                <button
                  key={n}
                  aria-label={label + ' · ' + n}
                  aria-pressed={draft[key] === n}
                  onClick={() => set({ ...draft, [key]: n })}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        );
      })}
      <h3>Точки на графиках</h3>
      <p className="hint">Первую и последнюю точки показываем всегда.</p>
      <div className="pointoptions">
        {steps.map(([v, label]) => (
          <button key={v} aria-pressed={draft.points === v} onClick={() => set({ ...draft, points: v })}>
            <span className="bullet" />
            <span>{label}</span>
            <Preview every={v} />
          </button>
        ))}
      </div>
      <div className="controlfoot">
        <button className="link" onClick={() => set(standard)}>
          <RotateCcw size={15} />
          По умолчанию
        </button>
        <button className="btn primary" onClick={() => apply(draft)}>
          <Check size={17} />
          Применить
        </button>
      </div>
    </div>
  );
}

const monthNames = 'Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(
  ' ',
);
const years = Array.from(new Set(dates.map((d) => +d.slice(0, 4))));
function Endpoint({ value, label, change }) {
  const yr = +dates[value].slice(0, 4),
    mo = +dates[value].slice(5, 7);
  function update(y, m) {
    const idx = (y - years[0]) * 12 + m - +dates[0].slice(5, 7);
    change(Math.min(last, Math.max(0, idx)));
  }
  return (
    <div className="endpoint">
      <strong>{label}</strong>
      <div>
        <label className="native">
          {monthNames[mo - 1]}
          <ChevronDown size={16} />
          <select aria-label={label + ' · месяц'} value={mo} onChange={(e) => update(yr, +e.target.value)}>
            {monthNames.map((n, i) => (
              <option
                key={i}
                value={i + 1}
                disabled={!dates.includes(yr + '-' + String(i + 1).padStart(2, '0') + '-01')}
              >
                {n}
              </option>
            ))}
          </select>
        </label>
        <label className="native">
          {yr}
          <ChevronDown size={16} />
          <select aria-label={label + ' · год'} value={yr} onChange={(e) => update(+e.target.value, mo)}>
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}
export function PeriodButton({ t, mode, open }) {
  return (
    <button
      className="btn periodbutton"
      aria-label={'Период изменения · ' + periodLabel(t, mode)}
      title={periodText(t, mode)}
      onClick={() => open('period')}
    >
      <CalendarRange size={16} />
      {periodLabel(t, mode)}
      <ChevronDown size={15} />
    </button>
  );
}
export function PeriodPicker({ t, mode, apply }) {
  const [end, setEnd] = useState(t),
    [start, setStart] = useState(base(t, null, mode)),
    [chosen, choose] = useState(isCustom(mode) ? 'custom' : mode);
  const valid = start < end;
  return (
    <div className="periodpicker">
      <h3>Быстрый выбор</h3>
      <div className="presetlist">
        {presets.map(([key, label]) => (
          <button
            className="btn"
            key={key}
            disabled={!validPeriod(end, key)}
            aria-pressed={key === chosen}
            onClick={() => {
              choose(key);
              setStart(base(end, null, key));
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <h3>Свой диапазон</h3>
      <p className="hint">Сравниваем показатели на первое число двух выбранных месяцев.</p>
      <div className="endpoints">
        <Endpoint
          label="Начало"
          value={start}
          change={(i) => {
            setStart(i);
            choose('custom');
          }}
        />
        <ArrowRight size={16} />
        <Endpoint
          label="Конец"
          value={end}
          change={(i) => {
            setEnd(i);
            choose('custom');
          }}
        />
      </div>
      <div className="controlfoot">
        <span className={valid ? 'datespreview' : 'bad'} aria-live="polite">
          {valid ? periodText(end, start) : 'Конец должен быть позже начала'}
        </span>
        <button
          disabled={!valid}
          className="btn primary"
          onClick={() => apply(end, chosen === 'custom' ? start : chosen)}
        >
          Применить
        </button>
      </div>
    </div>
  );
}
