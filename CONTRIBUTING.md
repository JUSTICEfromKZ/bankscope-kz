# Как внести вклад / Contributing

[Открыть Issue / Open an issue](https://github.com/JUSTICEfromKZ/bankscope-kz/issues/new) · [Сборка](README.md#сборка) · [Build and data guide](docs/usage.md)

## Ошибка в показателе

Укажите отчётную дату, банк или рынок, показатель и единицы измерения. Приведите фактическое и ожидаемое значения, ссылку на публичную форму Нацбанка, лист и строку. Для автономного отчёта добавьте последнюю доступную в нём дату. Не прикладывайте персональные данные, внутренние документы банков или ключи доступа.

## Изменение кода

1. Создайте ветку для одного изменения. Опишите, как воспроизвести проблему.
2. Для изменений расчётов добавьте проверку в `scripts/test.mjs`. Учитывайте разницу между пропуском и нулём, охват банков и смену формы отчётности.
3. Выполните `npm ci`, `npm test` и `npm run build` с Node.js 24. Для изменений загрузчика проверьте также `scripts/test_refresh.py` по инструкции в README.
4. В pull request укажите, что изменилось и какие проверки прошли. Для правок интерфейса приложите снимок экрана без личных данных. Не редактируйте `dist/index.html` вручную.

## Reporting a discrepancy

Include the reporting date, bank or market, metric, units, expected and observed values, and a public source link with the worksheet and row. If using the offline report, include its latest reporting date. Keep personal information, private workbooks and credentials out of public issues.

## Sending a change

Keep each pull request focused. For calculation changes, add a regression case in `scripts/test.mjs` and check coverage, missing values and reporting transitions. Run the [build and tests](docs/usage.md#build-and-test) and list the results in your pull request. For changes to the importer, also run `scripts/test_refresh.py`. Generate the HTML through the build script. For a UI change, a screenshot helps reviewers reproduce the result.
