import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
globalThis.testSnapshot = JSON.parse(readFileSync('src/snapshot.json', 'utf8'));
const {
  stat,
  val,
  dates,
  metrics,
  rows,
  last: latest,
  ranked,
  rankingValue,
  delta,
  bankID,
} = await import('../src/data.js');
const last = dates.indexOf('2026-11-01');
test('Исходные данные и непрерывность всех добавленных месяцев', () => {
  const history = rows.slice(0, last + 1).flat();
  assert.equal(last + 1, 255);
  assert.equal(history.length, 7953);
  assert.equal(new Set(history.map((r) => r[31])).size, 44);
  assert.equal(history.filter((r) => r[27]).length, 7929);
  assert.equal(history.flatMap((r) => r.slice(2, 26)).filter((x) => x === 0).length, 915);
  for (let t = 0; t <= latest; t++) {
    assert.ok(rows[t].length > 0);
    assert.equal(new Set(rows[t].map((r) => r[31])).size, rows[t].length);
    for (const row of rows[t]) {
      assert.equal(row.length, 32);
      assert.equal(row[0], dates[t]);
      assert.ok(row[31]);
      assert.ok(row.slice(2, 26).every((x) => x == null || Number.isFinite(x)));
    }
    if (t === 0) continue;
    const d = new Date(dates[t - 1]);
    d.setUTCMonth(d.getUTCMonth() + 1);
    assert.equal(d.toISOString().slice(0, 10), dates[t]);
    if (t > last) {
      assert.ok(val(t, 'a') > 0);
      assert.ok(val(t, 'j') > 0);
      assert.ok(stat(t, 'n').n > 0);
      assert.match(globalThis.testSnapshot.updates[dates[t]].sha256, /^[0-9a-f]{64}$/);
    }
  }
});
test('Контрольные суммы и расчёт NPL только на соответствующей выборке', () => {
  assert.equal(val(last, 'a'), 80023144196);
  assert.equal(val(last, 'j'), 47270041628);
  assert.equal(stat(last, 'n').n, 22);
  assert.equal(val(last, 'n'), (100 * 1865990289) / (47270041628 - 279245965));
  assert.equal(val(last, 'd'), 54168670793);
  assert.equal(stat(last, 'd').n, 23);
  assert.equal(val(last, 'n', bankID(rows[last][14])), null);
  assert.equal(val(last, 'n', bankID(rows[last][12])), 0);
});
test('Смена формы и граница года', () => {
  let jan = dates.indexOf('2026-01-01');
  assert.equal(val(jan + 1, 'm'), val(jan + 1, 'p'));
  assert.equal(val(jan + 2, 'm'), val(jan + 2, 'p') - val(jan + 1, 'p'));
  assert.equal(val(47, 'j'), null);
  assert.ok(val(48, 'j') > 0);
  assert.equal(val(48, 'early'), null);
  assert.equal(val(dates.indexOf('2013-01-01'), 'p'), null);
  assert.equal(val(dates.indexOf('2013-02-01'), 'old'), null);
  assert.equal(val(dates.indexOf('2022-12-01'), 'r'), null);
  assert.equal(val(dates.indexOf('2024-12-01'), 'x'), null);
});
test('ROE по 13 датам и 12 месяцам', () => {
  const b = ranked(last, 'a')[0];
  const profit = val(last, 'p', b) + val(last - 10, 'p', b) - val(last - 12, 'p', b);
  const equity =
    rows.slice(last - 12, last + 1).reduce((s, m) => s + m.find((r) => bankID(r) === b)[4], 0) / 13;
  assert.ok(Math.abs(val(last, 'roe', b) - (100 * profit) / equity) < 1e-8);
  const assets =
    rows.slice(last - 12, last + 1).reduce((s, m) => s + m.find((r) => bankID(r) === b)[2], 0) / 13;
  assert.ok(Math.abs(val(last, 'roa', b) - (100 * profit) / assets) < 1e-8);
  assert.equal(stat(last, 'roe', b).x, 945517874);
  for (let k of ['roa', 'roe']) {
    const g = stat(last, k);
    assert.equal(
      g.x,
      g.matched
        .map((r) => bankID(r))
        .reduce((s, b) => s + val(last, 'p', b) + val(last - 10, 'p', b) - val(last - 12, 'p', b), 0),
    );
  }
});
test('Конечные значения на всей истории', () => {
  for (let t = 0; t <= latest; t++)
    for (let k of Object.keys(metrics))
      for (let b of [-1, ...rows[t].map(bankID)]) {
        const v = val(t, k, b),
          d = delta(t, k, b, 'year');
        assert.ok(v === null || Number.isFinite(v));
        assert.ok(d === null || Number.isFinite(d));
      }
});

