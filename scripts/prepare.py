"""Read only a supplied consolidated workbook. Preserve source precision, blanks, and provenance."""
import json,sys,datetime,hashlib
from pathlib import Path
import openpyxl
from collections import defaultdict
path=Path(sys.argv[1])
book=openpyxl.load_workbook(path,read_only=True,data_only=True)
ws=book['БВУ']
it=ws.iter_rows(values_only=True)
hdr=list(next(it))
print(hdr)
assert len(hdr)==32 and hdr[-1]=='lastname'
months=defaultdict(list)
seen=set()
for row in it:
    dt=row[0].date().isoformat()
    assert row[0].day==1 and (dt,row[-1]) not in seen
    assert row[27]==int(any(x is not None for x in row[2:26]))
    seen.add((dt,row[-1]))
    months[dt].append([dt,*row[1:]])
book.close()
dates=sorted(months)
latest=months[dates[-1]]
print(len(seen),len(months),len({n for d,n in seen}),dates[0],dates[-1])
print(sum(r[2] or 0 for r in latest),sum(r[9] or 0 for r in latest))
print([(r[31],r[2],r[5],r[6],r[9],r[14],r[21]) for r in latest])
print(sorted({n for d,n in seen}-{r[-1] for r in latest}))
out=Path(__file__).resolve().parent.parent/'src'/'snapshot.json'
out.write_text(json.dumps(dict(headers=hdr,months=months,file=path.name,version=hashlib.sha256(path.read_bytes()).hexdigest()[:12]),separators=(',',':'),ensure_ascii=False))
