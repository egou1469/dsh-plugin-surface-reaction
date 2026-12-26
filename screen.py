#!/usr/bin/env python3
"""Report electronic-energy ordering of exported screening tasks (do not start VASP)."""
import csv,json,re
from pathlib import Path
root=Path(__file__).resolve().parent
m=json.loads((root/'manifest.json').read_text())
if m.get('kind')!='relax':
    raise SystemExit('Use only in an adsorption screening job directory.')
def get(p):
    if not p.is_file():return ''
    with p.open('rb') as f:
        f.seek(max(0,p.stat().st_size-4000000));return f.read().decode('ascii',errors='replace')
def out(case):
    t=get(root/case/'OUTCAR')
    last=re.split(r'Iteration\s+\d+\s*\(\s*1\s*\)',t,flags=re.I)[-1]
    e=re.findall(r'energy\s*\(sigma\s*->\s*0\)\s*=\s*([-+0-9.Ee]+)',t)
    check=all(re.search(i,t,re.I) for i in [r'General timing and accounting informations? for this job',r'reached required accuracy\s*-\s*stopping structural energy minimisation'])
    check=check and re.search(r'aborting loop because EDIFF is reached',last,re.I) and (root/case/'CONTCAR').is_file()
    return case, ('converged' if check and e else 'unverified'), (float(e[-1]) if check and e else None)
ids=m['cases']
if not all(re.fullmatch(r'manual-000|ads-\d{3}',k) for k in ids):raise SystemExit('Invalid candidate directories.')
rows=sorted(map(out,ids),key=lambda r:r[2] if r[2] is not None else float('inf'))
with (root/'screening.csv').open('w',newline='') as f:
    w=csv.writer(f);w.writerow(['candidate','status','E_sigma0_eV']);w.writerows(rows)
print('Converged:',sum(r[2] is not None for r in rows),'/',len(rows))
print('Review comparable settings and use the UI to validate/match CONTCAR and rank; no global minimum is implied.')
