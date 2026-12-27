import { gunzipSync, strFromU8 } from 'fflate';
const data =
  typeof __SNAPSHOT__ === 'string'
    ? JSON.parse(strFromU8(gunzipSync(Uint8Array.from(atob(__SNAPSHOT__), (c) => c.charCodeAt(0)))))
    : globalThis.testSnapshot;
export const { file, version, headers, months } = data;
export const appVersion = '1.0';
export const dates = Object.keys(months).sort(),
  last = dates.length - 1;
export const rows = dates.map((d) => months[d]);
// Keep numeric bank IDs stable in saved reports as new banks appear.
const baseline = dates.indexOf('2026-11-01') + 1;
const bankKeys = (groups) => groups.flatMap((m) => m.map((r) => r[31]));
export const ids = [
  ...new Set([...bankKeys(rows.slice(0, baseline)).sort(), ...bankKeys(rows.slice(baseline))]),
];
export const latestSource = data.updates?.[dates[last]]?.url;
export const bankID = (r) => ids.indexOf(r[31]);
export const available = (t, b = -1) => (rows[t] || []).filter((r) => r[27] && (b < 0 || bankID(r) === b));
export const source = 'https://nationalbank.kz/ru/news/banks-performance';
const aliases = [
  ['Народный Банк Казахстана', 'Halyk Bank'],
  ['сберегательный банк "Отбасы', 'Отбасы банк'],
  ['Банк "Bank RBK', 'Bank RBK'],
  ['Банк ЦентрКредит', 'Банк ЦентрКредит'],
  ['Фридом', 'Фридом Банк'],
  ['Bereke', 'Bereke Bank'],
  ['Altyn', 'Altyn Bank'],
  ['Home Credit', 'Home Credit Bank'],
  ['Шинхан', 'Шинхан Банк'],
  ['Торгово-промышленный', 'ТПБ Китая в Алматы'],
  ['ЗИРААТ', 'КЗИ Банк'],
  ['ДБ "Банк Китая', 'Банк Китая в Казахстане'],
  ['ВТБ', 'ВТБ (Казахстан)'],
  ['ADCB', 'ADCB'],
  ['Заман-Банк', 'Заман-Банк'],
  ['БиЭнКей', 'БиЭнКей'],
  ['Пакистана', 'Национальный Банк Пакистана'],
];
export const names = ids.map(
  (id) =>
    aliases.find((a) => id.includes(a[0]))?.[1] ||
    id.replace(/^АО /, '').split(' (')[0].replaceAll('"', ''),
);
export const name = (b) => (b < 0 ? 'Рынок' : names[b]);
export const searchTerms = ids.map((id, i) =>
  [names[i], id, ...new Set(rows.flatMap((m) => m.filter((r) => r[31] === id).map((r) => r[1])))]
    .join(' ')
    .toLowerCase(),
);
export const matches = (b, q) => searchTerms[b].includes(q.trim().toLowerCase());
export const date = (t, mode = 'full') => {
  if (!dates[t]) return 'нет периода';
  const [y, m] = dates[t].split('-');
  if (mode === 'num') return '01.' + m + '.' + y;
  if (mode === 'short')
    return (
      ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'][m - 1] +
      ' ' +
      y.slice(2)
    );
  return (
    '1 ' +
    [
      'января',
      'февраля',
      'марта',
      'апреля',
      'мая',
      'июня',
      'июля',
      'августа',
      'сентября',
      'октября',
      'ноября',
      'декабря',
    ][m - 1] +
    ' ' +
    y
  );
};
export const countBanks = (n) =>
  n +
  ' ' +
  (n % 100 >= 11 && n % 100 <= 14
    ? 'банков'
    : n % 10 === 1
      ? 'банк'
      : [2, 3, 4].includes(n % 10)
        ? 'банка'
        : 'банков');
