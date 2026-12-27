import { zipSync, strToU8 } from 'fflate';
import { source, version } from './data';
function save(name, content, type) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 3000);
}
const xml = (x) =>
  String(x)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
function col(i) {
  return i >= 26 ? col(Math.floor(i / 26) - 1) + col(i % 26) : String.fromCharCode(65 + i);
}
export function exportReport(type, grid, label, notes, preferences = { amount: 2, percent: 2 }) {
  if (type === 'pdf') {
    window.print();
    return;
  }
  const file = 'BankScope_' + label;
  if (type === 'csv') {
    save(
      file + '.csv',
      '\uFEFF' +
        grid
          .map((row) =>
            row
              .map((cell) => {
                let s = String(cell ?? '');
                if (typeof cell === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
                return '"' + s.replaceAll('"', '""') + '"';
              })
              .join(';'),
          )
          .join('\r\n'),
      'text/csv;charset=utf-8',
    );
    return;
  }
  const types = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const files = {};
  const add = (path, t) =>
    (files[path] = strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + t));
  // Apply display formats without changing the underlying numeric values.
  const mask = (n) => '#,##0' + (n ? '.' + '0'.repeat(n) : '');
  const numberFormats =
    '<numFmts count="2"><numFmt numFmtId="164" formatCode="' +
    mask(preferences.amount) +
    '"/><numFmt numFmtId="165" formatCode="' +
    mask(preferences.percent) +
    '"/></numFmts>';
  const sheets = [
    grid,
    [
      ['BankScope KZ', 'Об отчёте'],
      ...notes,
      ['Источник', source],
      ['Версия данных', version],
      ['Пустая ячейка', 'Нет значения или недостаточно данных для расчёта.'],
    ],
  ];
  const ct = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  add(
    '[Content_Types].xml',
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' +
      ct +
      'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' +
      ct +
      'styles+xml"/>' +
      sheets
        .map(
          (s, i) =>
            '<Override PartName="/xl/worksheets/sheet' +
            (i + 1) +
            '.xml" ContentType="' +
            ct +
            'worksheet+xml"/>',
        )
        .join('') +
      '</Types>',
  );
  const rel = (a) =>
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    a
      .map(
        ([path, t], i) =>
          '<Relationship Id="r' + i + '" Type="' + types + '/' + t + '" Target="' + path + '"/>',
      )
      .join('') +
    '</Relationships>';
  add('_rels/.rels', rel([['xl/workbook.xml', 'officeDocument']]));
  add(
    'xl/_rels/workbook.xml.rels',
    rel([
      ['worksheets/sheet1.xml', 'worksheet'],
      ['worksheets/sheet2.xml', 'worksheet'],
      ['styles.xml', 'styles'],
    ]),
  );
  add(
    'xl/workbook.xml',
    '<workbook xmlns="' +
      ns +
      '" xmlns:r="' +
      types +
      '"><sheets><sheet name="Данные" sheetId="1" r:id="r0"/><sheet name="Методика" sheetId="2" r:id="r1"/></sheets></workbook>',
  );
  add(
    'xl/styles.xml',
    '<styleSheet xmlns="' +
      ns +
      '">' +
      numberFormats +
      '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF20457B"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
  );
  sheets.forEach((s, i) =>
    add(
      'xl/worksheets/sheet' + (i + 1) + '.xml',
      '<worksheet xmlns="' +
        ns +
        '"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' +
        s[0]
          .map(
            (c, j) =>
              '<col min="' +
              (j + 1) +
              '" max="' +
              (j + 1) +
              '" width="' +
              (i
                ? j
                  ? 95
                  : 31
                : Math.max(
                    21,
                    Math.min(
                      52,
                      Math.max(
                        ...s.slice(0, 100).map((r) => (typeof r[j] === 'string' ? r[j].length : 0)),
                      ) + 6,
                    ),
                  )) +
              '" customWidth="1"/>',
          )
          .join('') +
        '</cols><sheetData>' +
        s
          .map(
            (r, y) =>
              '<row r="' +
              (y + 1) +
              '" ht="' +
              (y === 0 ? 28 : i ? (r[0] === 'Ограничение ответственности' ? 90 : 50) : 19) +
              '" customHeight="1">' +
              r
                .map((v, j) =>
                  v == null
                    ? ''
                    : '<c r="' +
                      col(j) +
                      (y + 1) +
                      '" s="' +
                      (!y ? 1 : i ? 2 : j < 2 ? 0 : grid[0][j].endsWith('%') ? 4 : 3) +
                      '" ' +
                      (typeof v === 'number'
                        ? 't="n"><v>' + v + '</v>'
                        : 't="inlineStr"><is><t>' + xml(v) + '</t></is>') +
                      '</c>',
                )
                .join('') +
              '</row>',
          )
          .join('') +
        '</sheetData>' +
        (!i ? '<autoFilter ref="A1:' + col(s[0].length - 1) + s.length + '"/>' : '') +
        '</worksheet>',
    ),
  );
  save(file + '.xlsx', zipSync(files), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
