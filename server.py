#!/usr/bin/env python3
"""On your authorized Linux server. No network I/O or auto-submission."""
import argparse, datetime, hashlib, json, os, re, shutil, subprocess, sys, time
from pathlib import Path
root=Path(__file__).resolve().parent
def stop(msg): raise ValueError(msg)
def seq(p):
    return p.read_text().splitlines()[5].split()
PROTECTED=('OUTCAR','OSZICAR','CONTCAR','vasp.log','vasprun.xml','vaspout.h5','WAVECAR','CHGCAR','CHG','EIGENVAL','DOSCAR','PROCAR','XDATCAR','IBZKPT','REPORT','LOCPOT','ELFCAR')
FATAL=re.compile(r'ZBRENT:\s*fatal|BRMIX:\s*very serious|EDDDAV.*ZHEGV|internal error in subroutine|VERY BAD NEWS',re.I)
def now(): return datetime.datetime.now(datetime.timezone.utc).isoformat()
def digests(files):
    h=hashlib.sha256()
    for p in files:
        h.update(p.name.encode()+b'\0')
        with p.open('rb') as f:
            for b in iter(lambda:f.read(262144),b''):h.update(b)
        h.update(b'\0')
    return h.hexdigest()
def atomic(path,data):
    tmp=path.with_name(path.name+'.tmp');tmp.write_text(json.dumps(data,indent=2)+'\n',encoding='utf-8');os.replace(tmp,path)