const metric = (label, title, cols, formula, ratio = false, inverse = false) => ({
  label,
  title,
  cols,
  formula,
  ratio,
  inverse,
});
export const metrics = {
  a: metric(
    'Активы',
    'активов',
    [2],
    'Балансовая стоимость всех активов. По рынку суммируем значения банков на одну дату.',
  ),
  j: metric(
    'Ссудный портфель',
    'ссудного портфеля',
    [9],
    'Портфель по форме с сентября 2009 года. Обратное РЕПО уже включено. Займы по старой форме учитываются отдельно.',
  ),
  d: metric(
    'Вклады',
    'вкладов',
    [5, 6],
    'Складываем вклады физических и юридических лиц только у банков с обоими значениями. Вклады SPV включены в сумму юридических лиц.',
  ),
  p: metric(
    'Прибыль с начала года',
    'прибыли с начала года',
    [14],
    'Накопленная прибыль после налога. На 1 января показан результат предыдущего года. Для сравнения накопленных результатов нужны одинаковые месяцы разных лет. Данные с февраля 2013 года.',
  ),
  n: metric(
    'NPL 90+',
    'доли NPL 90+',
    [21, 9],
    'Кредиты с просрочкой свыше 90 дней / ссудный портфель × 100%. Суммы числителя и знаменателя берём по одному набору банков, у которых заполнены оба поля. С февраля 2013 года.',
    true,
    true,
  ),
  l: metric('Обязательства', 'обязательств', [3], 'Сумма всех обязательств, включая вклады.'),
  e: metric(
    'Капитал',
    'капитала',
    [4],
    'Балансовый собственный капитал. Отличается от регуляторного капитала.',
  ),
  f: metric('Вклады физлиц', 'вкладов физлиц', [5], 'Вклады физических лиц в составе обязательств.'),
  g: metric('Вклады юрлиц', 'вкладов юрлиц', [6], 'Вклады юридических лиц, в старой форме включая SPV.'),
  m: metric(
    'Прибыль за месяц',
    'месячной прибыли',
    [14],
    'В феврале отчётная дата отражает прибыль января. В остальных случаях вычитаем накопленную прибыль на предыдущую дату по тому же банку.',
  ),
  roe: metric(
    'ROE · 12 мес.',
    'ROE',
    [14, 4],
    'Прибыль за 12 месяцев / средний капитал на 13 месячных датах × 100%. Банки с неположительным капиталом или неполной историей исключены.',
    true,
  ),
  roa: metric(
    'ROA · 12 мес.',
    'ROA',
    [14, 2],
    'Прибыль за 12 месяцев / средние активы на 13 месячных датах × 100%. Учитываются только банки с полной историей и положительной базой.',
    true,
  ),
  k: metric(
    'Капитал / активы',
    'доли капитала',
    [4, 2],
    'Собственный капитал / активы × 100%. Это балансовая доля. Не является нормативом достаточности капитала.',
    true,
  ),
  v: metric(
    'Просрочка 90+',
    'кредитов 90+',
    [21],
    'Сумма кредитов с просрочкой свыше 90 дней, включая всю сумму таких кредитов.',
  ),
  r: metric(
    'Просрочка 7+',
    'кредитов 7+',
    [17],
    'Свыше 7 дней, включая группы свыше 30 и 90 дней. Публикуется с января 2023 года.',
  ),
  t: metric(
    'Просрочка 30+',
    'кредитов 30+',
    [19],
    'Свыше 30 дней, включая группу свыше 90 дней. С января 2023 года.',
  ),
  x: metric(
    'Стадия 3 и ПСКО',
    'стадии 3 и ПСКО',
    [23],
    'Кредиты третьей стадии и ПСКО. С января 2025 года. Могут пересекаться с группой 90+.',
  ),
  prov: metric(
    'Провизии',
    'провизий',
    [11],
    'Провизии по портфелю. С февраля 2013 года применяются МСФО. В 2009 году встречаются отрицательные значения.',
  ),
  early: metric(
    'Займы до 09.2009',
    'займов по ранней форме',
    [8],
    'Ранняя форма за период до августа 2009 года включительно. С ссудным портфелем новый ряд не объединяем.',
  ),
  old: metric(
    'Доход до 02.2013',
    'нераспределённого дохода',
    [13],
    'Нераспределённый результат текущего года до января 2013 года включительно. Сравнение с тем же периодом прошлого года.',
  ),
};
export const sections = [
  ['Обзор', ['a', 'j', 'd', 'p', 'n']],
  ['Баланс и вклады', ['a', 'l', 'e', 'f', 'g']],
  ['Прибыль и капитал', ['p', 'm', 'e', 'roe', 'roa', 'k']],
  ['Качество кредитов', ['n', 'v', 'r', 't', 'x', 'prov']],
];
export const keysAt = (s, t) =>
  sections[s][1].map((k) =>
    k === 'j' && dates[t] < '2009-09' ? 'early' : k === 'p' && dates[t] < '2013-02' ? 'old' : k,
  );