const { base, validPeriod, markerIndices, resolvePeriod, periodText, rounded, asMoney } = await import(
  '../src/data.js'
);
test('Все восемь периодов заканчиваются на выбранной дате', () => {
  for (const [mode, offset] of Object.entries({
    month: 1,
    quarter: 3,
    half: 6,
    start: 10,
    year: 12,
    three: 36,
    five: 60,
    all: last,
  })) {
    assert.equal(base(last, 'a', mode), last - offset);
    const prev = val(last - offset, 'a');
    assert.ok(Math.abs(delta(last, 'a', -1, mode) - (100 * (val(last, 'a') - prev)) / prev) < 1e-9);
  }
  const jan = dates.indexOf('2026-01-01');
  assert.equal(base(jan, 'a', 'start'), jan - 12);
  assert.equal(validPeriod(0, 'all'), false);
  assert.equal(resolvePeriod(4, 'year'), 'all');
  assert.equal(delta(0, 'a', -1, 'all'), null);
});
test('Произвольные даты, прибыль с начала года и охват NPL', () => {
  const i = dates.indexOf('2024-05-01');
  assert.equal(periodText(last, i), '01.05.2024 — 01.11.2026');
  assert.equal(base(last, 'a', i), i);
  assert.equal(delta(last, 'n', -1, i), val(last, 'n') - val(i, 'n'));
  assert.equal(delta(last, 'p', -1, i), null);
  assert.notEqual(delta(last, 'p', -1, last - 36), null);
  assert.equal(validPeriod(i, i), false);
  assert.equal(validPeriod(i, i + 1), false);
  assert.equal(validPeriod(i, 0), true);
});
test('Маркеры не заполняют пропуски и сохраняют границы ряда', () => {
  for (const [step, length] of [
    [0, 2],
    [1, 13],
    [2, 7],
    [4, 4],
    [6, 3],
  ])
    assert.equal(markerIndices(Array(13).fill(0), step).length, length);
  assert.deepEqual(markerIndices([null, 1, 2, null, 0, 6, 1, null], 2), [1, 5, 6]);
  assert.deepEqual(markerIndices([null, 0], 4), [1]);
  assert.deepEqual(markerIndices([null], 1), []);
});
test('Рейтинг использует миллиарды тенге для всех сумм и сохраняет проценты', () => {
  const leader = ranked(last, 'a')[0];
  assert.equal(rankingValue(val(last, 'a', leader), 'a', 2).replace(/\s/g, ''), '22448,79');
  assert.equal(rankingValue(175000, 'p', 3), '0,175');
  assert.equal(rankingValue(-1250000, 'm', 2), '−1,25');
  assert.equal(rankingValue(0, 'n', 1), '0,0%');
  assert.equal(rankingValue(null, 'j', 2), '—');
  for (const [k, m] of Object.entries(metrics)) {
    assert.equal(rankingValue(m.ratio ? 4.12 : 4120000, k, 2), m.ratio ? '4,12%' : '4,12');
  }
});
test('Точность отображения не меняет числа', () => {
  assert.equal(rounded(0, 0), '0');
  assert.equal(rounded(null, 3), '—');
  assert.equal(rounded(0.0001, 2), '<0,01');
  assert.equal(asMoney(val(last, 'a'), 'a', 4), '80,0231 трлн ₸');
  assert.equal(asMoney(val(last, 'n'), 'n', 1), '4,0 %');
  assert.equal(val(last, 'a'), 80023144196);
});
