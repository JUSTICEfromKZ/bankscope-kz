# Working with BankScope KZ

[Open the dashboard](https://justicefromkz.github.io/bankscope-kz/) · [Russian guide](../README.md) · [Data source](https://nationalbank.kz/ru/news/banks-performance/rubrics/2381)

BankScope KZ brings together monthly reports on Kazakhstan’s second-tier banks. The dashboard runs in Russian. To work offline, download [the standalone HTML file](https://raw.githubusercontent.com/JUSTICEfromKZ/bankscope-kz/main/dist/index.html) and open it in a browser. Each download retains its own data snapshot.

| Dashboard section | What you can do |
| --- | --- |
| Рынок | Pick a metric to see bank rankings and market trends. Open the information panel to inspect coverage and formulas. |
| Сравнение | Compare two to five banks over the same period. Changes in ratios are in percentage points. |
| Мой отчёт | Choose banks, dates and columns. Exports include every matching row, even when the preview stops at 100. |

## Reproduce a market indicator

From a checkout of this repository, run the following with Python 3. The [example](../examples/npl90.py) uses only the standard library and reads the bundled [snapshot](../src/snapshot.json).

```sh
python3 examples/npl90.py > npl90.csv
```

On 1 November 2026, 23 banks reported data. Only 22 reported both a loan portfolio and the amount more than 90 days overdue. Adding the unmatched portfolio to the denominator would depress the market ratio.

| Quantity | Value |
| --- | ---: |
| Loans more than 90 days overdue, thousand KZT | 1,865,990,289 |
| Loan portfolio of the same 22 banks, thousand KZT | 46,990,795,663 |
| Market NPL 90+, percent | 3.9710 |

For each reporting date, the script divides the first sum by the second and multiplies by 100. It leaves the percentage blank if the denominator is zero or no bank has both values. Keep both bank counts when comparing dates. Coverage can change even when the formula stays the same.

## Read the snapshot

`months` maps ISO reporting dates to arrays of bank rows. The `headers` array gives the original column names. These indices are zero-based.

| Index | Meaning |
| --- | --- |
| 0, 1 | Reporting date and bank name as recorded |
| 2, 3, 4 | Assets, liabilities and book equity in thousand KZT |
| 9, 21 | Loan portfolio and loans more than 90 days overdue in thousand KZT |
| 27 | Whether the row contains indicators (1 or 0) |
| 29, 30 | Source worksheet and workbook |
| 31 | Bank identity key used to link observations across name changes |

A JSON `null` means the value is missing. A reported zero is an observation. The portfolio series at index 9 starts in September 2009 and NPL 90+ starts in February 2013. Do not splice earlier loan figures into that series without reviewing the reporting definitions.

For reproducible analysis, record the Git commit alongside your export. The [refresh workflow](../.github/workflows/refresh.yml) checks the National Bank of Kazakhstan’s publications daily. When it appends a month, the snapshot records the source URL, sheet and workbook checksum under `updates`. Historical rows also carry source names. Verify important figures against the original publications.

## Build and test

Use Node.js 24 with npm. The snapshot is included in the repository.

```sh
npm ci
npm test
npm run build
npm start
```

Open [the local report](http://127.0.0.1:4173/). See [the calculation code](../src/data.js), [regression tests](../scripts/test.mjs) and [contribution guide](../CONTRIBUTING.md).
