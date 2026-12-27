import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  ArrowDownRight,
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  Search,
  Info,
  Check,
  X,
  ExternalLink,
  Database,
} from 'lucide-react';
import {
  metrics,
  latestSource,
  appVersion,
  headers,
  rows,
  ids,
  bankID,
  names,
  name,
  source,
  date,
  dates,
  last,
  base,
  range,
  val,
  rawInfo,
  stat,
  delta,
  comparable,
  author,
  disclaimer,
  periodLabel,
  isCustom,
  countBanks,
  unitFor,
  rankingAmountUnit,
  rankingValue,
  share,
  ranked,
  available,
  matches,
  colors,
} from './data';
import { useFormat } from './controls';
import { Spark, Empty } from './charts';

export function Logo() {
  return (
    <span className="brand">
      <svg viewBox="0 0 36 36" width="35" height="35" aria-hidden="true">
        <path fill="#89b1ff" d="M2 20Q2 19 3 18.4L10.7 14V31Q10.7 32 9.7 32H3Q2 32 2 31Z" />
        <path fill="#5084ff" d="M13.3 13Q13.3 12 14.3 11.4L22 7V31Q22 32 21 32H14.3Q13.3 32 13.3 31Z" />
        <path fill="#2359e8" d="M24.6 6Q24.6 5 25.6 4.4L33.3 0V31Q33.3 32 32.3 32H25.6Q24.6 32 24.6 31Z" />
      </svg>
      BankScope<span>KZ</span>
    </span>
  );
}
export function Modal({ title, children, close, wide = false }) {
  const d = useRef(null);
  useEffect(() => {
    const dialog = d.current;
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = '';
    };
  }, []);
  return (
    <dialog
      className={wide ? 'wide' : ''}
      ref={d}
      onCancel={close}
      onClick={(e) => {
        if (e.target === d.current) {
          const r = d.current.getBoundingClientRect();
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
            close();
        }
      }}
      aria-label={title}
    >
      <div className="modalhead">
        <h2>{title}</h2>
        <button className="icon" aria-label="Закрыть" onClick={close}>
          <X size={20} />
        </button>
      </div>
      <div className="modalinner">{children}</div>
    </dialog>
  );
}
export function DatePicker({ t, change, periods }) {
  const [y, set] = useState(+dates[t].slice(0, 4));
  const years = Array.from(new Set(dates.map((d) => d.slice(0, 4))));
  return (
    <div>
      <div className="year">
        <button
          className="icon"
          aria-label="Предыдущий год"
          disabled={y <= +years[0]}
          onClick={() => set(y - 1)}
        >
          <ChevronLeft />
        </button>
        <label className="native">
          {y}
          <ChevronDown size={17} />
          <select aria-label="Год" value={y} onChange={(e) => set(+e.target.value)}>
            {years.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <button
          className="icon"
          aria-label="Следующий год"
          disabled={y >= +years.at(-1)}
          onClick={() => set(y + 1)}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="monthgrid">
        {'Янв Фев Мар Апр Май Июн Июл Авг Сен Окт Ноя Дек'.split(' ').map((m, i) => {
          let v = dates.indexOf(y + '-' + String(i + 1).padStart(2, '0') + '-01');
          return (
            <button
              className="btn"
              aria-pressed={v === t}
              key={m}
              disabled={v < 0}
              onClick={() => change(v)}
            >
              {m}
            </button>
          );
        })}
      </div>
      <p className="note">
        Отчётная дата приходится на первое число месяца. На 1 января показана прибыль за завершившийся год.
      </p>
      <button className="btn full primary" onClick={() => change(last)}>
        Последняя дата · {date(last)}
      </button>
      <button className="btn full periodshortcut" onClick={periods}>
        Выбрать период изменения
      </button>
    </div>
  );
}
const marks = {
  'Halyk Bank': ['H', '#008564'],
  'Kaspi Bank': ['K', '#f14636'],
  'Банк ЦентрКредит': ['bcc', '#009667'],
  'Отбасы банк': ['О', '#17a9c4'],
  ForteBank: ['F', '#981b51'],
  'Alatau City Bank': ['A', '#ee5b1e'],
  'Фридом Банк': ['F', '#5ba236'],
  'Bank RBK': ['R', '#174d98'],
  'Bereke Bank': ['B', '#098474'],
};
export function Mark({ b }) {
  const [letters, col] = marks[name(b)] || [name(b)[0], colors[(b + 1) % 6]];
  return (
    <span className="mark" style={{ backgroundColor: col, fontSize: letters.length > 1 ? 11 : 15 }}>
      {letters}
    </span>
  );
}
// A horizontal overflow container owns the sticky cells. Account for the part of
// that container above the viewport when the page itself is scrolled.
export function TableScroll({ children, label, className = '' }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const panel = ref.current;
    const head = panel.querySelector('thead');
    const viewport = window.visualViewport;
    let previous = -1;
    function alignHeader() {
      const { top, height } = panel.getBoundingClientRect();
      const hidden = (viewport?.offsetTop || 0) - top;
      const inset = hidden > 0 ? Math.max(0, Math.min(hidden, height - head.offsetHeight)) : 0;
      if (inset !== previous) {
        head.style.setProperty('--header-inset', inset + 'px');
        previous = inset;
      }
    }
    alignHeader();
    const observer = new ResizeObserver(alignHeader);
    observer.observe(panel);
    observer.observe(head);
    observer.observe(document.body);
    window.addEventListener('scroll', alignHeader, { passive: true });
    viewport?.addEventListener('scroll', alignHeader);
    viewport?.addEventListener('resize', alignHeader);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', alignHeader);
      viewport?.removeEventListener('scroll', alignHeader);
      viewport?.removeEventListener('resize', alignHeader);
    };
  }, []);
  return (
    <div
      ref={ref}
      className={('scroller ' + className).trim()}
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      {children}
    </div>
  );
}