const memo = new Map();
function parts(t, r, k) {
  const m = metrics[k],
    c = m.cols;
  if (c.some((i) => r[i] == null)) return null;
  if (k === 'd') return [r[5] + r[6], 1];
  if (k === 'm') {
    if (dates[t].slice(5, 7) === '02') return [r[14], 1];
    const prev = rows[t - 1]?.find((x) => x[31] === r[31])?.[14];
    return prev == null ? null : [r[14] - prev, 1];
  }
  if (k === 'roa' || k === 'roe') {
    if (t < 12) return null;
    let total = 0,
      base = 0;
    for (let i = t - 12; i <= t; i++) {
      const item = rows[i].find((x) => x[31] === r[31]);
      if (!item || !(item[c[1]] > 0)) return null;
      base += item[c[1]];
      if (i > t - 12) {
        const profit = parts(i, item, 'm');
        if (!profit) return null;
        total += profit[0];
      }
    }
    return [total, base / 13];
  }
  return [r[c[0]], m.ratio ? r[c[1]] : 1];
}
export function stat(t, k, b = -1) {
  const key = t + '_' + k + '_' + b;
  if (memo.has(key)) return memo.get(key);
  const a = available(t, b),
    matched = [],
    ratio = metrics[k].ratio;
  let x = 0,
    y = 0;
  for (let r of a) {
    const pair = parts(t, r, k);
    if (pair) {
      matched.push(r);
      x += pair[0];
      y += pair[1];
    }
  }
  const n = matched.length,
    val = !n || (ratio && y === 0) ? null : ratio ? (100 * x) / y : x;
  const res = { val, n, total: a.length, matched, x, y };
  memo.set(key, res);
  return res;
}
export const val = (t, k, b = -1) => stat(t, k, b).val;
export const range = (t, span) =>
  Array.from({ length: Math.min(t, span) + 1 }, (_, i) => Math.max(0, t - span) + i);
export const presets = [
  ['month', 'За месяц', 1],
  ['quarter', 'За квартал', 3],
  ['half', 'За полугодие', 6],
  ['start', 'С начала года'],
  ['year', 'За год', 12],
  ['three', 'За 3 года', 36],
  ['five', 'За 5 лет', 60],
  ['all', 'За всю историю'],
];
export const isCustom = (mode) => Number.isInteger(mode);
export function base(t, k, mode) {
  if (isCustom(mode)) return mode;
  if (mode === 'all') return 0;
  if (mode === 'start') return t - (Number(dates[t].slice(5, 7)) - 1 || 12);
  return t - (presets.find((p) => p[0] === mode)?.[2] ?? 12);
}
export const validPeriod = (t, mode) => base(t, null, mode) >= 0 && base(t, null, mode) < t;
export const resolvePeriod = (t, mode) => (validPeriod(t, mode) ? mode : 'all');
export const periodLabel = (t, mode) =>
  t === 0
    ? 'Одна дата'
    : isCustom(mode)
      ? date(mode, 'num') + ' — ' + date(t, 'num')
      : presets.find((p) => p[0] === mode)?.[1];
