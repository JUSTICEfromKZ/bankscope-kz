import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import {
  LayoutDashboard,
  Landmark,
  Columns3,
  FileChartColumn,
  Database,
  Moon,
  Sun,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Download,
  Plus,
  Check,
  Info,
  ArrowRight,
  ArrowUpRight,
  X,
  SlidersHorizontal,
  Settings2,
  Table2,
  FileSpreadsheet,
  Printer,
  Link2,
} from 'lucide-react';
import {
  metrics,
  ids,
  version,
  appVersion,
  sections,
  dates,
  rows,
  name,
  keysAt,
  available,
  bankID,
  stat,
  date,
  countBanks,
  share,
  base,
  delta,
  ranked,
  last,
  val,
  colors,
  resolvePeriod,
  presets,
  periodText,
  author,
  disclaimer,
  range,
  matches,
  source,
} from './data';
import {
  Logo,
  Modal,
  DatePicker,
  BankPicker,
  Tiles,
  Mark,
  Ranking,
  TableScroll,
  Detail,
  Original,
  About,
  Diff,
} from './ui';
import { Trend, Distribution, Empty } from './charts';
import { Growth, RiskComparison, RiskBuckets } from './analysis';
import {
  SettingsContext,
  Preferences,
  PeriodPicker,
  PeriodButton,
  readPreferences,
  useFormat,
} from './controls';
import { exportReport } from './exports';
const nav = [
  [LayoutDashboard, 'Рынок'],
  [Landmark, 'Банки'],
  [Columns3, 'Сравнение'],
  [FileChartColumn, 'Мой отчёт'],
];
const defaults = {
  page: 0,
  t: last,
  s: 0,
  k: 'a',
  b: ranked(last, 'a')[0],
  bs: ranked(last, 'a').slice(0, 3),
  mode: 'year',
  dist: 'a',
  report: ['a', 'j', 'd', 'p', 'n'],
  scope: 'all',
  view: 'table',
};
function load(key) {
  try {
    return localStorage.getItem('bs_' + key);
  } catch {
    return '';
  }
}
function save(key, data) {
  try {
    localStorage.setItem('bs_' + key, data);
  } catch {}
}
function initial() {
  let o = { ...defaults };
  try {
    const hash = new URLSearchParams(location.hash.slice(1));
    const draft = JSON.parse(load('draft') || '{}');
    if (hash.has('v') && hash.get('v') !== version) return { ...o, wrong: true };
    const read = (k) => (hash.has(k) ? hash.get(k) : draft[k]);
    for (const key of ['page', 's', 'b', 't']) {
      const v = Number(read(key));
      if (Number.isInteger(v) && v >= 0 && v <= { page: 3, s: 3, b: ids.length - 1, t: last }[key])
        o[key] = v;
    }
    for (const key of ['mode', 'scope', 'view', 'k', 'dist']) {
      const v = read(key);
      if (
        {
          mode: presets.map((a) => a[0]),
          scope: ['all', 'group', 'market'],
          view: ['table', 'time'],
          k: Object.keys(metrics),
          dist: ['a', 'j', 'd', 'f', 'g', 'l', 'v', 'early'],
        }[key].includes(v)
      )
        o[key] = v;
    }
    if (/^\d+$/.test(read('mode'))) o.mode = Number(read('mode'));
    o.mode = resolvePeriod(o.t, o.mode);
    for (let k of ['bs', 'report']) {
      let a = [
        ...new Set(
          String(read(k))
            .split(',')
            .map((x) => (k === 'bs' ? Number(x) : x))
            .filter((x) => (k === 'bs' ? Number.isInteger(x) && ids[x] : Object.hasOwn(metrics, x))),
        ),
      ];
      if (a.length >= (k === 'bs' ? 2 : 1)) o[k] = a.slice(0, k === 'bs' ? 5 : 10);
    }
  } catch {}
  return o;
}
function Select({ value, change, options, label }) {
  return (
    <label className="native">
      {options.find((x) => x[0] === value)?.[1]}
      <ChevronDown size={15} />
      <select value={value} aria-label={label} onChange={(e) => change(e.target.value)}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}
function Summary({ t, k, mode, pick }) {
  const { cash, withSign } = useFormat();
  const then = base(t, k, mode),
    m = metrics[k],
    now = val(t, k),
    past = val(then, k),
    d = delta(t, k, -1, mode);
  if (now == null || past == null || d == null) return null;
  const matched = ranked(t, k)
    .filter((b) => val(then, k, b) != null && val(t, k, b) != null)
    .map((b) => [b, val(t, k, b) - val(then, k, b)])
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const lead = matched[0],
    risk = delta(t, 'n', -1, mode);
  return (
    <section className="panel summary">
      <h2>Что изменилось</h2>
      <p className="hint">
        {date(then, 'num')} — {date(t, 'num')}
      </p>
      <div className="summaries">
        <div>
          <small>{m.label} по рынку</small>
          <strong>
            <Diff k={k} x={d} />
          </strong>
          <span>
            С {cash(past, k)} до {cash(now, k)}
          </span>
        </div>
        {lead && (
          <button onClick={() => pick(lead[0])}>
            <small>Наибольший сдвиг среди сопоставимых банков</small>
            <strong>
              {name(lead[0])} <ArrowUpRight size={16} />
            </strong>
            <span>
              {m.ratio ? withSign(lead[1]) + ' п. п.' : (lead[1] > 0 ? '+' : '') + cash(lead[1], k)}
            </span>
          </button>
        )}
        {risk != null && (
          <div>
            <small>Изменение NPL 90+</small>
            <strong>
              <Diff k="n" x={risk} />
            </strong>
            <span>
              Охват на дату · {stat(t, 'n').n} из {available(t).length} банков
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
function Position({ t, k, b, mode, compare }) {
  const { cash, withSign, pct } = useFormat();
  const key = metrics[k].ratio || ['p', 'old', 'm', 'e'].includes(k) ? 'a' : k,
    before = base(t, key, mode);
  const part = share(t, key, b),
    p0 = share(before, key, b),
    a = val(t, key, b);
  const r = ranked(t, key),
    full = [before, t].every((i) => stat(i, key).n === available(i).length);
  const impact = part != null && p0 != null && full ? ((val(t, key) - val(before, key)) * p0) / 100 : null;
  return (
    <section className="panel position">
      <h2>Позиция на рынке</h2>
      <p className="hint">
        {metrics[key].label} · {date(t, 'num')}
      </p>
      {a == null ? (
        <Empty />
      ) : (
        <>
          <div className="duo">
            <div>
              <small>Место по объёму</small>
              <b>
                {1 + r.filter((j) => val(t, key, j) > a).length} <em>из {stat(t, key).n}</em>
              </b>
            </div>
            <div>
              <small>Доля рынка</small>
              <b>{part == null ? '—' : pct(part) + '%'}</b>
            </div>
          </div>
          <div className="rowtext">
            <span>Изменение доли</span>
            <b>{part != null && p0 != null ? withSign(part - p0) + ' п. п.' : '—'}</b>
          </div>
          <div className="rowtext">
            <span>Эффект роста рынка</span>
            <b>{cash(impact, key)}</b>
          </div>
          <div className="rowtext">
            <span>Эффект изменения доли</span>
            <b>{impact != null ? cash(a - val(before, key, b) - impact, key) : '—'}</b>
          </div>
        </>
      )}
      <button className="link" onClick={compare}>
        Сравнить с другими банками <ArrowRight size={16} />
      </button>
    </section>
  );
}
function CompareTable({ t, banks, keys, k, select, pick, info }) {
  const { cash } = useFormat();
  return (
    <section className="panel comparetable">
      <div className="panelhead">
        <h2>Ключевые показатели</h2>
      </div>
      <TableScroll label="Ключевые показатели">
        <table>
          <thead>
            <tr>
              <th>Показатель</th>
              {banks.map((b) => (
                <th key={b}>
                  <button onClick={() => pick(b)}>{name(b)}</button>
                </th>
              ))}
              <th>Рынок</th>
            </tr>
          </thead>
          <tbody>
            {keys.map((key) => (
              <tr key={key} className={key === k ? 'selected' : ''}>
                <td>
                  <button className="link" onClick={() => select(key)}>
                    {metrics[key].label}
                  </button>
                </td>
                {[...banks, -1].map((b) => (
                  <td key={b}>
                    <button onClick={() => info(key, b)}>{cash(val(t, key, b), key)}</button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
    </section>
  );
}
function Report({ st, update, open, result, grid, shareLink, local }) {
  const [metric, setMetric] = useState('a');
  const { t, report, view, scope, bs, mode } = st;
  const span = t - base(t, null, mode);
  const { num } = useFormat();
  const selected = report.includes(metric) ? metric : report[0];
  const presets = [
    ['Итоги месяца', ['a', 'j', 'd', 'm', 'n'], 'market'],
    ['Банк и конкуренты', ['a', 'j', 'd', 'p', 'roe', 'n'], 'group'],
    ['Рост и просрочка', ['j', 'n', 'v', 'prov', 'x'], 'group'],
    ['Для акционера', ['e', 'p', 'roa', 'roe', 'k'], 'group'],
  ];
  return (
    <>
      <div className="templates">
        <span>Шаблоны</span>
        {presets.map(([label, cols, group]) => (
          <button
            key={label}
            className="btn"
            onClick={() => {
              setMetric(cols[0]);
              update({ report: cols, scope: group, view: 'time' });
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <section className="panel builder">
        <div className="panelhead">
          <h2>Параметры отчёта</h2>
          <button
            className="link"
            onClick={() => update({ report: defaults.report, scope: 'all', view: 'table' })}
          >
            Сбросить
          </button>
        </div>
        <div className="options">
          <Select
            label="Выбор банков"
            value={scope}
            change={(scope) => update({ scope })}
            options={[
              ['all', 'Все банки'],
              ['group', 'Выбранные банки'],
              ['market', 'Рынок в целом'],
            ]}
          />
          {scope === 'group' && (
            <button className="btn" onClick={() => open('banks')}>
              {countBanks(bs.length)} <Plus size={15} />
            </button>
          )}
          <Select
            label="Строки отчёта"
            value={view}
            change={(view) => update({ view })}
            options={[
              ['table', 'На выбранную дату'],
              ['time', 'По месяцам'],
            ]}
          />
          {view === 'time' && <PeriodButton t={t} mode={mode} open={open} />}
          <button className="btn" onClick={shareLink}>
            <Link2 size={16} />
            {local ? 'Локальная ссылка' : 'Скопировать ссылку'}
          </button>
        </div>
        <h3>Показатели · {report.length} из 10</h3>
        <div className="pills">
          {Object.entries(metrics).map(([v, m]) => {
            const on = report.includes(v);
            return (
              <button
                key={v}
                disabled={on ? report.length === 1 : report.length >= 10}
                aria-pressed={on}
                onClick={() => update({ report: on ? report.filter((x) => x !== v) : [...report, v] })}
              >
                {on ? <Check size={14} /> : <Plus size={14} />}
                {m.label}
              </button>
            );
          })}
        </div>
      </section>
      {view === 'time' && (
        <Trend
          t={t}
          k={selected}
          banks={scope === 'group' ? bs : [-1]}
          span={span}
          mode={mode}
          setMode={(mode) => update({ mode })}
          periods={() => open('period')}
          choice={
            <Select
              value={selected}
              label="График отчёта"
              change={setMetric}
              options={report.map((v) => [v, metrics[v].label + (scope === 'group' ? '' : ' · рынок')])}
            />
          }
        />
      )}
      <section className="panel report">
        <div className="panelhead">
          <h2>
            Предпросмотр <small>{result.length}</small>
          </h2>
          <span className="hint">Суммы в млн ₸</span>
        </div>
        <TableScroll label="Предпросмотр отчёта">
          <table>
            <thead>
              <tr>
                {grid[0].map((col, i) => (
                  <th key={i}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grid.slice(1, 101).map((r, i) => (
                <tr key={i}>
                  {r.map((x, j) => (
                    <td key={j}>{j < 2 ? x : num(x, report[j - 2])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
        {result.length > 100 && (
          <p className="note">Показано 100 строк. В Excel и CSV войдут все строки.</p>
        )}
      </section>
    </>
  );
}
function App() {
  const [st, setState] = useState(initial),
    [modal, open] = useState(null),
    [detail, setDetail] = useState({}),
    [dark, setDark] = useState(load('theme') === 'dark');
  const [order, setOrder] = useState(['a', -1]),
    [q, setQ] = useState(''),
    [notice, setNotice] = useState('');
  const [preferences, adjust] = useState(() => readPreferences(load('display')));
  const { page, t, s, b, bs, mode, dist, view, scope, report } = st;
  const span = t - base(t, null, mode);
  const keys = keysAt(s, t),
    k = keys.includes(st.k) ? st.k : keys[0],
    focus = page === 1 ? b : -1,
    trendBanks = page === 2 ? bs : [focus],
    compare = page === 2;
  const sort = keys.includes(order[0]) ? order : [keys[0], -1];
  function update(patch) {
    setState((v) => {
      const next = { ...v, ...patch };
      next.mode = resolvePeriod(next.t, next.mode);
      return next;
    });
    open(null);
  }
  function go(page, add = {}) {
    setQ('');
    update({ page, ...add });
    window.scrollTo(0, 0);
  }
  function pick(b, dt = t) {
    go(1, { b, t: dt });
  }
  function info(key, bk = focus, valueLabel) {
    setDetail({ k: key, b: bk, valueLabel });
    open('info');
  }
  function changeMetric(key) {
    const p = { k: key };
    if (['a', 'd', 'j', 'g', 'l', 'f', 'v', 'early'].includes(key)) p.dist = key;
    setOrder([key, -1]);
    update(p);
  }
  function setDate(i) {
    update({ t: i });
    setQ('');
  }
  const close = () => open(null);
  const notify = (msg) => {
    setNotice(msg);
    clearTimeout(window.clearMsg);
    window.clearMsg = setTimeout(() => setNotice(''), 3900);
  };
  const eligible = page === 3 ? report : keys;
  const result =
    page === 3
      ? (view === 'time' ? range(t, span) : [t]).flatMap((i) =>
          (scope === 'market' ? [-1] : scope === 'group' ? bs : ranked(i, report[0])).map((j) => [i, j]),
        )
      : page === 2
        ? [...bs, -1].map((j) => [t, j])
        : page === 0
          ? ranked(t, sort[0])
              .filter((j) => matches(j, q))
              .map((j) => [t, j])
          : range(t, span).map((i) => [i, b]);
  const grid = [
    ['Дата', 'Банк', ...eligible.map((v) => metrics[v].label + (metrics[v].ratio ? ', %' : ', млн ₸'))],
    ...result.map(([i, j]) => [
      date(i, 'num'),
      name(j),
      ...eligible.map((v) => {
        const a = val(i, v, j);
        return a == null ? null : metrics[v].ratio ? a : a / 1000;
      }),
    ]),
  ];
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    save('theme', dark ? 'dark' : 'light');
  }, [dark]);
  useEffect(() => {
    save('draft', JSON.stringify({ bs, scope, view, report }));
    if (!st.wrong) {
      try {
        history.replaceState({}, '', location.pathname + '#' + new URLSearchParams({ ...st, v: version }));
      } catch {}
    }
  }, [st]);
  useEffect(() => {
    function change() {
      setState(initial());
      setQ('');
      close();
    }
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);
  const shareLink = async () => {
    if (location.protocol === 'file:') {
      open('copy');
      return;
    }
    try {
      await navigator.clipboard.writeText(location.href);
      notify(
        location.protocol === 'file:'
          ? 'Локальная ссылка скопирована. Она работает только на этом устройстве.'
          : 'Ссылка скопирована. Для доступа нужен тот же адрес сайта.',
      );
      close();
    } catch {
      open('copy');
    }
  };
  const has = focus < 0 || available(t, b).length > 0;
  const trendProps = {
    k,
    t,
    span,
    mode,
    setMode: (mode) => setState((a) => ({ ...a, mode })),
    periods: () => open('period'),
    setDate,
    color: colors[keys.indexOf(k)],
    banks: trendBanks,
    onInfo: () => info(k),
  };
  const versionedShare =
    location.protocol === 'file:' || ['localhost', '127.0.0.1'].includes(location.hostname);
  const distKey = dist === 'j' && t < 48 ? 'early' : dist === 'early' && t >= 48 ? 'j' : dist;
  const sources = stat(t, k, focus);
  return (
    <SettingsContext.Provider value={preferences}>
      <header>
        <div className="wrap headerwrap">
          <button onClick={() => go(0)} aria-label="BankScope KZ · На главную">
            <Logo />
          </button>
          <nav>
            {nav.map(([Icon, label], i) => (
              <button key={label} onClick={() => go(i)} aria-current={page === i ? 'page' : undefined}>
                <Icon />
                {label}
              </button>
            ))}
          </nav>
          <div className="tools">
            <button onClick={() => open('about')} className="tooldata" aria-label="О данных">
              <Database size={17} />
              <span>О данных</span>
            </button>
            <button
              className="tooldata settingslink"
              aria-label="Настройки"
              title="Настройки"
              onClick={() => open('settings')}
            >
              <Settings2 size={19} />
              <span>Настройки</span>
            </button>
            <span className="vr" />
            <button
              onClick={() => setDark(!dark)}
              aria-label={dark ? 'Светлая тема' : 'Тёмная тема'}
              className="icon"
            >
              {dark ? <Sun /> : <Moon />}
            </button>
          </div>
        </div>
      </header>
      <main
        className={'wrap page' + page}
        data-precision={Math.max(preferences.amount, preferences.percent)}
      >
        {st.wrong && (
          <div className="warn">
            В ссылке другая версия данных. Для точного воспроизведения нужен соответствующий архив. Сейчас
            открыта локальная версия.
          </div>
        )}
        <div className="pagetop">
          <div className="lead">
            {page === 1 ? (
              <button className="banktitle" onClick={() => open('bank')}>
                <Mark b={b} />
                <h1>{name(b)}</h1>
                <ChevronDown />
              </button>
            ) : (
              <h1>{['Обзор рынка', '', 'Сравнение банков', 'Мой отчёт'][page]}</h1>
            )}
            {page === 0 ? (
              <div className="subtitle">
                <span>Банки второго уровня Казахстана</span>
                <i />
                {countBanks(available(t).length)}
              </div>
            ) : (
              <div className="subtitle">
                {page === 1
                  ? rows[t].find((r) => bankID(r) === b)?.[1] || ids[b]
                  : compare
                    ? 'Показатели и динамика выбранных банков'
                    : 'Состав и порядок показателей сохраняются на устройстве'}
              </div>
            )}
          </div>
          <div className="printdate">
            <b>{date(t)}</b>
            <small>{page === 0 ? sections[s][0] : nav[page][1]}</small>
          </div>
          <div className="actions">
            <button className="btn" onClick={() => open('date')}>
              <CalendarDays />
              {date(t)}
              <ChevronDown size={15} />
            </button>
            <button className="btn primary" onClick={() => open('export')}>
              <Download />
              Экспорт
              <ChevronDown size={15} />
            </button>
          </div>
        </div>
        {compare && (
          <div className="chips">
            {bs.map((j, i) => (
              <span key={j}>
                <button
                  className="chipname"
                  aria-label={'Изменить выбор · ' + name(j)}
                  onClick={() => open('banks')}
                >
                  <i style={{ background: colors[i] }} />
                  {name(j)}
                </button>
                {bs.length > 2 && (
                  <button
                    aria-label={'Убрать ' + name(j)}
                    onClick={() => update({ bs: bs.filter((x) => x !== j) })}
                  >
                    <X size={15} />
                  </button>
                )}
              </span>
            ))}
            <button className="btn" onClick={() => open('banks')}>
              <SlidersHorizontal size={15} />
              Выбрать банки
            </button>
          </div>
        )}
        {page !== 3 && (
          <div className="subnav">
            <div className="tabs">
              {sections.map(([title], i) => (
                <button
                  key={title}
                  aria-label={title}
                  aria-pressed={s === i}
                  onClick={() => {
                    update({ s: i, k: keysAt(i, t)[0] });
                    setOrder([keysAt(i, t)[0], -1]);
                  }}
                >
                  <span>{title}</span>
                  <span className="shorttab">{['Обзор', 'Баланс', 'Прибыль', 'Кредиты'][i]}</span>
                </button>
              ))}
            </div>
            <div className="period">
              <span>Изменение</span>
              <PeriodButton {...{ t, mode, open }} />
            </div>
          </div>
        )}
        {!has && (
          <div className="panel missing">
            <p>У банка нет показателей на выбранную дату.</p>
            <button
              className="btn"
              onClick={() => setDate(rows.findLastIndex((rs) => rs.some((r) => r[31] === ids[b] && r[27])))}
            >
              Открыть последнюю доступную дату
            </button>
          </div>
        )}
        {page < 2 && has && (
          <>
            <Tiles keys={keys} t={t} k={k} b={focus} mode={mode} select={changeMetric} info={info} />
            <div className="chartgrid">
              <Trend {...trendProps} open={() => open('chart')} />
              {page === 0 ? (
                <Distribution t={t} k={distKey} setK={(dist) => update({ dist })} pick={pick} />
              ) : (
                <Position
                  t={t}
                  b={b}
                  k={k}
                  mode={mode}
                  compare={() => go(2, { bs: [...new Set([b, ...ranked(t, 'a')])].slice(0, 3) })}
                />
              )}
            </div>
            {sources.n < sources.total && (
              <button className="coverage" onClick={() => info(k)}>
                <Info size={15} /> {metrics[k].label} · в расчёт вошли {sources.n} из {sources.total}{' '}
                банков. Показать детали
              </button>
            )}
            {s === 3 && <RiskBuckets t={t} b={focus} />}
            {page === 0 ? (
              <>
                <Summary t={t} mode={mode} k={k} pick={pick} />
                <Growth t={t} mode={mode} k={k} pick={pick} />
                <Ranking
                  t={t}
                  pick={pick}
                  columns={keys}
                  order={sort}
                  setOrder={setOrder}
                  q={q}
                  setQ={setQ}
                  onInfo={info}
                />
              </>
            ) : (
              <CompareTable
                t={t}
                banks={[b]}
                keys={keys}
                k={k}
                select={changeMetric}
                pick={pick}
                info={info}
              />
            )}
          </>
        )}
        {compare && (
          <>
            <Trend
              {...trendProps}
              choice={
                <Select
                  label="Показатель сравнения"
                  options={keys.map((key) => [key, metrics[key].label])}
                  value={k}
                  change={changeMetric}
                />
              }
              open={() => open('chart')}
            />
            <RiskComparison t={t} mode={mode} banks={bs} pick={pick} />
            <CompareTable
              t={t}
              banks={bs}
              keys={keys}
              k={k}
              select={changeMetric}
              pick={pick}
              info={info}
            />
          </>
        )}
        {page === 3 && <Report {...{ st, update, open, result, grid, shareLink }} local={versionedShare} />}
        <div className="printnotes">
          {page < 2 &&
            eligible
              .filter((key) => stat(t, key, focus).n < stat(t, key, focus).total)
              .map((key) => (
                <span key={key}>
                  {metrics[key].label} · {stat(t, key, focus).n} из {stat(t, key, focus).total} банков.{' '}
                </span>
              ))}
          <br />
          Данные на {date(t, 'num')} · Версия {appVersion}
        </div>
        <footer>
          <div className="attribution">
            <span>Источник</span>{' '}
            <a href={source} target="_blank" rel="noreferrer">
              Национальный Банк Казахстана <ArrowUpRight size={14} />
            </a>
            <span className="byline">
              Автор проекта <b>{author}</b>
            </span>
          </div>
          <button className="latest-date" onClick={() => open('about')}>
            <Database size={15} />
            <span>
              {location.protocol === 'file:'
                ? 'Последняя отчётная дата в этой копии'
                : 'Последняя отчётная дата на сайте Нацбанка'}
              {' — '}
              <time dateTime={dates[last]}>{date(last, 'num')}</time>
            </span>
          </button>
        </footer>
      </main>
      {modal && (
        <Modal
          key={modal}
          title={
            {
              about: 'О данных',
              settings: 'Настройки',
              period: 'Период изменения',
              date: 'Отчётная дата',
              bank: 'Выберите банк',
              banks: 'Выберите от 2 до 5 банков',
              export: 'Экспорт отчёта',
              info: metrics[detail.k]?.label,
              chart: 'Динамика показателя',
              source: 'Исходная строка',
              copy: 'Ссылка на отчёт',
            }[modal]
          }
          wide={modal === 'chart'}
          close={close}
        >
          {modal === 'date' && <DatePicker t={t} change={setDate} periods={() => open('period')} />}
          {modal === 'settings' && (
            <Preferences
              current={preferences}
              apply={(p) => {
                adjust(p);
                save('display', JSON.stringify(p));
                close();
              }}
            />
          )}
          {modal === 'period' && (
            <PeriodPicker
              t={t}
              mode={mode}
              apply={(t, mode) => {
                setQ('');
                update({ t, mode, ...(page === 3 ? { view: 'time' } : {}) });
              }}
            />
          )}
          {['bank', 'banks'].includes(modal) && (
            <BankPicker
              t={t}
              current={b}
              pick={pick}
              multi={modal === 'banks' ? bs : null}
              apply={(bs) => update({ bs })}
            />
          )}
          {modal === 'about' && <About />}
          {modal === 'info' && (
            <Detail
              t={t}
              {...detail}
              sourceClick={(bk) => {
                setDetail({ ...detail, b: bk });
                open('source');
              }}
            />
          )}
          {modal === 'source' && <Original t={t} b={detail.b} />}
          {modal === 'chart' && <Trend {...trendProps} big />}
          {modal === 'copy' && (
            <>
              <p className="note">
                Эта ссылка работает на вашем устройстве. Для передачи коллегам до запуска сайта используйте
                экспорт в Excel или PDF.
              </p>
              <input
                className="full"
                readOnly
                value={location.href}
                onFocus={(e) => e.target.select()}
                autoFocus
              />
            </>
          )}
          {modal === 'export' && (
            <>
              <p className="note">
                {nav[page][1]} · {date(t)} · Строк в таблице: {result.length}
              </p>
              <div className="exportopts">
                {[
                  [FileSpreadsheet, 'Excel', 'Данные и методика', 'xlsx'],
                  [Table2, 'CSV', 'Таблица для анализа', 'csv'],
                  [
                    Printer,
                    'Печать / PDF',
                    page === 0
                      ? 'Сводка рынка на одной странице'
                      : page === 3
                        ? 'Предпросмотр, до 100 строк'
                        : 'Текущая страница',
                    'pdf',
                  ],
                  [
                    Link2,
                    'Скопировать ссылку',
                    versionedShare ? 'Для локального просмотра' : 'Период, банки и версия данных',
                    'link',
                  ],
                ].map(([Icon, title, desc, v]) => (
                  <button
                    key={v}
                    disabled={!result.length && ['csv', 'xlsx'].includes(v)}
                    onClick={() => {
                      if (v === 'link') return shareLink();
                      close();
                      setTimeout(() => {
                        try {
                          exportReport(
                            v,
                            grid,
                            dates[t],
                            [
                              ['Раздел', nav[page][1]],
                              ['Отчётная дата', date(t)],
                              ['Период', periodText(t, mode)],
                              ['Автор проекта', author],
                              ['Ограничение ответственности', disclaimer],
                              ...eligible.map((x) => [metrics[x].label, metrics[x].formula]),
                            ],
                            preferences,
                          );
                        } catch {
                          notify('Не удалось выгрузить отчёт. Попробуйте другой формат.');
                        }
                      }, 80);
                    }}
                  >
                    <Icon />
                    <span>
                      {title}
                      <small>{desc}</small>
                    </span>
                    <ChevronRight size={17} />
                  </button>
                ))}
              </div>
            </>
          )}
        </Modal>
      )}
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
    </SettingsContext.Provider>
  );
}
class Boundary extends React.Component {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <div className="missing">
        <p>Не удалось отобразить этот срез.</p>
        <button
          className="btn"
          onClick={() => {
            save('draft', '');
            location.hash = '';
            location.reload();
          }}
        >
          Вернуться к обзору
        </button>
      </div>
    ) : (
      this.props.children
    );
  }
}
// Mobile Safari may allow pinch gestures even with a fixed viewport.
if (navigator.maxTouchPoints > 0) {
  const preventScale = (event) => {
    if (event.cancelable) event.preventDefault();
  };
  for (const type of ['gesturestart', 'gesturechange']) {
    document.addEventListener(type, preventScale, { passive: false });
  }
}
createRoot(document.getElementById('root')).render(
  <Boundary>
    <App />
  </Boundary>,
);
