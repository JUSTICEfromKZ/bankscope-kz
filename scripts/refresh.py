"""Append verified reporting dates from the National Bank of Kazakhstan."""
from __future__ import annotations

import argparse
from datetime import date, timedelta
from hashlib import sha256
from html.parser import HTMLParser
import io
import json
import math
import os
from pathlib import Path
import re
import subprocess
import tempfile
from urllib.parse import urljoin
import zipfile

import openpyxl

ROOT = Path(__file__).resolve().parents[1]
INDEX = "https://nationalbank.kz/ru/news/banks-performance"
FILE = "Сведения о финансовых показателях банков второго уровня.xlsx"
FORM = "сведения о собственном капитале, обязательствах и активах по банкам второго уровня"
COLUMNS = (26, 1, 2, 9, 10, 17, 18, 19, 20, 21, 22, 23, 24, 25, 11, 3, 5, 6, 4, 14)
RATIOS = (6, 8, 10, 12)
MAX_BYTES = 12_000_000


def require(condition, message):
    if not condition:
        raise ValueError(message)


def clean(value):
    return " ".join(str(value or "").split())


def next_date(day):
    return (date.fromisoformat(day) + timedelta(days=32)).replace(day=1).isoformat()


def get(url):
    require(re.fullmatch(re.escape(INDEX) + r"(?:/rubrics/\d+)?", url)
            or re.fullmatch(r"https://nationalbank\.kz/file/download/\d+", url), "Неизвестный адрес")
    return subprocess.run([
        "curl", "--proto", "=https", "--proto-redir", "=https", "--fail", "--silent",
        "--show-error", "--location", "--max-redirs", "3", "--connect-timeout", "15",
        "--max-time", "55", "--retry", "2", "--max-filesize", str(MAX_BYTES), url,
    ], check=True, stdout=subprocess.PIPE).stdout


class Links(HTMLParser):
    def __init__(self, page):
        super().__init__()
        self.href = None
        self.items = []
        self.feed(page.decode("utf8"))
        self.close()

    def handle_starttag(self, tag, attrs):
        if tag == "a":
            self.href = dict(attrs).get("href")
            self.parts = []

    def handle_data(self, data):
        if self.href:
            self.parts.append(data)

    def handle_endtag(self, tag):
        if tag == "a" and self.href:
            self.items.append((clean(" ".join(self.parts)).lower(), urljoin(INDEX, self.href)))
            self.href = None


def reports(since):
    """Follow annual tabs even when the download number or year changes."""
    root = Links(get(INDEX))
    tabs = {int(text): url for text, url in root.items
            if re.fullmatch("20[0-9]{2}", text) and re.fullmatch(re.escape(INDEX) + "/rubrics/[0-9]+", url)}
    year = int(since[:4])
    require(year in tabs, "Изменился список годовых разделов Нацбанка")
    for key in sorted(k for k in tabs if k >= year):
        items = Links(get(tabs[key])).items
        urls = {url for label, url in items if re.fullmatch(re.escape(FORM) + r"[_ ]*" + str(key), label)
                and re.fullmatch(r"https://nationalbank\.kz/file/download/\d+", url)}
        require(len(urls) == 1, f"Нет однозначной ссылки на отчёт за {key}")
        url = urls.pop()
        yield url, get(url)