def inspect_out(d,kind):
    if not (d/'OUTCAR').is_file():return False,'OUTCAR missing'
    with (d/'OUTCAR').open('rb') as f:
        f.seek(max(0,(d/'OUTCAR').stat().st_size-8_000_000));t=f.read().decode(errors='replace')
    if FATAL.search(t):return False,'Fatal diagnostic found; inspect OUTCAR and log'
    if not re.search(r'General timing and accounting informations? for this job',t,re.I):return False,'OUTCAR has no completion footer'
    if kind in ('relax','static'):
        latest=re.split(r'\bIteration\s+\d+\s*\(\s*1\s*\)',t,flags=re.I)[-1]
        if not re.search(r'aborting loop because EDIFF is reached',latest,re.I):return False,'Final electronic convergence unverified'
        if kind=='relax' and (not (d/'CONTCAR').is_file() or not (d/'CONTCAR').stat().st_size or not re.search(r'reached required accuracy\s*-\s*stopping structural energy minimisation',t,re.I)):return False,'Ionic convergence or CONTCAR unverified'
        if not re.search(r'energy\s*\(sigma\s*->\s*0\)\s*=\s*[-+0-9.Ee]+',t,re.I):return False,'Final electronic energy missing'
        return True,'Convergence signatures verified'
    return True,'Process output completed; science checks remain'
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('action',choices=['check','run','idpp'])
    parser.add_argument('case',nargs='?')
    policy=parser.add_mutually_exclusive_group()
    policy.add_argument('--reuse-complete',action='store_true')
    policy.add_argument('--archive-failed',action='store_true')
    args=parser.parse_args()
    mf=json.loads((root/'manifest.json').read_text())
    stages=mf['cases']; neb=mf['kind'] in ('neb','cineb')
    if any(not re.fullmatch(r'[a-z][a-z0-9-]{0,40}|\.',c) for c in stages): stop('Invalid manifest')
    # Optional standalone ASE IDPP refinement; never modify supplied endpoints.
    if args.action=='idpp':
        if not neb: stop('Use IDPP only in a reaction path export.')
        from ase.io import read, write
        from ase.mep.neb import idpp_interpolate
        import numpy as np
        leaves=sorted(p for p in root.iterdir() if p.is_dir() and re.fullmatch(r'\d{2}',p.name))
        if len(leaves)!=mf['images']+2: stop('Incomplete band')
        if any((p/'OUTCAR').exists() or (p/'OSZICAR').exists() for p in leaves): stop('Use IDPP before VASP on a fresh job copy.')
        images=[read(p/'POSCAR') for p in leaves]
        for img in images: img.pbc=tuple(i<mf.get('period',2) for i in range(3))
        # The exported band already follows the chosen common image of the endpoints.
        trial=[img.copy() for img in images]
        idpp_interpolate(trial, traj=None, log=str(root/'idpp.log'), fmax=0.08, steps=200, mic=mf.get('period',2)>0)
        for p,img in zip(leaves[1:-1],trial[1:-1]):
            if not np.isfinite(img.positions).all(): stop('IDPP produced non-finite coordinates.')
            from ase.data import covalent_radii
            dist=img.get_all_distances(mic=mf.get('period',2)>0)
            rr=covalent_radii[img.numbers]; ratios=dist/(rr[:,None]+rr[None,:]); np.fill_diagonal(ratios,np.inf)
            if ratios.min() < .64: stop('IDPP still contains a severe close contact in '+p.name)
        for p,img in zip(leaves[1:-1],trial[1:-1]):
            orig=p/'POSCAR.linear'
            if orig.exists(): stop('IDPP already applied; keep the original or make a fresh copy.')
        for p,img in zip(leaves[1:-1],trial[1:-1]):
            shutil.copyfile(p/'POSCAR',p/'POSCAR.linear')
            write(p/'POSCAR',img,format='vasp',direct=True,sort=False)
        print('Refined initial images only. Inspect the path; IDPP is not DFT/NEB convergence.')
        return
    if mf['kind']=='cineb' and args.action=='run': stop('Use python3 run_cineb.py, not the standard NEB runner.')
    if args.action=='run' and not args.case and stages!=['.']: stop('Specify a case from manifest.json.')
    if args.case and args.case not in stages: stop('Case not in manifest.json.')
    dirs=[root/(args.case or '.') ] if args.action=='run' or args.case else [root/c for c in stages]
    p=Path(os.environ.get('VASP_POTCAR',root/'POTCAR')).expanduser().resolve()
    if not p.is_file(): stop('Place your licensed POTCAR beside manifest.json, or set VASP_POTCAR.')
    pots=[]
    with p.open('rb') as f:
        for line in f:
            m=re.match(rb'^\s*VRHFIN\s*=\s*([A-Z][a-z]?)\s*:',line)
            if m: pots.append(m[1].decode())
    for d in dirs:
        if d.is_symlink(): stop('Case directory must not be a symlink.')
        pos=[d/f'{i:02}'/'POSCAR' for i in range(mf['images']+2)] if neb else [d/'POSCAR']
        if not pots or any(seq(x)!=pots for x in pos): stop('POTCAR element order does not match POSCAR.')
        if any(not (d/x).is_file() for x in ('INCAR','KPOINTS')): stop('Missing INCAR or KPOINTS.')
        if neb and mf.get('closeContact') and not all(q.parent.joinpath('POSCAR.linear').is_file() for q in pos[1:-1]):
            stop('Linear path has close contacts; use IDPP and inspect, or rebuild the path.')
        need=[]
        if mf['kind']=='delta': need=['WAVECAR']
        if mf['kind']=='bse' and d.name in ('02-diag','03-gw','04-bse'):
            need=['WAVECAR'] if d.name=='02-diag' else ['WAVECAR','WAVEDER']
        if args.action=='run' and any(not (d/f).is_file() for f in need):
            stop('Missing prerequisite in '+d.name+': '+', '.join(need))

    if args.action=='check':
        print('Input and POTCAR order checks passed. VASP was not started.')
        return
    exe=shutil.which(os.environ.get('VASP_BIN','vasp_std'))
    if not exe: stop('VASP executable not found. Set VASP_BIN or load the site module.')
    launch=os.environ.get('VASP_LAUNCHER','srun')
    if launch not in ('srun','mpirun','direct'): stop('Select srun, mpirun or direct.')
    if launch=='srun' and not os.environ.get('SLURM_JOB_ID'): stop('Use an existing Slurm allocation or your site job script.')
    if neb and launch=='direct': stop('NEB requires MPI ranks divisible by the number of images.')
    d=dirs[0]; targets=[d/f'{i:02}' for i in range(1,mf['images']+1)] if neb else [d]
    if neb and any((q/x).exists() for q in targets for x in ('OUTCAR','OSZICAR','CONTCAR')): stop('Existing output images found. Use a fresh copy.')
    receipt=d/'surface-run.json'
    kind=mf['kind']
    resume_supported=kind in ('relax','static')
    if (args.reuse_complete or args.archive_failed) and not resume_supported:
        stop('Reuse and archive are only available for independent relax/static candidates.')
    pp=d/'POTCAR'
    if pp.exists() and pp.resolve()!=p: stop('Case has a different POTCAR.')
    if not pp.exists(): pp.symlink_to(p)
    rank=os.environ.get('VASP_RANKS') or os.environ.get('SLURM_NTASKS')
    if neb or launch=='mpirun':
        if not rank or not rank.isdigit() or int(rank)<1: stop('Set VASP_RANKS or allocate with Slurm -n.')
        if neb and int(rank)%mf['images']: stop('Ranks must be divisible by number of images.')
    cmd=[exe] if launch=='direct' else [launch,'-n',rank,exe] if rank else [launch,exe]
    lock=d/'.surface-run.lock'
    try:lock.mkdir()
    except FileExistsError:stop('Candidate locked; check jobs before clearing a stale lock manually.')
    try:
        existing=[d/f for f in PROTECTED if (d/f).exists() or (d/f).is_symlink()] if resume_supported else [d/f for f in ('OUTCAR','OSZICAR','CONTCAR','vasp.log') if (d/f).exists()]
        # Include only essential current inputs; no automatic restart waves for independent jobs.
        inputs=[d/'POSCAR',d/'INCAR',d/'KPOINTS',p] if resume_supported else []
        signature=digests(inputs) if inputs else ''
        old=json.loads(receipt.read_text()) if receipt.is_file() else {}
        names=['OUTCAR','CONTCAR'] if kind=='relax' else ['OUTCAR']
        def completed_hash():
            return digests([d/n for n in names]) if all((d/n).is_file() for n in names) else ''
        ok=False
        if resume_supported and old.get('status')=='verified' and old.get('input_digest')==signature:
            ok=inspect_out(d,kind)[0] and old.get('output_digest')==completed_hash()
        if args.reuse_complete and ok:
            print('Same inputs and verified outputs; retained existing calculation.')
            return
        if existing:
            if not args.archive_failed:stop('Existing outputs detected. Keep them, use --reuse-complete for verified matching results, or explicitly archive a failed candidate.')
            # A previously verified job stays immutable; changed settings belong in a fresh case directory.
            if old.get('status')=='verified':stop('Previously verified output exists; keep it and use a new directory.')
            dest=d/f'archive-failed-{time.time_ns()}';dest.mkdir()
            for f in existing+([receipt] if receipt.exists() else []):f.rename(dest/f.name)
        state={'schema':'surface-run/1','case':d.name if stages!=['.'] else '.',
               'kind':kind,'status':'running','started_utc':now(),'input_digest':signature}
        atomic(receipt,state)
        try:
            with (d/'vasp.log').open('xb') as f:
                result=subprocess.run(cmd,cwd=d,stdout=f,stderr=subprocess.STDOUT,check=False)
            valid,why=inspect_out(d,kind) if result.returncode==0 else (False,'VASP returned '+str(result.returncode))
            state.update(status='verified' if resume_supported and valid else ('output_finished' if valid else 'unverified'),
                         reason=why,finished_utc=now(),exit_code=result.returncode,
                         output_digest=completed_hash() if resume_supported and valid else '')
            atomic(receipt,state)
            if not valid:stop(why+'; files were preserved.')
            print(why)
        except BaseException:
            if state['status']=='running':
                state.update(status='interrupted',finished_utc=now());atomic(receipt,state)
            raise
    finally:lock.rmdir()
if __name__=='__main__':
    try: main()
    except (OSError,ValueError,ImportError,RuntimeError,KeyError) as e:
        print('Surface Workbench: '+str(e),file=sys.stderr);sys.exit(2)