export const periodText = (t, mode) =>
  t === 0 ? date(t, 'num') : date(base(t, null, mode), 'num') + ' — ' + date(t, 'num');
export const comparable = (t, k, mode) =>
  validPeriod(t, mode) && (!['p', 'old'].includes(k) || (t - base(t, k, mode)) % 12 === 0);
export function delta(t, k, b, mode) {
  if (!comparable(t, k, mode)) return null;
  const x = val(t, k, b),
    y = val(base(t, k, mode), k, b);
  return x == null || y == null ? null : metrics[k].ratio ? x - y : y > 0 ? ((x - y) / y) * 100 : null;
}
export function markerIndices(values, every) {
  const first = values.findIndex((v) => v != null),
    end = values.findLastIndex((v) => v != null);
  if (first < 0) return [];
  const points = [first];
  if (every > 0) for (let i = first + every; i < end; i += every) if (values[i] != null) points.push(i);
  if (end !== first) points.push(end);
  return points;
}
export const author = 'Nurzhakip Adilet';
export const disclaimer =
  'Материалы носят информационный характер. Автор не гарантирует точность, полноту и актуальность данных. В пределах, допускаемых применимым законодательством, автор не несёт ответственности за ошибки в данных и расчётах или за последствия решений, принятых на их основе. Перед принятием решений сверяйте показатели с публикациями Национального Банка Казахстана.';
const fmts = {};
export const fmt = (x, n = 2) =>
  x == null || !Number.isFinite(x)
    ? '—'
    : (fmts[n] ??= new Intl.NumberFormat('ru-RU', { minimumFractionDigits: n, maximumFractionDigits: n }))
        .format(x)
        .replace('-', '−');
export function rounded(x, n) {
  if (x == null || !Number.isFinite(x)) return '—';
  if (x !== 0 && Math.abs(x) < 0.5 * 10 ** -n) return (x > 0 ? '<' : '>−') + fmt(10 ** -n, n);
  return fmt(x, n);
}
export const sign = (x, n = 2) => (x == null ? '—' : (x >= 0.5 * 10 ** -n ? '+' : '') + rounded(x, n));
// Source amounts are in thousands of tenge. Keep a fixed scale across all banks and dates.
export const rankingAmountUnit = 'млрд ₸';
export function rankingValue(x, k, digits) {
  if (x == null || !Number.isFinite(x)) return '—';
  return metrics[k].ratio ? rounded(x, digits) + '%' : rounded(x / 1e6, digits);
}
export const unitFor = (x, k) =>
  metrics[k].ratio
    ? [1, '%']
    : Math.abs(x || 0) >= 1e9
      ? [1e9, 'трлн ₸']
      : Math.abs(x || 0) >= 1e6
        ? [1e6, 'млрд ₸']
        : [1e3, 'млн ₸'];
export const asMoney = (x, k, n = 2) => {
  const [d, u] = unitFor(x, k);
  return x == null ? '—' : rounded(x / d, n) + ' ' + u;
};
export function ranked(t, k) {
  return available(t)
    .map((r) => bankID(r))
    .sort((a, b) => (val(t, k, b) ?? -Infinity) - (val(t, k, a) ?? -Infinity));
}
export const share = (t, k, b) => {
  const x = val(t, k, b),
    y = val(t, k);
  return x != null && y > 0 ? (100 * x) / y : null;
};
export const palette = ['#3067ed', '#19b89b', '#8b65ed', '#f6ae41', '#54b9ea', '#dfe5ef'];
export const colors = ['#3067ed', '#11ae92', '#8b62e8', '#f29a33', '#ef6178', '#4798cd'];
export const rawInfo = (x, i) =>
  x == null
    ? '—'
    : [16, 18, 20, 22, 24].includes(i)
      ? fmt(100 * x) + ' %'
      : typeof x === 'number' && i < 26
        ? x.toLocaleString('ru-RU', { maximumFractionDigits: 8 })
        : x;