def read_form(sheet, day, previous):
    """Check the 2026 layout before using any column positions."""
    rows = list(sheet.iter_rows(max_row=180, max_col=24, values_only=True))
    require(len(rows) >= 9, f"{day}: нет строк отчёта")
    title = clean(rows[1][0]).lower()
    require(FORM in title and date.fromisoformat(day).strftime("%d.%m.%Y") in title,
            f"{day}: заголовок не соответствует листу")
    require(any(re.search(r"тыс\.?\s*те[нң]ге", clean(v).lower()) for v in rows[2]),
            f"{day}: не подтверждены единицы измерения")
    for row, col, pattern in (
        (4, 1, "наименование банка"), (4, 2, "активы"), (4, 3, "ссудный портфель"),
        (7, 4, "обратное репо"), (6, 5, "свыше 7 дней"), (6, 7, "свыше 30 дней"),
        (6, 9, "свыше 90 дней"), (4, 11, "3 стадии"), (4, 13, "просроченной задолженности"),
        (4, 14, "провизии"), (4, 15, "обязательства"), (4, 16, "вклады"),
        (5, 16, "физических лиц"), (5, 17, "юридических лиц"), (4, 18, "собственный капитал"),
        (4, 19, "после уплаты подоходного налога"),
        (7, 6, "доля"), (7, 8, "доля"), (7, 10, "доля"), (6, 12, "доля"),
    ):
        require(pattern in clean(rows[row-1][col]).lower(), f"{day}: изменено поле «{pattern}»")
    end = next((i for i, row in enumerate(rows[7:], 7) if clean(row[1]).lower().rstrip(":") == "итого"), None)
    require(end is not None and end > 7, f"{day}: нет строки «Итого»")
    data, total = rows[7:end], rows[end]
    mapping = {clean(r[1]).casefold(): r[31] for r in previous}
    present = {clean(row[1]).casefold() for row in data}
    removed, added = mapping.keys() - present, present - mapping.keys()
    require(not (removed and added), f"{day}: проверьте изменение названий банков перед загрузкой")
    require(len(data) >= 0.8 * len(previous), f"{day}: неполный перечень банков")
    result, seen = [], set()
    for index, row in enumerate(data, 1):
        name = clean(row[1])
        require(row[0] == index and name and name[0].isalpha(), f"{day}: нарушен порядок банков")
        key = mapping.get(name.casefold(), name)
        require(key.casefold() not in seen, f"{day}: дубликат банка")
        seen.add(key.casefold())
        require(not any(x is not None and str(x).strip() for x in row[20:]), f"{day}: появились дополнительные столбцы")
        for col in range(2, 20):
            v = row[col]
            require(v is None or (type(v) in (float, int) and math.isfinite(v)), f"{day}: неверное число")
        require(all(row[c] is not None for c in (2, 15, 18)) and row[2] > 0
                and abs(row[2] - row[15] - row[18]) <= 2, f"{day}: не сходится баланс банка №{index}")
        for col in RATIOS:
            v, amount, loans = row[col], row[col - 1], row[3]
            if v is not None and not (v == 0 and amount is None):
                require(amount is not None and loans and 0 <= v <= 1 and abs(v - amount / loans) < 0.00011,
                        f"{day}: неверная доля в портфеле банка №{index}")
        item = [None] * 32
        for i, dest in enumerate(COLUMNS):
            item[dest] = row[i]
        item[0:2] = [day, name]
        item[27:] = [1, "МСФО", sheet.title.strip(), FILE, key]
        result.append(item)
    for col in range(2, 20):
        if col in RATIOS:
            continue
        actual = sum(row[col] or 0 for row in data)
        require(isinstance(total[col], (int, float)) and abs(actual - total[col]) <= (len(data)+1)/2,
                f"{day}: неверный итог столбца {col+1}")
    return result


def parse(content, since, previous):
    """Prefer the closing-entries sheet when the January date occurs twice."""
    require(len(content) <= MAX_BYTES, "Слишком большая книга")
    with zipfile.ZipFile(io.BytesIO(content)) as arc:
        require(sum(item.file_size for item in arc.infolist()) <= 80_000_000, "Слишком большой архив Excel")
    book = openpyxl.load_workbook(io.BytesIO(content), read_only=True, data_only=True, keep_links=False)
    try:
        sheets = {}
        for sheet in book:
            match = re.fullmatch(r"(01\.\d\d\.\d{4})( с зо)?", clean(sheet.title).lower())
            require(match, f"Неизвестный лист: {sheet.title!r}")
            day = date.fromisoformat("-".join(reversed(match[1].split(".")))).isoformat()
            priority = int(bool(match[2]))
            require(not priority or day.endswith("-01-01"), f"{day}: неизвестная корректировка")
            options = sheets.setdefault(day, {})
            require(priority not in options, f"{day}: два одинаковых листа")
            options[priority] = sheet
        require(sheets, "Книга не содержит отчётов")
        for day, options in sorted(sheets.items()):
            if day <= since:
                continue
            require(day == next_date(since), f"Пропущена дата {next_date(since)} перед {day}")
            require(day <= date.today().isoformat(), f"{day}: дата из будущего")
            previous = read_form(options[max(options)], day, previous)
            yield day, previous
            since = day
    finally:
        book.close()


def append(snapshot, sources):
    months = snapshot["months"]
    last = max(months)
    result = {}
    for url, content in sources:
        for day, records in parse(content, last, months[last]):
            result[day] = records
            months[day] = records
            snapshot.setdefault("updates", {})[day] = {
                "url": url, "sha256": sha256(content).hexdigest(), "sheet": records[0][29]
            }
            last = day
    if result:
        snapshot["version"] = sha256(encode(months)).hexdigest()[:12]
    return result


def encode(data):
    return json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()


def run(path, check=False):
    snapshot = json.loads(path.read_bytes())
    last = max(snapshot["months"])
    new = append(snapshot, reports(last))
    if not new:
        print(f"Нет новых дат после {last}. Файлы оставлены без изменений.")
        return
    print("Проверены даты", ", ".join(new))
    if not check:
        with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as target:
            target.write(encode(snapshot))
        os.chmod(target.name, 0o644)
        os.replace(target.name, path)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="Проверить без сохранения")
    args = parser.parse_args()
    run(ROOT / "src/snapshot.json", args.check)