export function SearchBox({ q, setQ, auto = false }) {
  return (
    <div
      className="search"
      onClick={(e) => {
        if (!e.target.closest('button')) e.currentTarget.querySelector('input').focus();
      }}
    >
      <Search size={17} />
      <input
        aria-label="Поиск банка"
        placeholder="Найти банк"
        inputMode="search"
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        value={q}
        autoFocus={auto}
        onChange={(e) => setQ(e.target.value)}
      />
      {q && (
        <button aria-label="Очистить поиск" onClick={() => setQ('')}>
          <X size={15} />
        </button>
      )}
    </div>
  );
}
export function BankPicker({ t, current, pick, multi, apply }) {
  const [q, setQ] = useState(''),
    [sel, select] = useState(multi || []);
  const active = ranked(t, 'a'),
    all = [...active, ...ids.map((_, i) => i).filter((b) => !active.includes(b))];
  return (
    <>
      <SearchBox q={q} setQ={setQ} auto />
      <div className="picklist">
        {all
          .filter((b) => matches(b, q))
          .map((b) => {
            const lt = rows.findLastIndex((rs) => rs.some((r) => r[31] === ids[b] && r[27])),
              hit = multi ? sel.includes(b) : b === current;
            return (
              <button
                key={b}
                aria-pressed={hit}
                disabled={multi && !hit && sel.length === 5}
                onClick={() =>
                  multi
                    ? select(hit ? sel.filter((j) => j !== b) : [...sel, b])
                    : pick(b, active.includes(b) ? t : lt)
                }
              >
                <Mark b={b} />
                <span>
                  {name(b)}
                  <small>
                    {active.includes(b)
                      ? available(t, b)[0]?.[1]
                      : 'Нет на выбранную дату · ' + date(lt, 'num')}
                  </small>
                </span>
                {hit && <Check size={18} />}
              </button>
            );
          })}
        {!all.some((b) => matches(b, q)) && <Empty>Такого банка нет в книге</Empty>}
      </div>
      {multi && (
        <button className="btn full primary" disabled={sel.length < 2} onClick={() => apply(sel)}>
          Сравнить · {sel.length} из 5
        </button>
      )}
    </>
  );
}
export function Diff({ x, k, badge = false }) {
  const { pct, withSign } = useFormat();
  if (x == null) return <span className="muted">—</span>;
  const good = metrics[k].inverse || ['r', 't', 'v', 'x'].includes(k) ? x < 0 : x > 0;
  return (
    <span
      className={
        'diff ' +
        (x === 0 || ['l', 'k', 'prov'].includes(k) ? 'muted' : good ? 'good' : 'bad') +
        (badge ? ' badge' : '')
      }
    >
      {badge && x !== 0 ? x > 0 ? <ArrowUpRight /> : <ArrowDownRight /> : null}
      {badge ? pct(Math.abs(x)) : withSign(x)}
      {metrics[k].ratio ? ' п. п.' : '%'}
    </span>
  );
}
export function Tiles({ t, keys, k, b, mode, select, info }) {
  const { num } = useFormat();
  const period = isCustom(mode)
    ? 'за период'
    : mode === 'all'
      ? 'за всю историю'
      : periodLabel(t, mode).toLowerCase();
  const span = t - base(t, null, mode);

  return (
    <div className={'tiles n' + keys.length}>
      {keys.map((key, i) => {
        const m = metrics[key],
          s = stat(t, key, b),
          [d, u] = unitFor(s.val, key);
        const differentMonths = ['p', 'old'].includes(key) && span > 0 && !comparable(t, key, mode);
        const change = delta(t, key, b, mode);
        const label =
          s.val == null
            ? 'нет данных'
            : differentMonths
              ? 'разные месяцы'
              : change == null
                ? 'нет базы'
                : period;
        const vv = s.val == null ? '—' : num(s.val / d, key);
        return (
          <div
            key={key}
            className={'panel tile ' + (key === k ? 'active' : '')}
            style={{ '--series': colors[i] }}
          >
            <button className="tilebtn" aria-pressed={key === k} onClick={() => select(key)}>
              <span className="tiletitle" title={m.label}>
                {key === 'p' ? (
                  <>
                    <span className="fullprofit">Прибыль с начала года</span>
                    <span className="miniprofit">Прибыль (накоп.)</span>
                  </>
                ) : (
                  m.label
                )}
              </span>
              <span className="bigvalue" data-wide={vv.length > 8}>
                {vv} <small>{s.val != null ? u : ''}</small>
              </span>
              <span
                className="tilerow"
                title={
                  differentMonths
                    ? 'Для накопленной прибыли сравнивайте одинаковые месяцы разных лет'
                    : s.n + ' из ' + s.total + ' банков · сравнение с ' + date(base(t, key, mode), 'num')
                }
              >
                <Diff k={key} x={change} badge />
                <span>{label}</span>
              </span>
              <Spark t={t} span={span} b={b} k={key} color={colors[i]} />
            </button>
            <button
              className="tileinfo icon mini"
              aria-label={'Расчёт · ' + m.label}
              onClick={() => info(key)}
              title={s.n < s.total ? 'Охват ' + s.n + ' из ' + s.total : 'Как рассчитано'}
            >
              {key === 'n' && s.n > 0 && s.n < s.total && (
                <small className="ncount">
                  {s.n}/{s.total}
                </small>
              )}
              <Info size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
export function Ranking({
  t,
  pick,
  order,
  setOrder,
  columns,
  q,
  setQ,
  showRanks = true,
  bankList,
  title = 'Рейтинг банков',
  onInfo,
}) {
  const { digits } = useFormat();
  const [limit, setLimit] = useState(8),
    [sort, dir] = order;
  const ordered = (bankList || available(t).map(bankID)).slice().sort((a, b) => {
    const av = val(t, sort, a),
      bv = val(t, sort, b);
    return av == null ? (bv == null ? 0 : 1) : bv == null ? -1 : dir * (av - bv);
  });
  const visible = ordered.filter((b) => matches(b, q));
  return (
    <section className="panel ranking">
      <div className="panelhead">
        <h2>
          {title} <small>{ordered.length}</small>
        </h2>
        <SearchBox q={q} setQ={setQ} />
      </div>
      <TableScroll className="bankscroll" label={title}>
        <table>
          <thead>
            <tr>
              {showRanks && <th>№</th>}
              <th>Банк</th>
              {columns.map((key) => (
                <th key={key} aria-sort={sort !== key ? 'none' : dir === -1 ? 'descending' : 'ascending'}>
                  <button onClick={() => setOrder([key, sort === key ? -dir : -1])}>
                    {key === 'j' ? 'Кредиты' : key === 'p' ? 'Прибыль' : metrics[key].label}
                    {!metrics[key].ratio && <small>, {rankingAmountUnit}</small>}
                    {key !== sort ? (
                      <ArrowUpDown size={12} />
                    ) : dir === -1 ? (
                      <ArrowDown size={14} />
                    ) : (
                      <ArrowUp size={14} />
                    )}
                  </button>
                </th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {visible.slice(0, limit).map((b, i) => (
              <tr key={b} onClick={() => pick(b)}>
                {showRanks && (
                  <td>
                    {val(t, sort, b) != null
                      ? 1 + ordered.findIndex((j) => val(t, sort, b) === val(t, sort, j))
                      : '—'}
                  </td>
                )}
                <td>
                  <button className="banklink" title={ids[b]}>
                    <Mark b={b} />
                    {name(b)}
                  </button>
                </td>
                {columns.map((key) => {
                  const a = val(t, key, b);
                  const text = rankingValue(a, key, digits(key));
                  const label = a == null || metrics[key].ratio ? text : text + ' ' + rankingAmountUnit;
                  return (
                    <td key={key}>
                      <button
                        title={label + ' · Как рассчитано'}
                        onClick={(e) => {
                          e.stopPropagation();
                          onInfo(key, b, label);
                        }}
                        className={(key === sort ? 'bold ' : '') + (a < 0 ? 'bad' : '')}
                      >
                        {text}
                      </button>
                    </td>
                  );
                })}
                <td>
                  <ChevronRight size={16} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
      {!visible.length && <Empty>Нет совпадений. Попробуйте другое название.</Empty>}
      {visible.length > 8 && (
        <button className="showall" onClick={() => setLimit(limit === 8 ? 50 : 8)}>
          {limit === 8 ? 'Показать все банки (' + visible.length + ')' : 'Свернуть список'}{' '}
          <ChevronDown size={16} className={limit > 8 ? 'rev' : ''} />
        </button>
      )}
    </section>
  );
}
export function Detail({ t, k, b, sourceClick, valueLabel }) {
  const { cash, pct, num } = useFormat();
  let { val: v, n, total, matched, x, y } = stat(t, k, b),
    m = metrics[k];
  const coverage = k === 'n' && val(t, 'j') ? pct((y / val(t, 'j')) * 100) + '% портфеля' : '';
  return (
    <div className="details">
      <div className="note">
        {name(b)} · {date(t)}
      </div>
      <h1>{valueLabel ?? cash(v, k)}</h1>
      <p>{m.formula}</p>
      {n > 0 && m.ratio && (
        <p className="math">
          {num(x / 1e6, 'a')} млрд ₸ / {num(y / 1e6, 'a')} млрд ₸ × 100%
        </p>
      )}
      <p>
        Охват по банкам{' '}
        <b>
          {n} из {total}
        </b>
        {coverage && ' · ' + coverage}
      </p>
      {n < total && (
        <div className="warn">
          Без данных для расчёта ·{' '}
          {available(t, b)
            .filter((r) => !matched.includes(r))
            .map((r) => name(bankID(r)))
            .join(', ')}
        </div>
      )}
      <h3>Поля исходной таблицы</h3>
      {m.cols.map((i) => (
        <p key={i} className="metaRow">
          <b>{String.fromCharCode(65 + i)}</b>
          {headers[i]}
        </p>
      ))}
      {b < 0 && <p className="note">Выберите банк для просмотра исходной строки на эту дату.</p>}
      <div className="detailrows">
        {(b < 0 ? matched : available(t, b)).map((r) => (
          <button key={r[31]} onClick={() => sourceClick(bankID(r))}>
            {name(bankID(r))}
            <ChevronRight size={15} />
          </button>
        ))}
      </div>
    </div>
  );
}
export function Original({ t, b }) {
  const r = rows[t].find((r) => r[31] === ids[b]);
  if (!r) return <Empty />;
  return (
    <div className="details">
      <b>{r[1]}</b>
      <p>
        {date(t)} · Лист {r[29]} · № {r[26]}
      </p>
      <p className="note">{r[30]}</p>
      {headers.slice(2, 26).map((h, i) => (
        <div className="raw" key={i}>
          <span>{h}</span>
          <b>{rawInfo(r[i + 2], i + 2)}</b>
        </div>
      ))}
    </div>
  );
}
export function About() {
  return (
    <div className="details">
      <div className="notebox">
        <Database />
        <p>Данные обновляются автоматически каждый месяц после публикации нового отчёта Нацбанка.</p>
      </div>
      <h3>Источник данных</h3>
      <a className="out" href={source} target="_blank" rel="noreferrer">
        Национальный Банк Казахстана <ExternalLink size={15} />
      </a>
      <p className="author">
        Автор проекта <b>{author}</b>
      </p>
      <p>
        Независимый аналитический проект. В основе лежит сводная таблица финансовых показателей банков
        второго уровня Казахстана.
      </p>
      <p className="note">Версия {appVersion}</p>
      {latestSource && (
        <a className="out" href={latestSource} target="_blank" rel="noreferrer">
          Последний отчёт Нацбанка <ExternalLink size={15} />
        </a>
      )}
      <div className="disclaimer">
        <h3>Ограничение ответственности</h3>
        <p>{disclaimer}</p>
      </div>
      <h3>Правила расчёта</h3>
      <p>
        Квартал и полугодие отсчитываем на 3 и 6 месяцев назад от отчётной даты. Для накопленной прибыли
        сравниваем только одинаковые месяцы разных лет. При несовпадении месяцев во вкладке «Прибыль и
        капитал» доступна прибыль за отдельный месяц.
      </p>
      <p>
        Банки сопоставлены по полю lastname. Используем краткие названия для навигации. В расчётах рынка
        участвуют строки с показателями. Пропуски не заменяем нулями. При неполном охвате сумма относится к
        банкам с доступными значениями.
      </p>
      <p>
        Остатки складываются только на одну дату. Показатели NPL, ROA и ROE считаются по суммам на
        сопоставимом наборе банков. На карточку можно нажать, а кнопка ⓘ открывает расчёт и исходные строки.
      </p>
      <p>
        С сентября 2009 года вместо займов публикуется ссудный портфель, с февраля 2013 года применяется
        новая форма прибыли. Начиная с 2023 года группы 7+, 30+ и 90+ пересекаются. Стадия 3 и ПСКО доступны
        с января 2025 года.
      </p>
      <p>
        Известное расхождение в источнике. На 01.10.2005 у Данабанка активы на 600 млн ₸ меньше суммы
        обязательств и капитала. Исходные значения сохранены.
      </p>
      <h3>Конфиденциальность</h3>
      <p>
        Обработка данных и экспорт выполняются в браузере. Приложение сохраняет тему, настройки отображения
        и параметры вашего отчёта на этом устройстве. При копировании ссылки в неё включаются только
        параметры анализа.
      </p>
    </div>
  );
}
