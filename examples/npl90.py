"""Write monthly market NPL 90+ with coverage counts to CSV (Python 3)."""

import csv
import json
import sys
from pathlib import Path

SNAPSHOT = Path(__file__).resolve().parents[1] / "src" / "snapshot.json"


def monthly_npl(months):
    """Use the same banks for overdue loans and the loan portfolio."""
    for date, rows in sorted(months.items()):
        available = [row for row in rows if row[27]]
        matched = [r for r in available if r[9] is not None and r[21] is not None]
        portfolio = sum(r[9] for r in matched)
        overdue = sum(r[21] for r in matched)
        # CSV represents an unavailable ratio as an empty field and a real zero as 0.0.
        pct = 100 * overdue / portfolio if portfolio else None
        yield date, len(available), len(matched), pct


if __name__ == "__main__":
    with SNAPSHOT.open(encoding="utf-8") as source:
        snapshot = json.load(source)
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(["date", "banks_with_data", "banks_matched", "npl90_pct"])
    writer.writerows(monthly_npl(snapshot["months"]))
