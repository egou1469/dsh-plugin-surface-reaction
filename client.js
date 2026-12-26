window.__ModuleLoader__.load({id:'dsh-plugin-surface-reaction',factory:require=>{
const SURFACE_SERVER="#!/usr/bin/env python3\n\"\"\"On your authorized Linux server. No network I/O or auto-submission.\"\"\"\nimport argparse, datetime, hashlib, json, os, re, shutil, subprocess, sys, time\nfrom pathlib import Path\nroot=Path(__file__).resolve().parent\ndef stop(msg): raise ValueError(msg)\ndef seq(p):\n    return p.read_text().splitlines()[5].split()\nPROTECTED=('OUTCAR','OSZICAR','CONTCAR','vasp.log','vasprun.xml','vaspout.h5','WAVECAR','CHGCAR','CHG','EIGENVAL','DOSCAR','PROCAR','XDATCAR','IBZKPT','REPORT','LOCPOT','ELFCAR')\nFATAL=re.compile(r'ZBRENT:\\s*fatal|BRMIX:\\s*very serious|EDDDAV.*ZHEGV|internal error in subroutine|VERY BAD NEWS',re.I)\ndef now(): return datetime.datetime.now(datetime.timezone.utc).isoformat()\ndef digests(files):\n    h=hashlib.sha256()\n    for p in files:\n        h.update(p.name.encode()+b'\\0')\n        with p.open('rb') as f:\n            for b in iter(lambda:f.read(262144),b''):h.update(b)\n        h.update(b'\\0')\n    return h.hexdigest()\ndef atomic(path,data):\n    tmp=path.with_name(path.name+'.tmp');tmp.write_text(json.dumps(data,indent=2)+'\\n',encoding='utf-8');os.replace(tmp,path)\ndef inspect_out(d,kind):\n    if not (d/'OUTCAR').is_file():return False,'OUTCAR missing'\n    with (d/'OUTCAR').open('rb') as f:\n        f.seek(max(0,(d/'OUTCAR').stat().st_size-8_000_000));t=f.read().decode(errors='replace')\n    if FATAL.search(t):return False,'Fatal diagnostic found; inspect OUTCAR and log'\n    if not re.search(r'General timing and accounting informations? for this job',t,re.I):return False,'OUTCAR has no completion footer'\n    if kind in ('relax','static'):\n        latest=re.split(r'\\bIteration\\s+\\d+\\s*\\(\\s*1\\s*\\)',t,flags=re.I)[-1]\n        if not re.search(r'aborting loop because EDIFF is reached',latest,re.I):return False,'Final electronic convergence unverified'\n        if kind=='relax' and (not (d/'CONTCAR').is_file() or not (d/'CONTCAR').stat().st_size or not re.search(r'reached required accuracy\\s*-\\s*stopping structural energy minimisation',t,re.I)):return False,'Ionic convergence or CONTCAR unverified'\n        if not re.search(r'energy\\s*\\(sigma\\s*->\\s*0\\)\\s*=\\s*[-+0-9.Ee]+',t,re.I):return False,'Final electronic energy missing'\n        return True,'Convergence signatures verified'\n    return True,'Process output completed; science checks remain'\ndef main():\n    parser=argparse.ArgumentParser()\n    parser.add_argument('action',choices=['check','run','idpp'])\n    parser.add_argument('case',nargs='?')\n    policy=parser.add_mutually_exclusive_group()\n    policy.add_argument('--reuse-complete',action='store_true')\n    policy.add_argument('--archive-failed',action='store_true')\n    args=parser.parse_args()\n    mf=json.loads((root/'manifest.json').read_text())\n    stages=mf['cases']; neb=mf['kind'] in ('neb','cineb')\n    if any(not re.fullmatch(r'[a-z][a-z0-9-]{0,40}|\\.',c) for c in stages): stop('Invalid manifest')\n    # Optional standalone ASE IDPP refinement; never modify supplied endpoints.\n    if args.action=='idpp':\n        if not neb: stop('Use IDPP only in a reaction path export.')\n        from ase.io import read, write\n        from ase.mep.neb import idpp_interpolate\n        import numpy as np\n        leaves=sorted(p for p in root.iterdir() if p.is_dir() and re.fullmatch(r'\\d{2}',p.name))\n        if len(leaves)!=mf['images']+2: stop('Incomplete band')\n        if any((p/'OUTCAR').exists() or (p/'OSZICAR').exists() for p in leaves): stop('Use IDPP before VASP on a fresh job copy.')\n        images=[read(p/'POSCAR') for p in leaves]\n        for img in images: img.pbc=tuple(i<mf.get('period',2) for i in range(3))\n        # The exported band already follows the chosen common image of the endpoints.\n        trial=[img.copy() for img in images]\n        idpp_interpolate(trial, traj=None, log=str(root/'idpp.log'), fmax=0.08, steps=200, mic=mf.get('period',2)>0)\n        for p,img in zip(leaves[1:-1],trial[1:-1]):\n            if not np.isfinite(img.positions).all(): stop('IDPP produced non-finite coordinates.')\n            from ase.data import covalent_radii\n            dist=img.get_all_distances(mic=mf.get('period',2)>0)\n            rr=covalent_radii[img.numbers]; ratios=dist/(rr[:,None]+rr[None,:]); np.fill_diagonal(ratios,np.inf)\n            if ratios.min() < .64: stop('IDPP still contains a severe close contact in '+p.name)\n        for p,img in zip(leaves[1:-1],trial[1:-1]):\n            orig=p/'POSCAR.linear'\n            if orig.exists(): stop('IDPP already applied; keep the original or make a fresh copy.')\n        for p,img in zip(leaves[1:-1],trial[1:-1]):\n            shutil.copyfile(p/'POSCAR',p/'POSCAR.linear')\n            write(p/'POSCAR',img,format='vasp',direct=True,sort=False)\n        print('Refined initial images only. Inspect the path; IDPP is not DFT/NEB convergence.')\n        return\n    if mf['kind']=='cineb' and args.action=='run': stop('Use python3 run_cineb.py, not the standard NEB runner.')\n    if args.action=='run' and not args.case and stages!=['.']: stop('Specify a case from manifest.json.')\n    if args.case and args.case not in stages: stop('Case not in manifest.json.')\n    dirs=[root/(args.case or '.') ] if args.action=='run' or args.case else [root/c for c in stages]\n    p=Path(os.environ.get('VASP_POTCAR',root/'POTCAR')).expanduser().resolve()\n    if not p.is_file(): stop('Place your licensed POTCAR beside manifest.json, or set VASP_POTCAR.')\n    pots=[]\n    with p.open('rb') as f:\n        for line in f:\n            m=re.match(rb'^\\s*VRHFIN\\s*=\\s*([A-Z][a-z]?)\\s*:',line)\n            if m: pots.append(m[1].decode())\n    for d in dirs:\n        if d.is_symlink(): stop('Case directory must not be a symlink.')\n        pos=[d/f'{i:02}'/'POSCAR' for i in range(mf['images']+2)] if neb else [d/'POSCAR']\n        if not pots or any(seq(x)!=pots for x in pos): stop('POTCAR element order does not match POSCAR.')\n        if any(not (d/x).is_file() for x in ('INCAR','KPOINTS')): stop('Missing INCAR or KPOINTS.')\n        if neb and mf.get('closeContact') and not all(q.parent.joinpath('POSCAR.linear').is_file() for q in pos[1:-1]):\n            stop('Linear path has close contacts; use IDPP and inspect, or rebuild the path.')\n        need=[]\n        if mf['kind']=='delta': need=['WAVECAR']\n        if mf['kind']=='bse' and d.name in ('02-diag','03-gw','04-bse'):\n            need=['WAVECAR'] if d.name=='02-diag' else ['WAVECAR','WAVEDER']\n        if args.action=='run' and any(not (d/f).is_file() for f in need):\n            stop('Missing prerequisite in '+d.name+': '+', '.join(need))\n\n    if args.action=='check':\n        print('Input and POTCAR order checks passed. VASP was not started.')\n        return\n    exe=shutil.which(os.environ.get('VASP_BIN','vasp_std'))\n    if not exe: stop('VASP executable not found. Set VASP_BIN or load the site module.')\n    launch=os.environ.get('VASP_LAUNCHER','srun')\n    if launch not in ('srun','mpirun','direct'): stop('Select srun, mpirun or direct.')\n    if launch=='srun' and not os.environ.get('SLURM_JOB_ID'): stop('Use an existing Slurm allocation or your site job script.')\n    if neb and launch=='direct': stop('NEB requires MPI ranks divisible by the number of images.')\n    d=dirs[0]; targets=[d/f'{i:02}' for i in range(1,mf['images']+1)] if neb else [d]\n    if neb and any((q/x).exists() for q in targets for x in ('OUTCAR','OSZICAR','CONTCAR')): stop('Existing output images found. Use a fresh copy.')\n    receipt=d/'surface-run.json'\n    kind=mf['kind']\n    resume_supported=kind in ('relax','static')\n    if (args.reuse_complete or args.archive_failed) and not resume_supported:\n        stop('Reuse and archive are only available for independent relax/static candidates.')\n    pp=d/'POTCAR'\n    if pp.exists() and pp.resolve()!=p: stop('Case has a different POTCAR.')\n    if not pp.exists(): pp.symlink_to(p)\n    rank=os.environ.get('VASP_RANKS') or os.environ.get('SLURM_NTASKS')\n    if neb or launch=='mpirun':\n        if not rank or not rank.isdigit() or int(rank)<1: stop('Set VASP_RANKS or allocate with Slurm -n.')\n        if neb and int(rank)%mf['images']: stop('Ranks must be divisible by number of images.')\n    cmd=[exe] if launch=='direct' else [launch,'-n',rank,exe] if rank else [launch,exe]\n    lock=d/'.surface-run.lock'\n    try:lock.mkdir()\n    except FileExistsError:stop('Candidate locked; check jobs before clearing a stale lock manually.')\n    try:\n        existing=[d/f for f in PROTECTED if (d/f).exists() or (d/f).is_symlink()] if resume_supported else [d/f for f in ('OUTCAR','OSZICAR','CONTCAR','vasp.log') if (d/f).exists()]\n        # Include only essential current inputs; no automatic restart waves for independent jobs.\n        inputs=[d/'POSCAR',d/'INCAR',d/'KPOINTS',p] if resume_supported else []\n        signature=digests(inputs) if inputs else ''\n        old=json.loads(receipt.read_text()) if receipt.is_file() else {}\n        names=['OUTCAR','CONTCAR'] if kind=='relax' else ['OUTCAR']\n        def completed_hash():\n            return digests([d/n for n in names]) if all((d/n).is_file() for n in names) else ''\n        ok=False\n        if resume_supported and old.get('status')=='verified' and old.get('input_digest')==signature:\n            ok=inspect_out(d,kind)[0] and old.get('output_digest')==completed_hash()\n        if args.reuse_complete and ok:\n            print('Same inputs and verified outputs; retained existing calculation.')\n            return\n        if existing:\n            if not args.archive_failed:stop('Existing outputs detected. Keep them, use --reuse-complete for verified matching results, or explicitly archive a failed candidate.')\n            # A previously verified job stays immutable; changed settings belong in a fresh case directory.\n            if old.get('status')=='verified':stop('Previously verified output exists; keep it and use a new directory.')\n            dest=d/f'archive-failed-{time.time_ns()}';dest.mkdir()\n            for f in existing+([receipt] if receipt.exists() else []):f.rename(dest/f.name)\n        state={'schema':'surface-run/1','case':d.name if stages!=['.'] else '.',\n               'kind':kind,'status':'running','started_utc':now(),'input_digest':signature}\n        atomic(receipt,state)\n        try:\n            with (d/'vasp.log').open('xb') as f:\n                result=subprocess.run(cmd,cwd=d,stdout=f,stderr=subprocess.STDOUT,check=False)\n            valid,why=inspect_out(d,kind) if result.returncode==0 else (False,'VASP returned '+str(result.returncode))\n            state.update(status='verified' if resume_supported and valid else ('output_finished' if valid else 'unverified'),\n                         reason=why,finished_utc=now(),exit_code=result.returncode,\n                         output_digest=completed_hash() if resume_supported and valid else '')\n            atomic(receipt,state)\n            if not valid:stop(why+'; files were preserved.')\n            print(why)\n        except BaseException:\n            if state['status']=='running':\n                state.update(status='interrupted',finished_utc=now());atomic(receipt,state)\n            raise\n    finally:lock.rmdir()\nif __name__=='__main__':\n    try: main()\n    except (OSError,ValueError,ImportError,RuntimeError,KeyError) as e:\n        print('Surface Workbench: '+str(e),file=sys.stderr);sys.exit(2)\n";
const CINEB_SERVER="#!/usr/bin/env python3\n\"\"\"Two-stage ASE CI-NEB with calculator calls to licensed, locally installed VASP.\"\"\"\nfrom pathlib import Path\nimport argparse, hashlib, json, os, re, shutil, subprocess\nimport numpy as np\nfrom ase.constraints import FixAtoms\nfrom ase.calculators.calculator import Calculator, all_changes\nfrom ase.io import read, write\nfrom ase.mep import NEB\nfrom ase.optimize import FIRE\nfrom ase.data import covalent_radii\n\nROOT = Path(__file__).resolve().parent\n\ndef reach(images, pre, climb, k, steps, log, callback=None, restart=None):\n    neb = NEB(images, k=k, method='improvedtangent', climb=False, parallel=False, allow_shared_calculator=False)\n    opt = FIRE(neb, logfile=str(log/'pre-neb.log'), trajectory=str(log/'pre-neb.traj'), maxstep=.12)\n    if not opt.run(fmax=pre, steps=steps):\n        raise RuntimeError('Ordinary NEB pre-stage did not converge. Inspect pre-neb files; not starting climbing.')\n    if callback: callback('preconverged', neb)\n    neb.climb = True\n    opt = FIRE(neb, logfile=str(log/'climb.log'), trajectory=str(log/'climb.traj'), maxstep=.08)\n    if not opt.run(fmax=climb, steps=steps):\n        raise RuntimeError('Climbing stage did not converge. Inspect climb files; no TS candidate is certified.')\n    if callback: callback('cineb-converged', neb)\n    return neb\n\nclass VaspImage(Calculator):\n    implemented_properties = ['energy', 'free_energy', 'forces']\n    def __init__(self, work, cmd, inputs, pots):\n        super().__init__()\n        self.work, self.cmd = work, cmd\n        self.n = 0\n        work.mkdir()\n        for k in ['INCAR','KPOINTS']:\n            shutil.copyfile(inputs/k, work/k)\n        (work/'POTCAR').symlink_to(pots)\n\n    def calculate(self, atoms=None, properties=('energy','forces'), system_changes=all_changes):\n        super().calculate(atoms, properties, system_changes)\n        self.n += 1\n        work=self.work\n        for f in ('OUTCAR', 'OSZICAR', 'CONTCAR', 'vasprun.xml'):\n            (work/f).unlink(missing_ok=True)\n        write(work/'POSCAR', self.atoms, format='vasp', direct=True, sort=False)\n        with (work/'vasp.log').open('ab') as log:\n            log.write(f'\\n### Evaluation {self.n}\\n'.encode()); log.flush()\n            code=subprocess.run(self.cmd, cwd=work, stdout=log, stderr=subprocess.STDOUT, check=False)\n        if code.returncode:\n            raise RuntimeError(f'VASP error in {work.name}, evaluation {self.n}; see vasp.log.')\n        t=(work/'OUTCAR').read_text(errors='replace')\n        if not re.search(r'General timing and accounting informations? for this job',t,re.I) or not re.search(r'aborting loop because EDIFF is reached',t,re.I):\n            raise RuntimeError(f'Electronic convergence missing in {work.name}; inspect OUTCAR.')\n        frame=read(work/'OUTCAR', index=-1, format='vasp-out')\n        if not np.array_equal(frame.numbers,self.atoms.numbers):\n            raise RuntimeError('Atom ordering of the VASP output changed.')\n        force=np.asarray(frame.get_forces(apply_constraint=False))\n        ene=float(frame.get_potential_energy())\n        free=float(frame.get_potential_energy(force_consistent=True))\n        if not np.isfinite(force).all() or not np.isfinite([ene,free]).all():\n            raise RuntimeError('Non-finite forces or energy.')\n        # A smearing-dependent free energy is the functional consistent with ionic forces.\n        self.results={'energy':free,'free_energy':free,'forces':force}\n        self.zero=ene\n\ndef task_key(root, paths, m):\n    inputs=[paths[0].read_bytes(),paths[-1].read_bytes(),(root/'INCAR').read_bytes(),(root/'KPOINTS').read_bytes()]\n    nums=[len(paths)-1,int(m['period']),m['preForce'],m['climbForce'],m['spring'],m['steps']]\n    values=[format(float(x),'.14g').encode() for x in nums]\n    return hashlib.sha256(b'\\0'.join(inputs+values)).hexdigest()\n\ndef potential_order(path):\n    if not path.is_file():\n        raise RuntimeError('Provide licensed POTCAR in export root or set VASP_POTCAR.')\n    with path.open('rb') as f:\n        return [m[1].decode() for x in f if (m:=re.match(rb'^\\s*VRHFIN\\s*=\\s*([A-Z][a-z]?)\\s*:',x))]\n\ndef main():\n    args=argparse.ArgumentParser()\n    args.add_argument('--check',action='store_true')\n    opts=args.parse_args()\n    m=json.loads((ROOT/'manifest.json').read_text())\n    if m.get('kind')!='cineb' or m.get('engine')!='ase':raise RuntimeError('This package is not an ASE CI-NEB job.')\n    n=int(m['images']); period=int(m['period'])\n    paths=[ROOT/f'{i:02d}'/'POSCAR' for i in range(n+2)]\n    if task_key(ROOT,paths,m)!=m.get('runKey'):raise RuntimeError('Endpoints or CI-NEB inputs were edited after export. Re-export from the plugin. Interior IDPP is allowed.')\n    imgs=[read(p,format='vasp') for p in paths]\n    for img in imgs:\n        img.pbc=tuple(i<period for i in range(3))\n        if not np.array_equal(img.numbers,imgs[0].numbers) or not np.allclose(img.cell,imgs[0].cell,rtol=0,atol=1e-6):\n            raise RuntimeError('Cell or atom order differs between images.')\n        if any(not isinstance(c,FixAtoms) for c in img.constraints):\n            raise RuntimeError('This ASE CI-NEB template accepts only TTT/FFF atoms, not partially fixed directions.')\n    def fixed(a): return sorted(i for c in a.constraints for i in c.get_indices())\n    if any(fixed(a)!=fixed(imgs[0]) for a in imgs):\n        raise RuntimeError('Image constraints differ.')\n    ids=fixed(imgs[0])\n    if ids and any(not np.allclose(img.positions[ids],imgs[0].positions[ids],atol=1e-5,rtol=0) for img in imgs):\n        raise RuntimeError('Fixed atoms move along the path.')\n    pot=Path(os.environ.get('VASP_POTCAR',ROOT/'POTCAR')).expanduser().resolve()\n    if potential_order(pot)!=paths[0].read_text().splitlines()[5].split():\n        raise RuntimeError('POTCAR order differs from POSCAR.')\n    for i,img in enumerate(imgs):\n        r=covalent_radii[img.numbers]\n        q=img.get_all_distances(mic=period>0)/(r[:,None]+r[None,:])\n        np.fill_diagonal(q,np.inf)\n        if q.min()<.64:raise RuntimeError(f'Clashing image {i:02d}; apply IDPP or inspect endpoints and mapping.')\n    if opts.check:\n        print('CI-NEB preflight passed; no VASP run.')\n        return\n    exe=shutil.which(os.environ.get('VASP_BIN','vasp_std'))\n    launch=os.environ.get('VASP_LAUNCHER','srun')\n    if not exe or launch not in ('direct','srun','mpirun'):raise RuntimeError('Set VASP_BIN and a valid VASP_LAUNCHER.')\n    ranks=os.environ.get('VASP_RANKS') or os.environ.get('SLURM_NTASKS')\n    if launch=='srun' and not os.environ.get('SLURM_JOB_ID'):raise RuntimeError('srun requires an active allocation.')\n    if launch=='mpirun' and (not ranks or not ranks.isdigit() or int(ranks)<1):raise RuntimeError('Set VASP_RANKS.')\n    cmd=([exe] if launch=='direct' else ([launch,'-n',ranks,exe] if ranks else [launch,exe]))\n    out=ROOT/'cineb-results';out.mkdir()\n    for i,img in enumerate(imgs):img.calc=VaspImage(out/f'{i:02d}',cmd,ROOT,pot)\n    def save(phase,neb):\n        data={'schema':'surface-cineb/2','runKey':m['runKey'],'method':'ASE+VASP CI-NEB','status':phase,\n              'metric':'VASP TOTEN (force-consistent)','E':[float(x.get_potential_energy()) for x in imgs],\n              'image_e0':[float(x.calc.zero) for x in imgs],\n              'projectedFmax': float(np.linalg.norm(neb.get_forces().reshape((-1,3)),axis=1).max()),\n              'targetFmax':m['climbForce']}\n        data['highestInternal']=int(np.argmax(data['E'][1:-1]))+1\n        tmp=out/'cineb-result.tmp';tmp.write_text(json.dumps(data,indent=2));tmp.replace(out/'cineb-result.json')\n        for i,img in enumerate(imgs):write(out/f'{i:02d}'/'CONTCAR',img,format='vasp',direct=True,sort=False)\n        if phase=='cineb-converged':write(out/'TS-candidate.CONTCAR',imgs[data['highestInternal']],format='vasp',direct=True,sort=False)\n    reach(imgs,m['preForce'],m['climbForce'],m['spring'],m['steps'],out,save)\n    print('CI-NEB forces converged. Verify a single reaction-coordinate imaginary mode on the TS candidate.')\nif __name__=='__main__':\n    main()\n";
const SCREEN_SERVER="#!/usr/bin/env python3\n\"\"\"Report electronic-energy ordering of exported screening tasks (do not start VASP).\"\"\"\nimport csv,json,re\nfrom pathlib import Path\nroot=Path(__file__).resolve().parent\nm=json.loads((root/'manifest.json').read_text())\nif m.get('kind')!='relax':\n    raise SystemExit('Use only in an adsorption screening job directory.')\ndef get(p):\n    if not p.is_file():return ''\n    with p.open('rb') as f:\n        f.seek(max(0,p.stat().st_size-4000000));return f.read().decode('ascii',errors='replace')\ndef out(case):\n    t=get(root/case/'OUTCAR')\n    last=re.split(r'Iteration\\s+\\d+\\s*\\(\\s*1\\s*\\)',t,flags=re.I)[-1]\n    e=re.findall(r'energy\\s*\\(sigma\\s*->\\s*0\\)\\s*=\\s*([-+0-9.Ee]+)',t)\n    check=all(re.search(i,t,re.I) for i in [r'General timing and accounting informations? for this job',r'reached required accuracy\\s*-\\s*stopping structural energy minimisation'])\n    check=check and re.search(r'aborting loop because EDIFF is reached',last,re.I) and (root/case/'CONTCAR').is_file()\n    return case, ('converged' if check and e else 'unverified'), (float(e[-1]) if check and e else None)\nids=m['cases']\nif not all(re.fullmatch(r'manual-000|ads-\\d{3}',k) for k in ids):raise SystemExit('Invalid candidate directories.')\nrows=sorted(map(out,ids),key=lambda r:r[2] if r[2] is not None else float('inf'))\nwith (root/'screening.csv').open('w',newline='') as f:\n    w=csv.writer(f);w.writerow(['candidate','status','E_sigma0_eV']);w.writerows(rows)\nprint('Converged:',sum(r[2] is not None for r in rows),'/',len(rows))\nprint('Review comparable settings and use the UI to validate/match CONTCAR and rank; no global minimum is implied.')\n";
const CALC_GUIDE={"refs": {"ads": ["官方实现", "pymatgen：表面位点枚举", "https://pymatgen.org/pymatgen.core.html#pymatgen.core.adsorption.AdsorbateSiteFinder"], "vesta": ["软件文档", "VESTA：元素对与距离成键", "https://www.jp-minerals.org/vesta/en/doc/VESTAch8.html"], "dip": ["论文", "Bengtsson (1999)：周期表面超胞的偶极修正", "https://doi.org/10.1103/PhysRevB.59.12301"], "defect": ["综述", "Freysoldt 等 (2014)：缺陷超胞与有限尺寸效应", "https://doi.org/10.1103/RevModPhys.86.253"], "opt": ["官方文档", "VASP：结构优化", "https://vasp.at/wiki/Structure_optimization"], "scf": ["官方文档", "VASP：电子收敛故障排除", "https://vasp.at/wiki/Troubleshooting_electronic_convergence"], "issues": ["官方文档", "VASP：按版本查 Known issues", "https://vasp.at/wiki/Known_issues"], "phon": ["官方文档", "VASP：有限差分频率", "https://vasp.at/wiki/Phonons_from_finite_differences"], "thermo": ["官方文档", "ASE：谐振、理想气体、受阻平移/转动热力学", "https://docs.ase-lib.org/ase/thermochemistry/thermochemistry.html"], "grimme": ["论文", "Grimme (2012)：低频热力学近似，不等于插件截断算法", "https://doi.org/10.1002/chem.201200497"], "ci": ["论文", "Henkelman、Uberuaga、Jónsson (2000)：CI-NEB", "https://doi.org/10.1063/1.1329672"], "idpp": ["论文", "Smidstrup 等 (2014)：IDPP 初猜", "https://doi.org/10.1063/1.4878664"], "ase": ["官方文档", "ASE：NEB、climb 与插值", "https://docs.ase-lib.org/ase/neb.html"], "lclimb": ["官方答复", "VASP：原版与 VTST 的 LCLIMB 区别", "https://vasp.at/forum/viewtopic.php?t=20576"], "ts": ["官方教程", "VASP：过渡态振动与自由能验证", "https://vasp.at/tutorials/latest/transition_states/part2/"], "lopt": ["官方文档", "VASP：LOPTICS 线性光学", "https://vasp.at/wiki/LOPTICS"], "exc": ["综述", "Onida、Reining、Rubio (2002)：电子激发、TDDFT 与 GW/BSE", "https://doi.org/10.1103/RevModPhys.74.601"], "ds": ["官方文档", "VASP：ΔSCF、受限占据及态重排", "https://vasp.at/wiki/Delta_self-consistent_field"], "bse": ["官方文档", "VASP：GW/BSE 与中间文件", "https://vasp.at/wiki/Bethe-Salpeter-equations_calculations"], "oct": ["官方教程", "Octopus 17：实时传播光谱", "https://www.octopus-code.org/17/tutorial/response/optical_spectra_from_time-propagation.html"], "che": ["论文", "Nørskov 等 (2004)：计算氢电极 CHE", "https://doi.org/10.1021/jp047349j"], "formats": ["官方文档", "VASP：POSCAR、元素行与约束", "https://vasp.at/wiki/POSCAR"], "kp": ["官方文档", "VASP：KPOINTS 网格与线模式", "https://vasp.at/wiki/KPOINTS"], "restart": ["官方文档", "VASP：ISTART 与 WAVECAR", "https://vasp.at/wiki/ISTART"], "slurm": ["官方文档", "Slurm：sbatch 与资源参数", "https://slurm.schedmd.com/sbatch.html"], "array": ["官方文档", "Slurm：任务数组与并行上限", "https://slurm.schedmd.com/job_array.html"], "zforum": ["VASP 开发者答复", "ZBRENT 与未收敛电子力：La–FAU 个案", "https://vasp.at/forum/viewtopic.php?p=33333"], "zhegv": ["VASP 开发者答复", "EDDDAV/ZHEGV 与算法、展宽及并行排查：个案", "https://vasp.at/forum/viewtopic.php?t=19771"], "siteforum": ["国际开发者社区", "Materials Science Community Discourse：位点分类与三角网格限制", "https://matsci.org/t/adsorbatesitefinder-list-all-possible-adsorbate-sites/3870/5"], "asegit": ["国际开发者社区", "ASE GitLab：improvedtangent 与图像聚集", "https://gitlab.com/ase/ase/-/merge_requests/3952"], "atomate": ["开源工作流", "atomate2：分离结构优化与静态计算", "https://github.com/materialsproject/atomate2/blob/main/src/atomate2/vasp/flows/core.py"], "aiida": ["开源工作流", "AiiDA-VASP：作业和数据溯源设计", "https://github.com/aiida-vasp/aiida-vasp"], "custodian": ["开源工作流", "Custodian：VASP 错误处理与作业管理", "https://github.com/materialsproject/custodian/blob/master/src/custodian/vasp/handlers.py"], "dock": ["方法论文", "DockOnSurf：柔性分子在表面的构型筛选", "https://doi.org/10.1021/acs.jcim.1c00256"], "bseprec": ["官方文档", "VASP：GW 准粒子计算收敛与实现", "https://vasp.at/wiki/Practical_guide_to_GW_calculations"]}, "sections": [{"id": "search", "label": "01 · 结构搜索", "title": "从手建模型生成值得计算的候选", "input": "洁净薄片 + 分子 XYZ，或已含吸附物的 POSCAR/CONTCAR。明确晶面、终止、覆盖度、缺陷、电荷、自旋。体相或分子可用局部扰动或手工候选。", "steps": [["整理晶胞与编号", "薄片通常以 c 为真空方向。先在三维界面核对上下表面、真空、固定层和元素行。分子跨周期边界先拼回同一个周期像，再用 POSCAR 的原子顺序指定分子；XYZ 插入后重排，重新核对原子号。"], ["定义构型空间", "依次选锚点、顶/桥/空穴位、方位和倾角。5-HMF 可把不同 O 当独立锚点，也要考虑平躺和多齿构型；缺陷位用实际坐标。解离、吸附物重构、表面重构不是刚体旋转采样，另建候选。 柔性分子应单独补分子构象，不要期待当前刚体枚举实现 DockOnSurf 的全套搜索。"], ["几何筛一轮", "抽查短接触、分子是否碰镜像、是否重复取向。VESTA 式几何键不等于化学键或键级。先用少量差异大的结构试算，别只算几何上距离最近的一种。"], ["用统一设置批量优化", "比较同一晶面、覆盖度和化学态时，固定晶胞、赝势、泛函、色散、自旋、k 网格、真空、功能层与收敛标准。确认资源后再上数组作业。"]], "accept": "候选位点、锚点及约束可追溯；几何枚举不能证明全局最低。", "cmd": ["python3 run_surface.py check", "sbatch submit-array.slurm", "python3 screen_results.py"], "refs": ["ads", "vesta", "dip", "defect", "array", "dock"], "issues": [["原子散开 / 分子被切两半", "用分数坐标识别切开分子的边界，将分子整体拼回一个周期像，别逐原子直接 wrap。复核键长和编号再导出。", "formats"], ["零候选 / 严重短接触 / 构型重复", "确认分子序号、表面方向和锚点，改变起始高度或补真实构型。短接触先修结构，不靠放宽判据硬跑。", "ads", "siteforum"], ["改变真空、超胞或缺陷浓度后排序变化", "分别验证横向覆盖度、表面层数与周期镜像。非对称 slab 评估垂直偶极修正；荷电缺陷有限尺寸处理单独验证，不照搬另一体系真空数值。", "dip", "defect"]]}, {"id": "rank", "label": "02 · 收敛结构与自由能", "title": "先验收结构，再比较电子能与自由能", "input": "每个候选同一次作业的 OUTCAR + CONTCAR，及对应频率 OUTCAR。绝对吸附自由能另需洁净表面自由能和所选状态吸附物的化学势。", "steps": [["核对电子与离子两种收敛", "看 OUTCAR、OSZICAR 最后离子步和约束。程序正常结束或跑完 NSW 不等于收敛；用负 EDIFFG 时，看自由原子的残余力。回传最后构型而不是初始输入。"], ["检查可比性后比较 E", "同一组成、覆盖度、电荷、赝势、泛函、晶胞及 k 点再直接比较 E(σ→0)。如果几个构型差值很小，对它们用同一精细设置补静态检查。不同组成或电子数要定义参考反应，不直接减总能。 第二页可导出统一静态单点；上传后选择相应能量口径。静态末帧必须与配对的收敛几何匹配；不能把未完成静态单点的构型以优化能量补进同一排行榜。"], ["从 CONTCAR 导出频率", "用同温度、活动原子范围和低频方案比较。活动原子至少包括吸附物及参与反应的表面原子；核对差分位移和电子精度。局部 Hessian 并不等于完整的声子自由能。 当前低频下限作用在正频率的热熵对数项，保留原频率的 ZPE；显著虚频阈值应单独解释，不用调大该值掩盖不稳定模式。"], ["选择正确的参考态", "报告 E + F_vib 或吸附 ΔG，不能混用。ΔG_ads = G(slab+ads) − G(洁净 slab) − μ(吸附物)。气相 μ 有标准压力及平动、转动项；溶液 μ 有浓度/溶剂参照。不要只给 ZPE 就称绝对吸附自由能。"]], "accept": "分别报告本轮最低 E 与最低 E + F_vib、算过多少候选、值是否超过数值误差。低于误差则报告近简并。", "cmd": ["python3 run_surface.py check", "python3 run_surface.py run", "tail -n 30 OSZICAR"], "refs": ["opt", "scf", "phon", "thermo", "grimme", "atomate", "custodian"], "issues": [["BRMIX / 达到 NELM / SCF 振荡", "依次查短接触、POTCAR、展宽/占据、初始自旋、WAVECAR/CHGCAR 是否兼容。用干净的小规模单点定位；不要仅增加 NELM 或放松收敛阈值。", "scf", "restart"], ["ZBRENT / 离子步过大", "先看失败前几步的几何和力，排查噪声 SCF、约束与短接触。用可靠几何重启，必要时试更稳健的离子优化或更小步长，再验收残余力。", "opt", "scf", "zforum"], ["CONTCAR 与 OUTCAR 不匹配", "不要混用重启前后或不同候选的文件。按候选目录成对回传；OUTCAR 没最后坐标时要人工确认来源。", "opt", "formats"], ["显著虚频 / 低频改变排序", "看虚频振型，复优化；检查差分步长、电子精度和活动区对频率的影响。报告低频敏感性，不自动删除异常模；插件低频截断不等同于 Grimme 的准谐振方案。", "phon", "thermo", "grimme"], ["EDDDAV / ZHEGV / 对角化失败", "先排除畸形晶胞、重叠原子、错用重启文件，再核对资源、编译和 VASP 已知问题。没有一个 ALGO 能普遍修复。", "scf", "issues", "zhegv"], ["静态单点被拒绝 / 混排风险", "先核对 OUTCAR 是否来自相同候选、NSW=0、电子步收敛，最后坐标和 CONTCAR 一致。不同物理设置或能量口径各列一张表。", "atomate", "opt"]]}, {"id": "path", "label": "03 · CI-NEB 与过渡态", "title": "定义基元步，先收敛路径，再验收鞍点", "input": "同组成、晶胞、原子顺序及约束的已优化初末态。当前 ASE+VASP 模板要求整个原子 TTT 或 FFF；不导出混合方向约束。", "steps": [["明确终态与原子映射", "一次只做一个基元反应。脱出的 H 也必须出现在末态，放到明确表面位点或受体。逐一核对同元素原子映射及冻结层坐标。"], ["逐帧检查路径初猜", "观察成键/断键、周期穿越、短接触，必要时用 IDPP 改善初猜。若端点错了先整理端点；复杂反应可拆步或试多个初猜。"], ["先普通 NEB，再攀爬图像", "运行 --check。ASE 普通 NEB 预收敛后才开启 climb，再达到更严格的投影力目标。VASP 在该模板中只算单帧能量/力，不额外加 IMAGES 或 LCLIMB。 1.3.0 将端点、物理输入和路径参数写入作业指纹；不要在服务器手改端点、INCAR、KPOINTS 或清单参数后混用旧项目。允许 IDPP 只动中间图像。"], ["读取能垒并验证 TS", "导入 cineb-result.json，检查正、逆势垒和最高内部图像。用 TS-candidate.CONTCAR 做振动，核对一个与基元步相符的显著虚频，最好用 IRC 或沿模式正负方向回到两端。"]], "accept": "报告投影力阈值、图片数、初末态和能量口径。插件 CI-NEB 的能垒来自力一致的 VASP TOTEN，不能写成已经含振动修正的 ΔG‡。", "cmd": ["python3 run_surface.py idpp", "python3 run_cineb.py --check", "sbatch submit-cineb.slurm"], "refs": ["ci", "idpp", "ase", "lclimb", "ts", "aiida"], "issues": [["LCLIMB 无效 / 原版 VASP 提示不支持", "先确定是谁做 climbing。本插件由 ASE 控制，VASP 只做单点，不需要 VTST。不要给该 VASP INCAR 再加 LCLIMB/IMAGES。", "ase", "lclimb"], ["图像重叠 / 原子跨盒 / 固定层移动", "先修端点原子映射、冻结层和周期像。不换反应机理的前提下可做 IDPP；不能靠增加图像数掩盖不合理路径。", "idpp"], ["预收敛失败 / 攀爬图像跳动", "查出问题的图像、电子 SCF 与瓶颈配位；检查端点收敛，重新采样并比较更合理的初猜和图像数。不能跳过预收敛直接接受最高能图像。", "ci", "ase", "asegit"], ["最高内部点低于端点 / 多重虚频", "核对参考能与终态；若有稳定中间体拆成两步。多个显著虚频不是确认的一阶鞍点，须看振型、扩足活动区并修正路径。", "ci", "ts"], ["CI-NEB 报告无法回读 / 作业指纹不一致", "确认当前项目两端点、图像数、周期性、VASP 设置、预收敛力与攀爬力、弹簧常数和步数均来自同一次导出。旧版报告未带校验标识，可按外部逐图像能量回读，只标记为估计。", "aiida", "ase"]]}, {"id": "energy", "label": "04 · 催化能态", "title": "按目标区分吸收、激发态、热活化与电位", "input": "确定要算的是光谱、垂直电子激发、激发态弛豫、热催化 ΔG‡，还是电位下反应自由能。它们不共享同一个能量定义。", "steps": [["独立粒子吸收 LOPTICS", "先确定基态占据收敛，做空带数、k 网格和展宽敏感性。读取介电函数或吸收谱；二维薄片用一致真空且注意三维归一化随真空改变。谱峰不等于反应势垒。"], ["激子与谱线 GW+BSE", "基态 → 虚轨道及跃迁矩阵元 → GW 准粒子及屏蔽 → BSE。按安装版本传递 WAVECAR/WAVEDER 和屏蔽数据；分别收敛空带数、响应截断、带窗和 k 网格。"], ["受限占据 ΔSCF", "用一致 CPU/k 点设置和同一体系基态 WAVECAR；人工选择起始/目标带。看占据和轨道特征，不只看带编号。经过受限态几何优化后，提供 E_g(R_g)、E_x(R_g)、E_x(R_x)、E_g(R_x)，分别算垂直吸收、电子 ZPL 近似、垂直发射；振动修正另算。"], ["Octopus 实时 TDDFT 光谱", "此模板适用明确的非周期中性分子/团簇。先基态，再用同空间网格和合适的弱扰动传播；检查时间步、传播总时长、盒子大小和不同偏振。不能把周期 slab 直接截成未处理团簇。"], ["热催化自由能", "使用基态路径，从一致的初态和 TS 组合 ΔG‡ = G_TS − G_IS。检查温度、参考态、频率和活性区域。在适用的约束/标准态下才可比较反应或活化自由能。"], ["电催化 CHE", "写出平衡的质子/电子计量和参考电极。此工具规定 n>0 为消耗 H⁺/e⁻ 对；相同 pH 的 RHE 与 SHE 标尺不同，不重复修正 pH。CHE 给反应热力学，不能直接给恒电位动力学或电子转移势垒。 本插件对成对消耗 n(H⁺+e⁻) 的基元步，以标准参考能为基准，在 SHE 标尺下修正 +n[U+(kBT/e)ln(10)·pH]（按 eV/基元步写电位项）；采用同 pH 的 RHE 时使用 +nU_RHE，不重复计 pH。"]], "accept": "每张结果图注明方法、输入模型、能量定义/单位、收敛性和参考态。VASP/Octopus 版本或物理问题不满足模板假设时，使用验证过的自定义任务。", "cmd": ["python3 run_surface.py check", "octopus", "oct-propagation_spectrum"], "refs": ["lopt", "exc", "bse", "ds", "oct", "thermo", "che", "bseprec"], "issues": [["ΔSCF 不收敛 / 跃迁态跳到另一条带", "查并行补齐后的 NBANDS、实际 k 点数、FERWE 等占据数组及 WAVECAR 的几何/设置；再用带投影或差分电荷确认电子确在目标态。注意 VASP 某些旧版本的 LDIAG 与 ALGO 历史问题。", "ds", "issues"], ["GW/BSE 缺 WAVEDER / WFULL / 内存不够", "先确定失败阶段，核对各步的晶胞、网格、NBANDS 和安装版本需要的中间文件。不要跳过失败阶段用不匹配数据；资源优化后仍要做带窗、屏蔽和 k 网格收敛。", "bse", "exc"], ["LOPTICS/TDDFT 出尖峰、谱线漂移或偏振不对", "LOPTICS 分开测试 k 网格、空带和 CSHIFT；实时 TDDFT 分开测试盒子、时间步、传播时间、偏振和弱扰动线性区。别把任何数值展宽都解释为实验寿命。", "lopt", "oct"], ["CHE 电位方向反了 / pH 被计算两次", "先写明 n 对应消耗还是生成质子电子对。把所有值放在同一个电极标尺与温度，RHE 下不重复加成对质子电子交换的显式 pH 项。", "che"], ["热催化 ΔG‡ 为负或对温度极敏感", "核对 TS、起点和参考态是否属于同一步并使用同一计量；检查振动和参考相熵，不把近似异常直接当作无势垒。", "ts", "thermo"]]}, {"id": "custom", "label": "05 · 自定义任务", "title": "在保留自定义物理设置的前提下安全上机", "input": "你自己的 INCAR、POSCAR、KPOINTS 或 KSPACING、需要的文本文件和 Slurm 配额。在服务器单独放授权 POTCAR 与匹配的重启文件。", "steps": [["检查几何与赝势", "核对 POSCAR 元素顺序、数量、约束和 POTCAR 匹配；检查是否有磁性设定、DFT+U 元素列表、自旋/SOC 和偶极/溶剂模型的版本要求。插件只维护语法与打包边界，不保证物理有效。"], ["选择正确的 k 点方式", "KPOINTS 和 KSPACING 二选一；同一体系的自洽采样与 line-mode 能带路径不是同一任务。若用已有电荷或波函数，确认是同一任务需要的版本、晶胞和设置。"], ["提交前看 Slurm 脚本", "先小作业检查 VASP_BIN、模块、账号、分区、MPI ranks/CPU/GPU 配额和工作路径，脚本需按服务器调整。数组任务各写独立目录；不要在登录节点跑长作业。"], ["检查输出并保留原始文件", "核对 Slurm 日志、VASP 版本、INCAR 实际设置、OSZICAR 与 OUTCAR；正常退出不是收敛证明。修改变量后用新目录，保留原始参数、结果和失败日志便于复现。 批量优化/静态任务写 surface-run.json。以后仅当当前输入与已验证的原始输出均一致时，--reuse-complete 才跳过；--archive-failed 先保存既有失败输出再运行，不自动改物理参数。"]], "accept": "输入、资源和前置文件可追溯；确认结果对应正确的物理方法。自定义模板不会替你修订模型、运行多图像分支或自动补 POTCAR。", "cmd": ["sbatch --test-only submit.slurm", "sbatch submit.slurm", "sacct -j JOBID --format=JobID,State,ExitCode,MaxRSS,Elapsed"], "refs": ["formats", "kp", "restart", "slurm", "array", "issues", "custodian"], "issues": [["POTCAR 元素/顺序不匹配 / POSCAR 格式错误", "按 POSCAR 元素行逐一核对授权的势。重排行时同步检查原子数、坐标组、MAGMOM 和约束。不能只改标题来消除报错。", "formats"], ["WAVECAR / CHGCAR 无法读、版本或网格不兼容", "回查前置计算的晶胞、k 网格、电子结构设置和对应标签。可重新生成兼容文件；如果是普通 SCF 而不要求旧电荷，可在新目录合法冷启动，不能把 NSCF 不依赖前置数据当成同一方法。", "restart", "kp"], ["Slurm PENDING / OOM / TIMEOUT", "先看实际状态和原因。PENDING 常是资源/优先级或账户条件，OOM/TIMEOUT 分别查峰值内存和运行时间。一次只改相关资源；若改 k 网格/带数来减内存，要重新证实科学收敛。", "slurm", "array"], ["运行目录已有输出 / 作业锁 / 算完但没有验证", "查看 surface-run.json 与调度器状态。先确认没有作业仍在写文件；不要删正在运行的锁。只有已经验证且输入输出一致的计算才能直接复用。", "custodian", "slurm"]]}], "alternatives": {"BRMIX / 达到 NELM / SCF 振荡": [["方案 A · 冷启动做对照", "结构正常但怀疑续算文件时，在新目录用同物理设置、合适的冷启动重新做单点；对比不同初始自旋或占据。"], ["方案 B · 针对性调整", "冷启动仍振荡时，按材料金属/绝缘行为和实际场景检查展宽及混合方案；逐项调整并比较最后占据、能量和力。"], ["验收", "最后电子步不再撞 NELM，物理态正确，返算时未依赖过松阈值。"]], "ZBRENT / 离子步过大": [["方案 A · 修几何/约束", "最近一次几何明显异常时，退回可靠结构，修复短接触和冻结设置。"], ["方案 B · 先稳住电子，再调离子步", "几何合理但力波动时，先做严格 SCF，再按离子优化文档比较更稳健的优化器或较小步长。"], ["方案 C · 核对版本缺陷", "VASP 开发者曾指出特定 Brent 区间错误在 6.6 修复；现象相符时用较新受支持版本的小任务对照，仍需核验电子力。"], ["验收", "能稳定到达目标力阈值，OUTCAR 最后一帧与 CONTCAR 对应。"]], "显著虚频 / 低频改变排序": [["方案 A · 沿振型调整后再优化", "显著负模对应真实滑移、转动或成断键时，沿模式适当移动后重新优化，必要时扩大活动区域。"], ["方案 B · 做数值与近似敏感性检查", "极低模式或数值可疑时，分别测试位移大小、活动区和更严格电子精度；热力学比较同时报告低频处理敏感性。"]], "图像重叠 / 原子跨盒 / 固定层移动": [["方案 A · 修映射", "端点本身存在原子对错、固定层不一致或同一分子跨周期不连续时，先修两个端点。"], ["方案 B · 改初猜", "若端点可靠而线性插值碰撞，用 IDPP 或手工构建中间图像，并逐帧检查。"], ["验收", "初猜无严重短接触，反应基元过程和约束连续。"]], "ΔSCF 不收敛 / 跃迁态跳到另一条带": [["方案 A · 修输入依赖", "NBANDS 或占据列表不匹配时，用实际并行设置的基态波函数和带数重建占据约束。"], ["方案 B · 改态跟踪策略", "态交叉、近简并或受旧版 LDIAG 影响时，先验证版本与算法，跟踪轨道和占据；不能持续追踪时不要解释为同一激发面。"]], "GW/BSE 缺 WAVEDER / WFULL / 内存不够": [["方案 A · 重建中间文件", "前一步没完成或版本文件不匹配：重跑生成对应 WAVECAR/WAVEDER 与屏蔽文件的阶段。"], ["方案 B · 资源或参数收敛", "确实内存不足时，先尝试适合的并行/内存资源；若缩带窗、响应截断或网格，量化对结论的影响。"]], "LOPTICS/TDDFT 出尖峰、谱线漂移或偏振不对": [["方案 A · 频域 LOPTICS", "分开检查空带、k 网格及 CSHIFT 对谱峰位置/形状的影响。"], ["方案 B · 实时 TDDFT", "实时响应先查时间步稳定性、传播总时间对应谱分辨率、盒边反射和 kick 的线性区。"]], "WAVECAR / CHGCAR 无法读、版本或网格不兼容": [["方案 A · 重新生成匹配的前置文件", "对依赖预收敛电荷的任务，从匹配的计算重新生成 CHGCAR/WAVECAR。"], ["方案 B · 允许时冷启动", "若目标本身是无需旧电荷的普通 SCF，启动新目录并按官方初值设置冷启动；不是给 NSCF 绕过前置文件。"]], "Slurm PENDING / OOM / TIMEOUT": [["方案 A · 排队未启动", "看 PENDING 原因、账户、分区和请求资源；不是 VASP 数值错误。"], ["方案 B · 已运行但失败", "OOM 看 MaxRSS 和 MPI 布局，TIMEOUT 看运行时间或作业阶段。用小任务复现后调整资源，不无证缩减物理收敛参数。"]], "EDDDAV / ZHEGV / 对角化失败": [["方案 A · 排查电子算法、占据", "几何和重启无误后对比合适的电子算法，按金属/半导体性质检查展宽；只变一个参数。"], ["方案 B · 查并行或对称性问题", "只在特定超胞或并行布局出现时，对照正确的并行参数和安装；可在小算例做对称性敏感性诊断，不把个案参数当作规则。"], ["验收", "SCF 达到目标且占据、能量和力与独立对照一致。"]], "预收敛失败 / 攀爬图像跳动": [["方案 A · 修单帧", "只有某一帧电子不收敛或有碰撞：单独检查该帧，改初猜或一致的电子收敛设置。"], ["方案 B · 修路径", "发现中间体或持续跳图时，做更稳妥的预收敛，比较改变图像密度或拆段，再开启 climb。"]], "零候选 / 严重短接触 / 构型重复": [["方案 A · 修分子标记", "如果系统识别的吸附原子不是目标分子，修复原子编号、周期像和上/下表面设定。"], ["方案 B · 丰富几何初猜", "如果标记正确但采样都不合理，改变锚点、尝试其他高度/取向，或导入手建多齿位与缺陷构型。"]], "改变真空、超胞或缺陷浓度后排序变化": [["方案 A · 优先排查几何尺寸", "对中性体系分别加厚真空、增大横向超胞、增加表面层数，保持其余设置逐项测试。"], ["方案 B · 排查电静力", "对非对称或荷电模型按文献核对偶极修正、有限尺寸修正与电荷参考，再做尺寸复算。"]], "最高内部点低于端点 / 多重虚频": [["方案 A · 重新定义路径", "路径出现已知稳定中间体或两个难以合并的基元步，按中间体分段重建初末态。"], ["方案 B · 精修局部鞍点与振型", "路径合理时，更严格地收敛最高内部候选，复核振动步长/活动原子和相应虚频模式。"]], "CHE 电位方向反了 / pH 被计算两次": [["方案 A · 用 SHE", "注明 SHE，在适用的成对 H⁺/e⁻ 计量下计入电位和显式 pH 项。"], ["方案 B · 用同 pH 的 RHE", "先完成电位标尺换算；在 RHE 下不要重复加入成对质子电子交换的 pH 项。用两种写法交叉核对结果。"]], "CI-NEB 报告无法回读 / 作业指纹不一致": [["方案 A · 打开原项目", "若结果应属于当前反应，找回导出前保存的项目 JSON，并用相同参数重建路径。末态相似或相同图像数不能证明是同一任务。"], ["方案 B · 保留外部结果、重导新任务", "若已改输入，在新目录重导/执行，不修改报告以绕过核对。旧如实作为外部路径，人工说明它的能量口径和核验边界。"]], "运行目录已有输出 / 作业锁 / 算完但没有验证": [["方案 A · 原始输入与输出完整", "独立优化或静态候选用 run_surface.py run 候选ID --reuse-complete。输入或结果指纹不符时不覆盖，另开目录。"], ["方案 B · 失败输出需保留", "核对并停止冲突作业后用 --archive-failed，把未验证的旧输出保存在归档；修订物理设置要记录并重新验收。"]]}, "glossary": [["结构优化", "geometry optimization / ionic relaxation", "移动原子/晶胞使目标量收敛；收敛结构是达到判据的输出，不是任意一次松弛结果。"], ["电子自洽", "SCF / electronic self-consistency", "固定离子构型下的电子迭代；EDIFF 与 EDIFFG 属于不同收敛判据。"], ["攀爬图像弹性带", "CI-NEB / climbing-image nudged elastic band", "普通 NEB 的攀爬图像变体。用户口头写 CL-NEB 时，此手册统一使用论文常见缩写 CI-NEB。"], ["虚频", "imaginary frequency / f/i", "对应负曲率；OUTCAR 的 f/i 之后常显示正的频率幅值，不要当作真正正频。"], ["能量口径", "TOTEN / E(σ→0) / E + F_vib / ΔG", "电子自由能、零展宽外推能量、含振动的近似自由能、带参考态的自由能差。不要混减。"], ["受限占据", "ΔSCF / constrained occupation", "通过约束占据跟踪目标电子态。光谱、垂直激发和弛豫不是同一种结果。"], ["计算氢电极", "CHE / computational hydrogen electrode", "质子-电子对化学势参考，不等同于恒电位动力学。"], ["SHE / RHE", "standard / reversible hydrogen electrode", "标准/可逆氢电极是不同标尺；写明 pH 并避免重复计入。"], ["静态单点", "static single point", "固定几何计算电子能；它不能证明几何已经优化。与结构优化最后一帧能量应分口径汇报。"]], "intro": [["还没启动", "先看输入组、收敛结构前置、赝势顺序和调度队列。报错来自 Slurm 时先不要调电子参数。", "custom"], ["已运行但电子/离子未到标准", "先看 OSZICAR、OUTCAR 最后的电子/力记录，确认是数值问题还是坏几何。", "rank"], ["结果已出但不可信", "核对输出对应哪个候选/路径、所用能量口径、参考态和 CI-NEB 报告来源；看过渡态条件与振型。", "path"]]};
const NUM='[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[EeDd][+-]?\\d+)?';
const numRe=new RegExp('^'+NUM+'$');
const number=x=>Number(String(x).replace(/[Dd]/g,'E'));
const validRaw=x=>numRe.test(x)&&Number.isFinite(number(x));
const tokens=s=>String(s||'').split(/[!#]/)[0].trim().split(/\s+/).filter(Boolean);
const fail=s=>{throw Error(s);};
function det(v){return v[0][0]*(v[1][1]*v[2][2]-v[1][2]*v[2][1])-v[0][1]*(v[1][0]*v[2][2]-v[1][2]*v[2][0])+v[0][2]*(v[1][0]*v[2][1]-v[1][1]*v[2][0]);}
function parsePOSCAR(input){
  const text=String(input||'').replace(/^\uFEFF/,'').replace(/\r\n?|\u2028/g,'\n').replace(/^\n+|\s+$/g,'');
  if(!text||text.length>2_000_000||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text))fail('请提供小于 2 MB 的有效 POSCAR 文本。');
  const lines=text.split('\n'), scales=tokens(lines[1]);
  if(![1,3].includes(scales.length)||!scales.every(validRaw)||scales.some(x=>number(x)===0)||scales.length===3&&scales.some(x=>number(x)<0))fail('POSCAR 缩放因子无效。');
  const vec=lines.slice(2,5).map(tokens);
  if(vec.length!==3||vec.some(v=>v.length!==3||!v.every(validRaw)))fail('POSCAR 需要 3 行有效晶格矢量。');
  const lattice=vec.map(a=>a.map(number)), determinant=det(lattice);
  if(!Number.isFinite(determinant)||Math.abs(determinant)<1e-10)fail('晶格体积为零或无效。');
  const elems=tokens(lines[5]), counts=tokens(lines[6]);
  const actual=new Set('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' '));
  if(!elems.length||elems.some(x=>!actual.has(x)))fail('需要带有元素符号行的 VASP 5/6 POSCAR；如有赝势后缀，请在 POTCAR 中管理，不写进元素行。');
  if(counts.length!==elems.length||counts.some(x=>!/^\d+$/.test(x)||!Number.isSafeInteger(Number(x))||Number(x)<1))fail('原子数与元素列不一致。');
  const n=counts.map(Number).reduce((a,b)=>a+b,0);
  if(!n||n>30000)fail('原子数超出工作台的检查范围（1–30000）。');
  const selective=/^s/i.test(tokens(lines[7])[0]||''), mode=selective?8:7;
  if(!/^[dck]/i.test(tokens(lines[mode])[0]||''))fail('找不到 Direct 或 Cartesian 坐标类型。');
  if(lines.length<mode+1+n)fail('坐标行少于元素行指定的原子数。');
  let fixed=0, constrained=0;
  for(let i=0;i<n;i++){
    const v=tokens(lines[mode+1+i]);if(v.length<3||!v.slice(0,3).every(validRaw))fail('第 '+(i+1)+' 个原子的坐标无效。');
    if(selective){
      const flags=v.slice(3,6);
      if(flags.length!==3||flags.some(x=>!/^[TF]$/i.test(x)))fail('Selective dynamics 缺少第 '+(i+1)+' 个原子的 T/F 标记。');
      if(flags.some(x=>/^f$/i.test(x)))constrained++;
      if(flags.every(x=>/^f$/i.test(x)))fixed++;
    }
  }
  const s=scales.map(number);const volume=s.length===3?Math.abs(determinant)*s.reduce((a,b)=>a*b,1):s[0]<0?-s[0]:Math.abs(determinant)*s[0]**3;
  if(!Number.isFinite(volume)||volume<=0)fail('缩放后的晶格体积无效。');
  return {text:text+'\n',title:lines[0],species:elems,counts:counts.map(Number),atoms:n,selective,fixed,constrained,volume};
}
const add=(a,b)=>a.map((x,i)=>x+b[i]), mul=(a,k)=>a.map(x=>x*k), sub=(a,b)=>add(a,mul(b,-1));
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), norm=a=>Math.sqrt(dot(a,a));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{if(norm(a)<1e-9)fail('无法确定晶面法向或转轴。');return mul(a,1/norm(a));};
const inv=L=>[cross(L[1],L[2]),cross(L[2],L[0]),cross(L[0],L[1])].map(v=>mul(v,1/det(L)));
const cart=(L,f)=>add(add(mul(L[0],f[0]),mul(L[1],f[1])),mul(L[2],f[2]));
const frac=(I,r)=>I.map(u=>dot(u,r));
const rotate=(v,u,t)=>add(add(mul(v,Math.cos(t)),mul(cross(u,v),Math.sin(t))),mul(u,dot(u,v)*(1-Math.cos(t))));
const stdFlags=['T','T','T'];
function range(x,min,max,label,int=false){const n=Number(x);if(String(x).trim()===''||!Number.isFinite(n)||n<min||n>max||(int&&!Number.isInteger(n)))fail(label+' 范围：'+min+'–'+max);return n;}
function structure(s){
 const p=parsePOSCAR(s);if(p.atoms>800)fail('此工作台最多 800 个原子/结构。');
 const l=p.text.split('\n'), sc=tokens(l[1]).map(number), raw=l.slice(2,5).map(x=>tokens(x).map(number));
 const scale=sc.length===3?sc:Array(3).fill(sc[0]<0?Math.cbrt(-sc[0]/Math.abs(det(raw))):sc[0]);
 const L=raw.map(v=>v.map((x,i)=>x*scale[i])), I=inv(L), off=p.selective?9:8;
 if(L.some(v=>norm(v)<0.5||norm(v)>500)||I.some(v=>norm(v)>2))fail('晶胞过小、过大或退化，超出本工具范围。');
 let j=0;const atoms=p.species.flatMap((e,h)=>Array.from({length:p.counts[h]},()=>{
  const row=tokens(l[off+j++]), v=row.slice(0,3).map(number);
  const r=/^d/i.test(l[off-1].trim())?cart(L,v):v.map((x,i)=>x*scale[i]);
  if(norm(r)>5000)fail('坐标超出可处理范围。');
  return {e,r,f:p.selective?row.slice(3,6).map(x=>x.toUpperCase()):stdFlags.slice()};
 }));
 return {...p,L,I,a:atoms};
}
function writePOS(s,title='surface model'){
 const out=[title.replace(/[\r\n]/g,' ').slice(0,100),'1.0',...s.L.map(v=>v.map(x=>x.toFixed(10)).join(' ')),s.species.join(' '),s.counts.join(' '),'Selective dynamics','Direct'];
 for(const a of s.a)out.push(frac(s.I,a.r).map(x=>x.toFixed(10)).join(' ')+'  '+a.f.join(' '));
 return out.join('\n')+'\n';
}
function mic(s,v,d=3){
 const f=frac(s.I,v), init=f.map((x,k)=>k<d?Math.round(x):0);
 let best=sub(v,cart(s.L,init)), rr=dot(best,best);
 const rad=Math.sqrt(rr)+1e-9, lo=f.map((x,k)=>k<d?Math.ceil(x-norm(s.I[k])*rad):0), hi=f.map((x,k)=>k<d?Math.floor(x+norm(s.I[k])*rad):0);
 if(hi.reduce((n,x,k)=>n*(x-lo[k]+1),1)>5000)fail('晶胞过于倾斜或结构跨越过远，请先整理周期坐标。');
 for(let i=lo[0];i<=hi[0];i++)for(let j=lo[1];j<=hi[1];j++)for(let k=lo[2];k<=hi[2];k++){
  const q=sub(v,cart(s.L,[i,j,k])), m=dot(q,q);if(m<rr-1e-12){rr=m;best=q;}
 }
 return best;
}
function atomList(v,n){
 const ids=new Set();for(const p of String(v||'').trim().split(/[,，、;；\s]+/).filter(Boolean)){
  const m=p.match(/^(\d+)(?:-(\d+))?$/);if(!m)fail('原子编号格式示例：33-48 或 33,36,40。');
  const a=+m[1],b=m[2]?+m[2]:a;if(a<1||b<a||b>n)fail('原子编号超出结构范围。');for(let i=a;i<=b;i++)ids.add(i-1);
 }
 return [...ids].sort((a,b)=>a-b);
}
const radii={H:.31,B:.84,C:.76,N:.71,O:.66,F:.57,Al:1.21,Si:1.11,P:1.07,S:1.05,Cl:1.02,Ti:1.6,Fe:1.32,Co:1.26,Ni:1.24,Cu:1.32,Zn:1.22,Se:1.2,Mo:1.54,Ag:1.45,Cd:1.44,In:1.42,W:1.62,Pt:1.36,Au:1.36};
const cr=e=>radii[e]||1.2;
function sample(s,cfg){
 const mol=atomList(cfg.mol,s.a.length);if(!mol.length||mol.length===s.a.length||mol.length>100)fail('请标出吸附分子的 POSCAR 原子编号（最多 100 个），并保留基底。');
 const mset=new Set(mol), subids=s.a.map((_,i)=>i).filter(i=>!mset.has(i));const nrm=mul(unit(cross(s.L[0],s.L[1])),cfg.face==='bottom'?-1:1), ax=unit(s.L[0]), ay=unit(cross(nrm,ax));
 if(s.a.some(a=>a.f.some(f=>f!=='T')&&a.f.some(f=>f!=='F'))&&cfg.rotateConstraints!==true&&mol.some(i=>s.a[i].f.includes('F')))fail('可旋转的吸附分子须全部设为 T T T；基底约束不变。');
 if(mol.some(i=>s.a[i].f.includes('F')))fail('请放开吸附分子的 Selective dynamics 约束。');
 const height=range(cfg.height,0.4,7,'锚点高度'), depth=range(cfg.depth,.1,5,'表层深度'), num=range(cfg.limit,1,180,'保留数',true), near=range(cfg.near,1.1,6,'桥位最大间距');
 const elements=String(cfg.elems||'').trim().split(/[\s,，]+/).filter(Boolean);
 if(elements.some(e=>!s.species.includes(e)))fail('位点元素不在当前 POSCAR 中。');
 let anchors=atomList(cfg.anchors,s.a.length);if(!anchors.length)anchors=mol.filter(i=>/^(O|N|S|P)$/.test(s.a[i].e));if(!anchors.length)fail('未识别到 O/N/S/P 锚点，请手动输入吸附原子号。');
 if(anchors.length>12||anchors.some(i=>!mset.has(i)))fail('请选择属于吸附分子的 1–12 个锚点。');
 const top=Math.max(...subids.map(i=>dot(s.a[i].r,nrm)));
 if(top-Math.min(...subids.map(i=>dot(s.a[i].r,nrm)))>Math.abs(dot(s.L[2],nrm))-3)fail('薄片可能跨越法向周期边界，或真空不足；请先将薄片居中。');
 const surf=subids.filter(i=>top-dot(s.a[i].r,nrm)<=depth&&(!elements.length||elements.includes(s.a[i].e)));
 if(surf.length>100)fail('表层超过 100 个原子，请缩小表层深度或限制位点元素。');
 const sites=[];const near2=(p,q)=>norm(mic(s,sub(p,q),2));
 const site=(kind,desc,p)=>{if(!sites.some(x=>x.kind===kind&&near2(x.r,p)<.35))sites.push({kind,desc,r:p});};
 for(const line of String(cfg.custom||'').trim().split(/\n/).filter(x=>x.trim())){
  const v=line.trim().split(/[\s,，]+/).map(Number);if(v.length!==3||v.some(x=>!Number.isFinite(x)||Math.abs(x)>10))fail('手动位点每行输入 3 个分数坐标。');
  site('manual','手动/空位 '+(sites.length+1),cart(s.L,v));
  if(sites.length>15)fail('最多 15 个手动位点。');
 }
 for(const i of surf)site('top',s.a[i].e+' #'+(i+1),s.a[i].r);
 for(let h=0;h<surf.length;h++){
  const i=surf[h],p=s.a[i].r;
  const nbr=surf.slice(h+1).map(j=>({j,v:mic(s,sub(s.a[j].r,p),2)})).filter(q=>norm(q.v)<=near&&norm(q.v)>.55).sort((a,b)=>norm(a.v)-norm(b.v)).slice(0,6);
  for(const q of nbr)if(cfg.bridges)site('bridge',(i+1)+'–'+(q.j+1),add(p,mul(q.v,.5)));
  if(cfg.hollows)for(let a=0;a<nbr.length;a++)for(let b=a+1;b<nbr.length;b++){
   const u=nbr[a],v=nbr[b];if(norm(cross(u.v,v.v))<1||norm(sub(u.v,v.v))>near)continue;
   site('hollow',[i+1,u.j+1,v.j+1].join('–'),add(p,mul(add(u.v,v.v),1/3)));
  }
 }
 if(!sites.length)fail('没有找到位点。请调整表层范围、元素筛选，或添加空位坐标。');
 const byKind=new Map();for(const x of sites){if(!byKind.has(x.kind))byKind.set(x.kind,[]);byKind.get(x.kind).push(x);}
 const varied=[];const keys=[...byKind.keys()];let layer=0;
 while(varied.length<Math.min(sites.length,100)){for(const k of keys)if(byKind.get(k)[layer]&&varied.length<100)varied.push(byKind.get(k)[layer]);layer++;}
 const buckets=varied.flatMap(z=>anchors.map(i=>({z,i,ok:[]})));
 const baseMol=mol.map(i=>({e:s.a[i].e,r:s.a[i].r}));
 const max=Math.max(...baseMol.map(a=>norm(sub(a.r,baseMol[0].r))));
 if(max>11)fail('吸附分子过长或被周期边界拆开；请先将完整分子移动到同一个周期像。');
 // Check bonded connectivity of the selected molecule without wrapping; avoid rotating atom fragments.
 const visited=new Set([0]);let prev=0;while(visited.size!==prev){prev=visited.size;for(let i=0;i<baseMol.length;i++)if(visited.has(i))for(let j=0;j<baseMol.length;j++)if(!visited.has(j)&&norm(sub(baseMol[i].r,baseMol[j].r))<1.30*(cr(baseMol[i].e)+cr(baseMol[j].e))+.12)visited.add(j);}
 if(visited.size!==mol.length)fail('所选分子不连通，可能跨越周期边界或编号选错。请先整理为一个完整吸附分子。');
 const dir=[0,60,120,180,240,300], tilts=[0,25,-25,55,-55,90], offsets=[0,.45,-.25];
 // Conservative service budget; round-robin coverage precedes denser angles.
 const tiers=[];for(const dz of offsets)for(const t of tilts)for(const a of dir)tiers.push([dz,t,a]);
 const allowed=Math.max(1,Math.floor(Math.min(12000,32_000_000/Math.max(1,subids.length*mol.length))/buckets.length));
 const keep=[],seen=new Map();let tried=0,clashes=0,duplicate=0;
 const seedClash=mol.some(i=>subids.some(j=>norm(mic(s,sub(s.a[i].r,s.a[j].r)))<.68*(cr(s.a[i].e)+cr(s.a[j].e))));
 const manual={id:'manual-000',kind:'seed',desc:'原始手建模型',anchor:null,score:null,seedClash,st:s};keep.push(manual);
 for(let trial=0;trial<Math.min(tiers.length,allowed);trial++){
  for(const [bi,{z,i}] of buckets.entries()){
   const [dz,t,ang]=tiers[(trial+bi*5)%tiers.length];
   if(keep.length>=num+1)break;
   tried++;
   const r0=s.a[i].r, base=add(z.r,mul(nrm,height+dz));
   const r=baseMol.map(a=>add(base,rotate(rotate(sub(a.r,r0),ay,t*Math.PI/180),nrm,ang*Math.PI/180)));
   let bad=false,min=Infinity;
   for(let k=0;k<r.length&&!bad;k++)for(const j of subids){
    const q=sub(r[k],s.a[j].r), contact=.74*(cr(baseMol[k].e)+cr(s.a[j].e));
    // Reciprocal-coordinate lower bound before exact periodic distance.
    const f=frac(s.I,q);
    if(f.some((x,h)=>Math.abs(x-Math.round(x))>3.6*norm(s.I[h])))continue;
    const d=norm(mic(s,q));if(d<contact){bad=true;break;}if(d<min)min=d;
   }
   // Reject collisions of the molecule with its own periodic copies.
   for(let k=0;k<r.length&&!bad;k++)for(let j=0;j<k;j++){
    const q=sub(r[k],r[j]), v=mic(s,q);
    if(norm(sub(v,q))>.1&&norm(v)<.75*(cr(baseMol[k].e)+cr(baseMol[j].e))){bad=true;break;}
   }
   if(bad){clashes++;continue;}
   if(r.reduce((v,x,k)=>v+norm(mic(s,sub(x,baseMol[k].r)))**2,0)/r.length<.22**2){duplicate++;continue;}
   const key=z.desc, prior=seen.get(key)||[];
   if(prior.some(other=>r.reduce((sum,x,k)=>sum+norm(mic(s,sub(x,other[k])))**2,0)/r.length<.22**2)){duplicate++;continue;}
   seen.set(key,[...prior,r]);
   const a=s.a.slice();mol.forEach((j,k)=>{a[j]={...a[j],r:r[k]};});
   keep.push({id:'ads-'+String(keep.length).padStart(3,'0'),kind:z.kind,desc:z.desc,anchor:(i+1)+' '+s.a[i].e,angle:ang,tilt:t,height:height+dz,score:Number.isFinite(min)?min:null,st:{...s,a}});
  }
  if(keep.length>=num+1)break;
 }
 return {keep,tried,clashes,duplicate,nsites:sites.length,searched:varied.length,possible:tiers.length*buckets.length,mol};
}
function comparable(a,b){
 if(a.a.length!==b.a.length||a.species.join()!==b.species.join()||a.counts.join()!==b.counts.join()||a.a.some((x,i)=>x.e!==b.a[i].e))fail('端点/输出的元素、原子数或物种顺序不同。');
 if(a.L.some((v,i)=>norm(sub(v,b.L[i]))>1e-5))fail('晶格不同：同一路径或吸附构型排序必须使用同一晶胞。');
}
function makePath(a,b,n,confirmed,groups='',period=2){
 if(!confirmed)fail('请确认两端点均已优化、同元素原子逐一对应且属于同一个基元反应。');
 comparable(a,b);range(n,1,16,'中间图像数',true);
 if(a.a.some((x,i)=>x.f.join()!==b.a[i].f.join()))fail('初末态 Selective dynamics 约束不同。');
 const moves=a.a.map((x,i)=>mic(a,sub(b.a[i].r,x.r),period));
 if(groups.trim()){
  const ids=atomList(groups,a.a.length), center=ids.reduce((v,j)=>add(v,sub(b.a[j].r,a.a[j].r)),[0,0,0]), avg=mul(center,1/ids.length), offset=sub(avg,mic(a,avg,period));
  for(const i of ids)moves[i]=sub(sub(b.a[i].r,a.a[i].r),offset);
 }
 const maxMove=Math.max(...moves.map(norm));if(maxMove<.02)fail('端点几乎相同，不构成可辨的反应路径。');
 for(let i=0;i<moves.length;i++)if(frac(a.I,moves[i]).some((d,k)=>a.a[i].f[k]==='F'&&Math.abs(d)>1e-5))fail('第 '+(i+1)+' 个原子的固定位移不一致。');
 const minContact=[], frames=[];
 for(let f=0;f<=n+1;f++){
  const aa=a.a.map((x,i)=>({...x,r:add(x.r,mul(moves[i],f/(n+1)))})), st={...a,a:aa};let c=Infinity;
  for(let j=0;j<aa.length;j++)for(let k=0;k<j;k++){
   const q=sub(aa[j].r,aa[k].r), t=(cr(aa[j].e)+cr(aa[k].e));
   if(frac(a.I,q).some((l,i)=>Math.abs(i<period?l-Math.round(l):l)>t*norm(a.I[i])))continue;
   c=Math.min(c,norm(mic(a,q,period))/t);
  }
  frames.push(st);minContact.push(c<.64?c:null);
 }
 return {frames,minContact,maxMove};
}
const NRE=NUM;
function outcar(t){
 const es=[...String(t).matchAll(new RegExp('energy\\s*\\(sigma\\s*->\\s*0\\)\\s*=\\s*('+NRE+')','gi'))];
 const freqRows=[...t.matchAll(new RegExp('^\\s*(\\d+)\\s+f(\\/i)?\\s*=.*?('+NRE+')\\s*cm-1','gmi'))];
 // Some VASP releases print the same modes twice (raw and scaled eigenvectors).
 const blocks=[];let prev=Infinity;
 for(const m of freqRows){const k=+m[1];if(k<=prev)blocks.push([]);blocks.at(-1)?.push((m[2]?-1:1)*Math.abs(number(m[3])));prev=k;}
 const freq=blocks.reduce((best,x)=>x.length>=best.length?x:best,[]);
 const done=/General timing and accounting informations for this job/i.test(t);
 const ionic=/reached required accuracy\s*-\s*stopping structural energy minimisation/i.test(t);
 const steps=t.split(/\bIteration\s+\d+\s*\(\s*1\s*\)/i), tail=steps.at(-1);
 const electronic=/aborting loop because EDIFF is reached/i.test(tail);
 const settings={};for(const k of ['ENCUT','ISMEAR','SIGMA','ISPIN','IVDW','GGA','NKPTS','NELECT','NBANDS','METAGGA','LHFCALC','LDAU','LSOL','LDIPOL','IDIPOL','LNONCOLLINEAR','LSORBIT','EDIFFG','NSW','IBRION','NFREE','POTIM','LDAUTYPE']){
  const mm=t.match(new RegExp('(?:^|[ \\t])'+k+'\\s*=\\s*([^\\s;]+)','im'));if(mm)settings[k]=mm[1].toUpperCase();
 }
 settings.titel=[...t.matchAll(/^\s*TITEL\s*=\s*(.+)$/gm)].map(m=>m[1].trim()).join('|');
 return {E:es.length?number(es.at(-1)[1]):null,done,ionic,electronic,settings,freq};
}
const KB=8.617333262e-5, CM=1.23984198433e-4;
function thermo(freq,temp,cut=30,imagTolerance=30){
 range(temp,1,2000,'温度');range(cut,0,200,'低频截断');range(imagTolerance,0,60,'虚频容差');
 if(!freq.length||freq.some(n=>!Number.isFinite(n)))fail('未读到有效振动频率。');
 let zpe=0,F=0,imag=0,soft=0;
 for(const v of freq){
  if(v<=0){if(v< -imagTolerance)imag++;else soft++;continue;}
  if(v<cut)soft++;
  const q=Math.max(v,cut)*CM;zpe+=v*CM/2;F+=v*CM/2+KB*temp*Math.log(-Math.expm1(-q/(KB*temp)));
 }
 return {zpe,F,imag,soft};
}
function che(g,n,u,ph,t,scale){
 range(g,-100,100,'ΔG°');range(n,-20,20,'消耗 H⁺/e⁻ 对数',true);range(u,-10,10,'电位');range(ph,0,14,'pH');range(t,1,2000,'温度');
 const term=n*(u+(scale==='SHE'?KB*t*Math.log(10)*ph:0));
 return {term,g:g+term};
}
function sameBasin(a,b,ids){comparable(a,b);if(!ids.length)return false;
 return Math.sqrt(ids.reduce((s,i)=>s+norm(mic(a,sub(a.a[i].r,b.a[i].r)))**2,0)/ids.length)<.24;
}
function setup(cfg){
 const cut=range(cfg.encut,100,1600,'ENCUT'), acc=range(cfg.ediff,1e-10,.0001,'EDIFF'), f=range(cfg.force,.003,.20,'力阈值');
 const mesh=String(cfg.mesh).trim().split(/[ ,，]+/).map(x=>range(x,1,99,'k 点网格',true));
 if(mesh.length!==3)fail('请输入三维 k 点网格。');
 if(cfg.period==='molecule'&&mesh.some(v=>v!==1))fail('分子盒使用 1 1 1 Γ 点。');
 if((cfg.period==='slab'||!cfg.period)&&mesh[2]!==1)fail('薄片的 c 真空方向需用 1 个 k 点，例如 3 3 1。');
 const spin=cfg.spin==='2', moments=String(cfg.moments||'').trim();
 if(spin&&!moments)fail('开启自旋极化时请给出 MAGMOM。');
 if(spin&&!/^(?:\d+\*)?[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:\s+(?:\d+\*)?[+-]?(?:\d+(?:\.\d*)?|\.\d+))*$/.test(moments))fail('MAGMOM 格式如 10*0 2*4。');
 const nmag=spin?moments.split(/\s+/).reduce((sum,x)=>sum+(x.includes('*')?+x.split('*')[0]:1),0):0;
 const atomCount=cfg.atoms||null;if(spin&&atomCount&&nmag!==atomCount)fail('MAGMOM 展开数应与 POSCAR 原子数相同。');
 return {base:{ENCUT:cut,EDIFF:acc,PREC:'Accurate',ALGO:'Normal',NELM:150,GGA:'PE',LASPH:'.TRUE.',LREAL:'.FALSE.',ISMEAR:0,SIGMA:0.05,ISYM:0,ISPIN:spin?2:1,...(spin?{MAGMOM:moments}:{}),ISTART:0,ICHARG:2,ISIF:2, ...(cfg.d3?{IVDW:12}:{}),LWAVE:'.FALSE.',LCHARG:'.FALSE.'}, f,
 K:'Gamma mesh\n0\nGamma\n'+mesh.join(' ')+'\n0 0 0\n'};
}
const incText=inc=>Object.entries(inc).map(([k,v])=>k+' = '+v).join('\n')+'\n';
function optical(cfg,st,opts){
 const q=setup({...cfg,atoms:st.atoms}), nb=range(opts.nbands,2,6000,'NBANDS',true), sigma=range(opts.cshift,.005,.5,'CSHIFT'); 
 return {'POSCAR':writePOS(st),'KPOINTS':q.K,'INCAR':incText({...q.base,IBRION:-1,NSW:0,LOPTICS:'.TRUE.',NBANDS:nb,CSHIFT:sigma,NEDOS:2001,LWAVE:'.TRUE.'}), '说明.txt':'独立粒子介电/吸收谱输入，不是激发态反应路径。请为 NBANDS、k 点、CSHIFT 做收敛验证。slab 真空使三维介电量随晶胞高度变化，避免直接比较不同真空厚度的强度。\n适用：采用本项目 PBE 非自旋模板；如需磁性、SOC、杂化泛函或其他设置，从你的收敛体系生成同等级设置。\n'};
}
function deltaScf(cfg,st,opts){
 if(cfg.spin==='2')fail('这个 ΔSCF 模板仅支持非自旋闭壳层。');
 const q=setup(cfg), nb=range(opts.nbands,2,6000,'NBANDS',true), mesh=q.K.split('\n')[3];if(mesh!=='1 1 1')fail('此模板只支持 Γ 点 1 1 1；多 k 点占据不可把同一占据列表简单复制。');
 const N=range(opts.nel,2,12000,'NELECT（来自已收敛基态）',true),
   from=range(opts.from,1,nb,'空穴带编号',true), to=range(opts.to,1,nb,'电子带编号',true);
 if(N%2||N/2>=nb||from>N/2||to<=N/2)fail('仅支持闭壳层、偶数电子的中性激发模板；请选一个占据带和一个空带并提供足够的空带。');
 if(!opts.confirm)fail('请先确认基态同一结构、同一设置、Γ 点、非自旋，并保持已有 WAVECAR。');
 const occ=Array.from({length:nb},(_,i)=>i<N/2?1:0);occ[from-1]-=.5;occ[to-1]+=.5;
 return {'POSCAR':writePOS(st),'KPOINTS':q.K,'INCAR':incText({...q.base,ISTART:1,ICHARG:0,ALGO:'Damped',TIME:0.4,LDIAG:'.FALSE.',ISMEAR:-2,NELECT:N,NBANDS:nb,FERWE:occ.join(' '),IBRION:-1,NSW:0,LWAVE:'.TRUE.',LCHARG:'.TRUE.'}), '说明.txt':'准备 Γ 点、非自旋的 ΔSCF 垂直跃迁单点，和同一结构的收敛基态能量相减。请复制对应 WAVECAR 并根据 OUTCAR 确认成功读入、核查带序、占据、差分电荷/载流子定位及态跟踪。\n该模板不预测跃迁选择定则、不提供自旋纯态，也不生成激发态几何或过渡态。近简并/强杂化体系可能出现占据交换；不应直接把结果用作路径上的激发面。\n'};
}
function bondDelta(a,b,breaks,forms,period=3){
 comparable(a,b);
 const parse=(s,k)=>String(s||'').split(/[,，;；\n]+/).filter(x=>x.trim()).map(x=>{
  const m=x.trim().match(/^(\d+)\s*-\s*(\d+)$/);if(!m)fail('键编号用 i-j 格式，例如 24-26。');
  const i=+m[1]-1,j=+m[2]-1;
  if(i===j||i<0||j<0||i>=a.atoms||j>=a.atoms)fail('反应键原子编号无效。');
  const d0=norm(mic(a,sub(a.a[i].r,a.a[j].r),period)),d1=norm(mic(b,sub(b.a[i].r,b.a[j].r),period));
  return {key:k+' '+(i+1)+'–'+(j+1),d0,d1,pass:(d1-d0)*(k==='断键'?1:-1)>=.25};
 });
 const pairs=[...parse(breaks,'断键'),...parse(forms,'成键')];
 if(!pairs.length)fail('至少填写一对目标断键或成键，不能让几何筛选替你猜反应。');
 if(new Set(pairs.map(p=>p.key.split(' ').at(-1).split('–').map(Number).sort((x,y)=>x-y).join(':'))).size!==pairs.length)fail('同一原子对不可重复列入目标键。');
 return {pairs,pass:pairs.every(x=>x.pass)};
}
function fromXYZ(str,margin=10){
 const lines=String(str).replace(/^\uFEFF/,'').trim().split(/\r?\n/), len=range(lines[0],1,800,'XYZ 原子数',true), extra=range(margin,6,60,'额外真空宽度');
 if(lines.length!==len+2)fail('XYZ 要求单帧：原子数、注释及逐行元素和三维坐标。');
 if(/Lattice\s*=/i.test(lines[1]))fail('检测到带晶胞的扩展 XYZ：请保留原有晶胞并转换为 POSCAR 后再导入。');
 const groups=new Map();
 const atoms=lines.slice(2).map(l=>{const [e,...v]=l.trim().split(/\s+/);if(v.length!==3||!v.every(validRaw)||!/^([A-Z][a-z]?)$/.test(e))fail('XYZ 原子行无效。');const r=v.map(number);if(!groups.has(e))groups.set(e,[]);groups.get(e).push(r);return r;});
 const minima=[0,1,2].map(i=>Math.min(...atoms.map(x=>x[i]))), lens=minima.map((x,i)=>Math.max(...atoms.map(y=>y[i]))-x+extra);
 const buf=['Molecule from XYZ','1.0',...lens.map((l,i)=>[0,1,2].map(j=>i===j?l:0).join(' ')),[...groups.keys()].join(' '),[...groups.values()].map(a=>a.length).join(' '),'Cartesian',...[...groups.values()].flat().map(r=>r.map((x,i)=>(x-minima[i]+extra/2).toFixed(10)).join(' '))].join('\n')+'\n';
 return structure(buf).text;
}
function variations(st,cfg,period=3){
 const ids=atomList(cfg.mol,st.atoms), choose=(ids.length?ids:st.a.map((_,i)=>i)).filter(i=>st.a[i].f.includes('T'));
 if(!choose.length)fail('没有可扰动原子，检查编号与约束。');
 const n=range(cfg.limit,1,180,'保留数',true), amp=range(cfg.amp,.03,1,'最大位移'), keep=[{id:'manual-000',kind:'seed',desc:'原始结构',st}], close=(s,j,k)=>{
  const q=sub(s.a[j].r,s.a[k].r), r=.65*(cr(s.a[j].e)+cr(s.a[k].e));
  if(frac(st.I,q).some((x,i)=>Math.abs(i<period?x-Math.round(x):x)>r*norm(st.I[i])))return false;
  return norm(mic(st,q,period))<r;
 };
 const reps=Math.min(n*4,Math.max(n,Math.round(1e7/(choose.length*st.atoms))));let clashes=0,tried=0;
 let rng=1232171;function f(){rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296-.5;}
 for(let h=0;h<reps&&keep.length<=n;h++){
  tried++;const a=st.a.slice();
  for(const i of choose){
   const v=[f(),f(),f()],r=mul(v,amp*(.5+.5*(h%7)/6)/Math.max(norm(v),1e-8));
   const d=frac(st.I,r).map((x,j)=>a[i].f[j]==='T'?x:0);a[i]={...a[i],r:add(a[i].r,cart(st.L,d))};
  }
  const p={...st,a};
  if(choose.some(j=>a.some((_,k)=>k!==j&&close(p,j,k)))){clashes++;continue;}
  keep.push({id:'ads-'+String(keep.length).padStart(3,'0'),kind:'variant',desc:'局部扰动 '+tried,st:p});
 }
 return {keep,tried,clashes,duplicate:0,nsites:0,searched:0,possible:reps,mol:choose};
}
function manualSet(st,txt,ids){
 const buf=txt.map(x=>structure(x));buf.forEach(s=>{comparable(st,s);if(s.a.some((a,i)=>a.f.join()!==st.a[i].f.join()))fail('手工候选须保持一致的约束。');});
 const items=[st,...buf]; if(items.length>181)fail('手工候选一次最多 180 个。');
 const keep=items.map((s,i)=>({id:i?'ads-'+String(i).padStart(3,'0'):'manual-000',kind:i?'import':'seed',desc:i?'手工候选 '+i:'原始结构',st:s}));
 return {keep,tried:buf.length,clashes:0,duplicate:0,nsites:0,searched:0,possible:buf.length,mol:atomList(ids,st.atoms).length?atomList(ids,st.atoms):st.a.map((_,i)=>i)};
}

const VIEW_COLORS={Zn:'#8899b6',In:'#af72d7',S:'#e7be16',C:'#555d67',O:'#e44941',H:'#f6f6f3',Ti:'#7f8eaa',N:'#3e68d0',Fe:'#d97832',Co:'#bd6188',Ni:'#68b887',Cu:'#c78856',Si:'#dda178',Se:'#e4983e',P:'#ef843a',Cl:'#5dc46c',F:'#68c98a',Cd:'#ccac91',Mo:'#7d91b7',W:'#657d9c',Al:'#b7acbd',Ca:'#8ac55e',Mg:'#85d36a',Na:'#a47ae5',K:'#9667c9',B:'#e5b38b',Pt:'#b7b5af',Au:'#dfb753'};
function pairRules(txt, species){
 const map=new Map();
 for(const l of String(txt||'').split(/\r?\n/)){
  if(!l.trim()||l.trim()[0]==='#')continue;
  const v=l.trim().split(/[ ,，\t]+/);
  if(v.length!==4||!species.includes(v[0])||!species.includes(v[1]))fail('每行输入元素 A、元素 B、最短和最长距离；如 Zn S 1.80 2.65。');
  const min=range(v[2],0,8,'最短键长'), max=range(v[3],0,8,'最长键长；填 0 表示隐藏');
  if(max&&min>=max)fail('最短键长需小于最长；如不显示该元素对，将两距离都设为 0。');
  const k=[v[0],v[1]].sort().join('/');map.set(k,[min,max]);
 }
 return map;
}
function modelBonds(st,opts,active=[],period=3){
 if(opts.mode==='off')return [];
 const rules=pairRules(opts.rules,st.species);
 const loose=range(opts.factor,.8,1.45,'共价半径系数');
 const a=st.a,b=[], look=new Set(active);
 for(let i=0;i<a.length;i++)for(let j=0;j<i;j++){
  if(opts.mode==='ads'&&!look.has(i)&&!look.has(j))continue;
  const key=[a[i].e,a[j].e].sort().join('/'), rr=rules.get(key);
  if(opts.mode==='custom'&&!rr)continue;
  if(rr&&rr[1]===0)continue;
  const cap=rr?rr[1]:loose*(cr(a[i].e)+cr(a[j].e))+.07,
    floor=rr?rr[0]:.52*(cr(a[i].e)+cr(a[j].e));
  const diff=sub(a[j].r,a[i].r), q=opts.pbc?period:0;
  if(frac(st.I,diff).some((x,k)=>Math.abs(k<q?x-Math.round(x):x)>cap*norm(st.I[k])))continue;
  const d=q?mic(st,diff,q):diff, n=norm(d);
  if(n<floor||n>cap||n<1e-6)continue;
  b.push({i,j,d,n,pbc:norm(sub(d,diff))>1e-5});
 }
 return b;
}
function positionsFromOUTCAR(t,n){
 const re=/^\s*POSITION\s+TOTAL-FORCE\s*\(eV\/Angst\)/gmi, matches=[...t.matchAll(re)];
 if(!matches.length||!n)return null;
 const m=matches.at(-1);
 const lines=t.slice(m.index+m[0].length).split(/\r?\n/).filter(x=>x.trim()&&!/^\s*-+\s*$/.test(x)).slice(0,n);
 const rows=lines.map(x=>x.trim().split(/\s+/).slice(0,6).map(Number));
 if(rows.length!==n||rows.some(r=>r.length!==6||!r.every(Number.isFinite)))return null;
 return rows;
}
function validatePair(st,rows,limit=.012){
 if(!rows||rows.length!==st.atoms)return null;
 const dis=rows.map((x,i)=>norm(mic(st,sub(x.slice(0,3),st.a[i].r))));
 const max=Math.max(...dis);
 return {ok:max<=limit,max};
}
function stripJobValues(text){
 const keys={};
 for(const s of text.split('\n').flatMap(x=>x.split(/[#!]/)[0].split(';'))){
  const m=s.match(/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/i);if(m)keys[m[1].toUpperCase()]=m[2].trim();
 }
 return keys;
}
function slurmOutput(s,n){
 const name=String(s.name||'vasp-task').trim();if(!/^[\w-]{1,48}$/.test(name))fail('Slurm 作业名只用字母、数字、下划线、连字符。');
 const rank=range(s.ranks,1,4096,'MPI ranks',true), cpu=range(s.cpu,1,128,'CPU/rank',true);
 const wall=String(s.wall).trim();if(!/^\d{1,3}:[0-5]\d:[0-5]\d$/.test(wall)||/^0+:00:00$/.test(wall))fail('时限用 HHH:MM:SS 格式，且不能为 0。');
 for(const key of ['part','account'])if(s[key]&&!/^[\w.-]{1,48}$/.test(s[key]))fail('分区/账户只允许英文、数字、下划线、连字符、点。');
 const arr=n?'#SBATCH --array=0-'+(n-1)+'%'+Math.min(n,range(s.parallel,1,128,'最大并行任务数',true))+'\n':'';
 return '#!/usr/bin/env bash\n#SBATCH -J '+name+'\n#SBATCH -n '+rank+'\n#SBATCH -c '+cpu+'\n#SBATCH -t '+wall+'\n'+arr+
  (s.part?'#SBATCH -p '+s.part+'\n':'')+(s.account?'#SBATCH -A '+s.account+'\n':'')+
  'set -euo pipefail\ncd -- "${SLURM_SUBMIT_DIR:-$PWD}"\nexport OMP_NUM_THREADS="${SLURM_CPUS_PER_TASK:-1}"\n';
}
function combineAds(slab, xyz, face='top'){
 const s=structure(slab), m=structure(fromXYZ(xyz)), ids=new Set(), ns=mul(unit(cross(s.L[0],s.L[1])),face==='bottom'?-1:1);
 const ctr=mul(m.a.reduce((v,x)=>add(v,x.r),[0,0,0]),1/m.atoms);
 const base=cart(s.L,[.5,.5,0]), h=Math.max(...s.a.map(a=>dot(a.r,ns))), mz=Math.min(...m.a.map(a=>dot(sub(a.r,ctr),ns)));
 const target=add(base,mul(ns,h-dot(base,ns)+2.5-mz));
 const elems=[...new Set([...s.a,...m.a].map(a=>a.e))], grouped=new Map(elems.map(e=>[e,[]]));
 for(const a of s.a)grouped.get(a.e).push({a,isMol:false});
 for(const a of m.a)grouped.get(a.e).push({a:{...a,r:add(sub(a.r,ctr),target)},isMol:true});
 const out={...s,species:elems,counts:elems.map(e=>grouped.get(e).length),a:elems.flatMap(e=>grouped.get(e)).map(({a,isMol},i)=>{if(isMol)ids.add(i+1);return a;})};
 return {poscar:writePOS(out,'slab plus isolated molecule seed'), mol:[...ids].join(',')};
}
async function fileSetDigest(values){
 if(!globalThis.crypto?.subtle)fail('当前界面不支持本地作业指纹；请通过本机 Harness 网页或受信任的 HTTPS 打开。');
 const bytes=new TextEncoder().encode(values.join('\u0000'));
 const dig=new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes));
 return [...dig].map(x=>x.toString(16).padStart(2,'0')).join('');
}
function coordinateSnapshot(st,rows,mode=3,tolerance=.012){
 if(!rows||rows.length!==st.atoms)return null;
 const max=Math.max(...rows.map((x,i)=>norm(mic(st,sub(x.slice(0,3),st.a[i].r),mode))));
 return {ok:max<=tolerance,max};
}
function possibleMinimum(rec){return !!(rec?.geom&&rec?.opt?.done&&rec?.opt?.ionic&&rec?.opt?.electronic&&rec.pair?.ok!==false&&Number.isFinite(rec.opt.E));}
function matchedStatic(rec){
 const s=rec?.staticOpt;
 return possibleMinimum(rec)&&s?.done&&s?.electronic&&rec.staticPair?.ok&&Number.isFinite(s.E)&&+(s.settings.NSW??NaN)===0;
}

function guideManual(g){
 const lines=['# 材料计算工作台 · 06 计算手册与排错','',
  '本手册按实际插件流程整理。报错先区分输入、电子收敛、离子收敛还是作业资源。论坛为具体案例与诊断线索，参数不能不加验证地照搬。',''];
 for(const [a,b] of g.intro||[])lines.push('- **'+a+'**：'+b);
 lines.push('');
 const link=k=>{const r=g.refs[k];return '['+r[0]+'：'+r[1]+']('+r[2]+')';};
 for(const s of g.sections){
  lines.push('## '+s.label+'：'+s.title,'','**准备**：'+s.input,'','### 操作步骤','');
  s.steps.forEach(([a,b],i)=>lines.push((i+1)+'. **'+a+'**：'+b));
  lines.push('','**验收**：'+s.accept,'','### 相关命令（按任务选择，非整段照跑）','','```bash',...s.cmd,'```','','### 报错与处理','');
  for(const [title,c,...r] of s.issues){
   lines.push('#### '+title,'','**先检查**：'+c,'');
   const a=g.alternatives[title]||[];a.forEach(([h,b])=>lines.push('- **'+h+'**：'+b));
   if(a.length)lines.push('');
   lines.push('依据：'+r.map(link).join('；'),'');
  }
  lines.push('流程来源：'+s.refs.map(link).join('；'),'');
 }
 lines.push('## 中英文术语速查','');
 for(const [cn,en,m] of g.glossary)lines.push('- **'+cn+'**（'+en+'）：'+m);
 return lines.join('\n')+'\n';
}
function guideMatch(v,terms){
 const h=v.toLowerCase().normalize('NFKC');
 return terms.every(k=>h.includes(k));
}
function mountGuide(ctx,g,state){
 const {$,button,download,field,links,note,row,bar}=ctx;
 const output=$('div',{class:'guide-results'});
 const search=$('input',{type:'search',class:'box',placeholder:'例：BRMIX、ZBRENT、虚频、CI-NEB、WAVEDER、pH'});
 search.value=state.q;
 const counter=$('div',{role:'status',class:'guide-counter'});
 const focus=$('div',{class:'guide-nav','aria-label':'手册章节'});
 const title=$('div',{class:'guide-hero'},
  $('div',{},$('div',{class:'tag'},'VASP WORKBENCH / REFERENCE'),$('h2',{},'06　计算手册与排错'),
   $('p',{},'五个工作台，每一项都有输入、操作顺序、验收条件、排错路径与原始依据。')),
  button('下载离线手册 Markdown',()=>download(guideManual(g),'计算流程与排错手册.md','text/markdown;charset=utf-8')));
 const triage=$('div',{class:'guide-triage'},...(g.intro||[]).map(([h,b,id])=>$('article',{class:'guide-info'},$('strong',{},h),$('p',{},b),button('查看对应诊断',()=>{state.section=id;clear();render();}))));
 const main=$('section',{class:'guide'},title,triage,
  $('div',{class:'guide-tools'},field('搜索流程、术语或报错',search),focus,counter),output);
 const refs=ids=>$('div',{class:'guide-links'},...[...new Set(ids)].map(k=>{
  const r=g.refs[k];return links(r[0]+' · '+r[1],r[2]);
 }));
 const clear=()=>{state.q='';search.value='';};
 function chip(label,active,fn){const b=button(label,fn,active);b.setAttribute('aria-pressed',String(active));return b;}
 const fold=(text,...nodes)=>{const d=$('details',{class:'guide-issue'},$('summary',{},text),...nodes);return d;};
 function render(){
  triage.hidden=state.section!=='all'||!!state.q.trim();
  const terms=state.q.trim().normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
  const issuesOnly=state.section==='errors';
  focus.replaceChildren(
    chip('全部流程',state.section==='all',()=>{state.section='all';clear();render();}),
    ...g.sections.map(s=>chip(s.label,state.section===s.id,()=>{state.section=s.id;clear();render();})),
    chip('只看排错',issuesOnly,()=>{state.section='errors';render();}),
    chip('术语速查',state.section==='terms',()=>{state.section='terms';clear();render();}));
  let n=0,m=0;const fragment=document.createDocumentFragment();
  for(const s of g.sections){
   if(!['all','errors',s.id].includes(state.section))continue;
   const ok=guideMatch([s.label,s.title,s.input,...s.steps.flat(),s.accept,...s.cmd].join(' '),terms);
   const matched=s.issues.filter(([t,body,...r])=>guideMatch([s.label,t,body,...(g.alternatives[t]||[]).flat(),...r.map(k=>g.refs[k][1])].join(' '),terms));
   if((issuesOnly||!ok)&&!matched.length)continue;
   n++;m+=matched.length;
   const top=$('header',{class:'guide-section-title'},
     $('div',{},$('div',{class:'guide-kicker'},s.label),$('h3',{},s.title)),
     button('转到对应工作台',()=>ctx.go(s.id)));
   const c=$('article',{class:'guide-card'},top);
   if(!issuesOnly&&ok){
    c.append(
     $('aside',{class:'guide-info'},$('strong',{},'开始前准备'),$('p',{},s.input)),
     $('h4',{},'计算步骤'),
     $('ol',{class:'guide-steps'},...s.steps.map(([a,b])=>$('li',{},$('strong',{},a),$('p',{},b)))),
     $('aside',{class:'guide-accept'},$('strong',{},'验收条件'),$('p',{},s.accept)),
     $('h4',{},'常用命令 · 只在对应作业目录执行'));
    for(const line of s.cmd){
     const code=$('input',{type:'text',value:line,class:'guide-command','aria-label':'命令：'+line,readonly:''});
     const action=button('复制',async()=>{try{await navigator.clipboard.writeText(line);action.textContent='已复制';}catch{code.focus();code.select();action.textContent='请按 Ctrl+C';}});
     c.append($('div',{class:'guide-command-row'},code,action));
    }
    c.append($('h4',{},'流程依据'),refs(s.refs));
   }
   if(matched.length){
    c.append($('h4',{},'常见错误 · 展开查看处理方案'));
    for(const [q,b,...r] of matched){
     const alt=g.alternatives[q]||[];
     const d=fold(q,$('p',{},$('strong',{},'先检查：'),b),
       alt.length?$('ol',{class:'guide-options'},...alt.map(([a,t])=>$('li',{},$('strong',{},a),$('p',{},t)))):null,
       $('p',{class:'guide-kicker'},'相关依据 / 案例'),refs(r));
     if(terms.length||issuesOnly)d.open=true;c.append(d);
    }
   }
   fragment.append(c);
  }
  if(state.section==='terms'||(terms.length&&state.section==='all')){
   const rows=g.glossary.filter(x=>guideMatch(x.join(' '),terms));
   if(rows.length){
    n++;fragment.append($('article',{class:'guide-card'},$('h3',{},'中英文术语速查'),
       $('dl',{class:'glossary'},...rows.flatMap(([cn,en,x])=>[$('dt',{},cn+' / '+en),$('dd',{},x)]))));
   }
  }
  if(!n)fragment.append(note('没有匹配项。可搜索英文代码，例如 EDDDAV，或换成现象，例如“虚频”。','warn'));
  output.replaceChildren(fragment);
  counter.textContent=(n?('显示 '+n+' 个章节或术语表 · '+m+' 条相关排错'):'没有匹配项')+'。论坛条目是具体案例，不能把其中的参数原样套用。';
 }
 search.oninput=()=>{state.q=search.value;render();};render();
 return main;
}

const crcTable=new Uint32Array(256);
for(let i=0;i<256;i++){let c=i;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;crcTable[i]=c>>>0;}
function checksum(a){let c=0xffffffff;for(const x of a)c=crcTable[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function zipBytes(files){
 const enc=new TextEncoder(),parts=[],index=[];let offset=0,directory=0,count=0;
 for(const [name,text] of Object.entries(files)){
  const n=enc.encode(name),body=enc.encode(String(text)),c=checksum(body);
  const local=new Uint8Array(30+n.length),d=new DataView(local.buffer);
  d.setUint32(0,0x04034b50,true);d.setUint16(4,20,true);d.setUint16(6,0x800,true);d.setUint16(12,33,true);
  d.setUint32(14,c,true);d.setUint32(18,body.length,true);d.setUint32(22,body.length,true);d.setUint16(26,n.length,true);local.set(n,30);
  const central=new Uint8Array(46+n.length),v=new DataView(central.buffer);
  v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint16(8,0x800,true);v.setUint16(14,33,true);
  v.setUint32(16,c,true);v.setUint32(20,body.length,true);v.setUint32(24,body.length,true);v.setUint16(28,n.length,true);v.setUint32(42,offset,true);central.set(n,46);
  parts.push(local,body);index.push(central);offset+=local.length+body.length;directory+=central.length;count++;
 }
 const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,count,true);e.setUint16(10,count,true);e.setUint32(12,directory,true);e.setUint32(16,offset,true);
 return [...parts,...index,end];
}

const surfaceDemo="Demo only - HMF connectivity over schematic ZnIn2S4\n1.0\n15 0 0\n0 15 0\n0 0 25\nZn In S C O H\n2 4 8 6 3 6\nSelective dynamics\nCartesian\n4.000000 4.000000 5.000000 F F F\n8.000000 8.000000 8.000000 T T T\n8.000000 4.000000 5.000000 F F F\n4.000000 8.000000 5.000000 F F F\n4.000000 4.000000 8.000000 T T T\n8.000000 4.000000 8.000000 T T T\n6.000000 6.000000 5.800000 F F F\n10.000000 6.000000 5.800000 F F F\n6.000000 10.000000 5.800000 F F F\n10.000000 10.000000 5.800000 F F F\n6.000000 6.000000 8.600000 T T T\n10.000000 6.000000 8.600000 T T T\n6.000000 10.000000 8.600000 T T T\n10.000000 10.000000 8.600000 T T T\n7.367730 8.131757 11.100000 T T T\n6.037270 7.699464 11.100000 T T T\n6.037270 6.300536 11.100000 T T T\n7.367730 5.868243 11.100000 T T T\n7.812715 9.501279 11.100000 T T T\n7.821985 4.470190 11.100000 T T T\n8.190000 7.000000 11.100000 T T T\n8.103191 10.395272 10.460000 T T T\n8.109371 3.585707 11.850000 T T T\n5.171622 8.328395 11.100000 T T T\n5.171622 5.671605 11.100000 T T T\n8.004305 10.090934 11.950000 T T T\n7.939412 4.108788 10.100000 T T T\n7.939412 4.108788 11.850000 T T T\n8.365855 2.796330 11.740000 T T T\n";

function mountSurface(host){
 const $=(tag,props={},...children)=>{
  const n=document.createElement(tag);
  for(const [k,v] of Object.entries(props)){
   if(k.startsWith('on'))n.addEventListener(k.slice(2),v);
   else if(k==='class')n.className=v;
   else n.setAttribute(k,String(v));
  }
  n.append(...children.filter(x=>x!=null).map(x=>typeof x==='object'?x:String(x)));return n;
 };
 const shadow=host.attachShadow({mode:'open'}), wrap=$('div',{class:'wrap'});
 shadow.append($('style',{},`
 :host{display:block;height:100%;color:#193338}*{box-sizing:border-box}.wrap{height:100%;overflow:auto;background:#edf3f2;padding:22px;line-height:1.5;font:14px/1.5 system-ui,"Microsoft YaHei",sans-serif}.lim{max-width:1380px;margin:auto}.hero{padding:27px;border-radius:17px;color:#ebfff8;background:linear-gradient(110deg,#102d30,#205251);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}h1{margin:2px 0 6px;font-size:28px;letter-spacing:.03em}.tag{font-size:12px;color:#86ddd1;font-weight:700}.hero p{margin:0;color:#c4e3df}.nav{display:flex;gap:7px;flex-wrap:wrap;padding:14px 0}.nav button{font-weight:700}.grid{display:grid;grid-template-columns:minmax(0,1.12fr) minmax(320px,.88fr);gap:12px;align-items:start}.card{background:white;border:1px solid #d6e3e0;border-radius:14px;padding:17px;margin:0 0 12px}h2{font-size:18px;margin:0 0 7px}h3{font-size:15px;margin:12px 0 5px}.field{display:flex;flex-direction:column;gap:4px;margin:8px 0;font-weight:650;min-width:0}.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.row .field{flex:1 1 124px}.note{margin:7px 0;color:#4e6469}.hint{background:#edf7f5;border-radius:8px;padding:8px 11px;color:#275b54}.warn{background:#fff0e3;color:#79470e;padding:8px 11px;border-radius:8px}.err{background:#fce7e5;color:#861f15;padding:8px 11px;border-radius:8px;margin:5px 0}.box{width:100%;padding:8px 9px;border:1px solid #b6cac7;border-radius:7px;background:#fff;color:#15383a;font:inherit;font-weight:400}textarea.box{min-height:76px;resize:vertical}button,.link{appearance:none;font:inherit;cursor:pointer;border:1px solid #adc7c2;background:#fff;color:#174744;border-radius:8px;padding:7px 12px;text-decoration:none;text-align:center}button:hover,.link:hover{background:#e0eeec}button.primary,button.active{background:#1d6860;color:#fff;border-color:#1d6860}button:disabled{opacity:.47;cursor:not-allowed}button:focus-visible,.link:focus-visible,.box:focus-visible{outline:2px solid #16746a;outline-offset:2px}.btns{display:flex;gap:7px;flex-wrap:wrap;align-items:center;margin:9px 0}.file{display:none}.viewer{display:block;width:100%;height:415px;border-radius:10px;border:1px solid #d1dce5;background:#fbfcfe;cursor:grab;touch-action:none}.viewer:active{cursor:grabbing}.twrap{overflow:auto;max-height:435px}table{border-collapse:collapse;width:100%;font-size:13px}th,td{text-align:left;border-bottom:1px solid #dce9e7;padding:7px 8px;white-space:nowrap}th{position:sticky;top:0;background:#e8f1ef;z-index:1}tr:hover td{background:#f2f8f7}.small{font-size:12px}.atom-chip{display:inline-flex;align-items:center;gap:4px;padding:3px 5px;color:#395273}.atom-chip span{width:10px;height:10px;border-radius:50%;border:.6px solid #627389}summary{cursor:pointer;font-weight:700;padding:7px 0}code{font-family:monospace}input[type=checkbox]{accent-color:#1d6860}a{color:#11685f}.mono{font-family:monospace}.kpi{display:flex;gap:9px;flex-wrap:wrap}.kpi span{background:#edf7f5;padding:4px 8px;border-radius:6px}.fill{width:100%}.selrow td{background:#edf7f5}.progress{color:#294b43;font-weight:650}.pre{white-space:pre-wrap}.hero input{min-width:190px}

 .guide-triage{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:9px;margin-top:10px}.guide-triage[hidden]{display:none}.guide-shortcut{display:flex;justify-content:flex-end;margin:0 0 9px}.guide-hero{display:flex;justify-content:space-between;align-items:center;gap:15px;flex-wrap:wrap;background:#193b41;color:#e9fff8;padding:22px;border-radius:12px}.guide-hero h2{font-size:23px;margin:6px 0}.guide-hero p{margin:0;color:#c9e5e1}.guide-tools{background:#f8fcfb;padding:12px 15px;border:1px solid #cddfdb;border-radius:11px;margin:12px 0}.guide-tools .field{margin:0 0 10px;max-width:700px}.guide-nav,.guide-links{display:flex;flex-wrap:wrap;gap:6px}.guide-nav button{padding:5px 10px}.guide-counter{margin-top:9px;color:#456365;font-size:12px}.guide-results{display:grid;gap:13px}.guide-card{background:white;border:1px solid #cfdedb;border-radius:12px;padding:17px 19px}.guide-section-title{display:flex;justify-content:space-between;gap:10px;align-items:center}.guide-card h3{font-size:18px;margin:3px 0 10px}.guide-card h4{font-size:14px;margin:14px 0 7px;color:#1c5452}.guide-card p{margin:4px 0 9px}.guide-kicker{color:#497473;font-size:12px;font-weight:700}.guide-info,.guide-accept{background:#f0f6f5;border-left:3px solid #4b9089;border-radius:6px;padding:9px 12px;margin:8px 0}.guide-accept{background:#ecf8ee;border-color:#477d50}.guide-steps,.guide-options{padding-left:24px;margin:4px 0 10px}.guide-steps li,.guide-options li{padding-left:4px;margin:7px 0}.guide-command-row{display:flex;align-items:center;gap:6px;margin:5px 0}.guide-command{width:min(100%,740px);min-width:0;font:12px monospace;padding:7px;border:1px solid #c3d4cf;background:#f1f8f6;color:#204644;border-radius:6px}.guide-links .link{font-size:12px;text-align:start;padding:4px 8px;color:#205e58}.guide-issue{background:#fbfdfb;border:1px solid #dae7e1;border-radius:7px;padding:0 11px 4px;margin:7px 0}.guide-issue summary{color:#173e42}.glossary dt{font-weight:700;margin:8px 0}.glossary dd{margin:0 0 0 10px}.guide-card h3,.guide-issue p,.guide-info p{overflow-wrap:anywhere}
 @media(max-width:850px){.grid{grid-template-columns:minmax(0,1fr)}.wrap{padding:10px}.hero{padding:18px}.viewer{height:240px}}
 `),wrap);
 const guideState={section:'all',q:''};
 const defaults={mode:'perturb',amp:'.15',mol:'',anchors:'',height:'2.15',depth:'1.5',limit:'36',near:'3.8',face:'top',elems:'',custom:'',bridges:true,hollows:true};
 let p={name:'新建计算项目',seed:'',extra:[],cfg:{...defaults},vasp:{encut:'500',ediff:'1e-6',force:'.025',mesh:'3 3 3',d3:false,period:'bulk',spin:'1',moments:''},records:{},ends:{a:'',b:'',n:'5',group:'',ok:false},temp:'298.15',match:false,notes:'',demo:false};
 let candidates=null, pane='search', picked='manual-000', pickedRows=new Set(), overlay='', running=false;
 let els={}, view={x:-.30,y:.26,scale:1,dx:0,dy:0}, cancelDraw=null, band=null;
 const drawing={mode:'auto',rules:'',factor:'1.12',pbc:true,cell:false,fitCell:false,bg:'light',style:'ball',sphere:'1.0',axes:true};
 const sched={name:'vasp-task',ranks:'8',cpu:'1',wall:'08:00:00',part:'',account:'',parallel:'4'};
 function msg(text,bad=false){overlay=String(text);if(els.notice){els.notice.className=bad?'err':'hint';els.notice.textContent=overlay;els.notice.hidden=!overlay;}}
 function guarded(fn){return async (ev)=>{try{await fn(ev);}catch(e){msg(e.message||String(e),true);}};}
 const button=(title,fn,primary=false)=>$('button',{type:'button',class:primary?'primary':'',onclick:guarded(fn)},title);
 const field=(label,n)=>{n.setAttribute('aria-label',label);return $('label',{class:'field'},label,n);};
 function form(model,k,type='text',attrs={}){
  const n=$('input',{type,class:'box',...attrs});n.value=model[k]??'';n.oninput=()=>model[k]=n.value;return n;
 }
 function area(model,k,attrs={}){
  const n=$('textarea',{class:'box',...attrs});n.value=model[k]??'';n.oninput=()=>model[k]=n.value;return n;
 }
 function select(model,k,opts,onchange){
  const n=$('select',{class:'box'},...opts.map(([value,text])=>$('option',{value},text)));n.value=model[k];n.onchange=()=>{model[k]=n.value;onchange?.();};return n;
 }
 function check(text,model,k,change){
  const n=$('input',{type:'checkbox'});n.checked=!!model[k];n.onchange=()=>{model[k]=n.checked;change?.();};return $('label',{class:'row'},n,text);
 }
 const card=(title,...children)=>$('section',{class:'card'},$('h2',{},title),...children);
 const row=(...c)=>$('div',{class:'row'},...c), note=(t,c='note')=>$('p',{class:c},t), bar=(...c)=>$('div',{class:'btns'},...c);
 const detail=(s,...children)=>$('details',{},$('summary',{},s),...children);
 function picker(label,onFile,{multi=false,dir=false,accept}={}){
  const f=$('input',{type:'file',class:'file',...(multi?{multiple:''}:{}),...(dir?{webkitdirectory:''}:{}),...(accept?{accept}:{}),'aria-label':label});
  f.onchange=guarded(async()=>{const list=[...f.files];f.value='';if(list.length)await onFile(list);});
  const b=button(label,()=>f.click());return $('span',{},b,f);
 }
 function download(data,filename,kind){const url=URL.createObjectURL(new Blob(Array.isArray(data)?data:[data],{type:kind}));const e=$('a',{href:url,download:filename});shadow.append(e);e.click();e.remove();setTimeout(()=>URL.revokeObjectURL(url),15000);}
 const json=(x)=>JSON.stringify(x,null,2)+'\n';
 function pack(files,name){download(zipBytes(files),name+'.zip','application/zip');}
 const read=async(f,max=200*1024*1024)=>{if(f.size>max)fail('文件过大：'+f.name+'。请用更小的输入或分批导入。');return f.text();};
 const links=(title,url)=>$('a',{class:'link',href:url,target:'_blank',rel:'noopener noreferrer'},title);
 function activeCandidates(){if(!candidates?.keep.length)fail('请先生成候选结构。');if(p.seed!==candidates.seed||dims()!==candidates.dims)fail('结构或周期性已变更，请重新生成候选。');return candidates.keep;}
 function recID(){const xs=activeCandidates(), x=xs.find(q=>q.id===picked);if(!x)fail('请选择候选。');return x;}
 function dims(){return p.vasp.period==='bulk'?3:p.vasp.period==='molecule'?0:2;}
 const makeCandidates=(st,cfg,extra,d)=>cfg.mode==='perturb'?variations(st,cfg,d):cfg.mode==='manual'?manualSet(st,extra,cfg.mol):sample(st,cfg);
 function doSample(){
  const s=structure(p.seed);
  if(p.cfg.mode==='surface'&&p.vasp.period!=='slab')fail('吸附位点搜索要求薄片模式。其他体系可用局部扰动或导入手工候选。');
  const c=makeCandidates(s,p.cfg,p.extra,dims());
  c.seed=p.seed;c.cfg=json(p.cfg);c.extra=p.extra.slice();c.dims=dims();
  const changed=!candidates||candidates.seed!==c.seed||candidates.cfg!==c.cfg||json(candidates.extra)!==json(c.extra)||candidates.dims!==c.dims;
  if(candidates&&changed&&Object.keys(p.records).length&&!window.confirm('重新搜索会改变候选编号，是否清除本项目中已导入的结果？'))return;
  if(changed){p.records={};p.match=false;}
  candidates=c;picked='manual-000';pickedRows=new Set(c.keep.filter(x=>!x.seedClash).map(x=>x.id));view={x:-.35,y:.3,scale:1,dx:0,dy:0};
  render();msg(c.keep.length>1?'生成 '+(c.keep.length-1)+' 个新构型，另保留手建原始构型。几何初筛不等于能量排名。':'未找到额外通过碰撞检查的构型。可调高起始高度、修改锚点或位点。');
 }
 function useDemo(){
  if(Object.keys(p.records).length&&!window.confirm('演示会替换当前工作台数据。是否继续？'))return;
  p.seed=surfaceDemo;p.name='演示 · 5-HMF / ZnIn₂S₄';p.cfg={...defaults,mode:'surface',mol:'15-29',anchors:'21,22,23'};p.vasp.period='slab';p.vasp.mesh='3 3 1';p.extra=[];p.demo=true;p.records={};candidates=null;
  doSample();
 }
 function viewControls(st,active){
  const painter=$('canvas',{class:'viewer','aria-label':'可旋转三维球棍模型'});
  const inf=note(st?'点击两个原子可查看距离。':'','small hint');
  const repaint=()=>{cancelDraw?.();cancelDraw=rotateView(painter,st,active,inf);};
  const ui=detail('显示、成键和晶胞',
   row(field('原子样式',select(drawing,'style',[['ball','球棍'],['space','空间填充'],['wire','线框']],repaint)),
   field('成键方式',select(drawing,'mode',[['auto','自动 + 元素对覆盖'],['custom','只显示指定元素对'],['ads','仅吸附物及接触键'],['off','不显示键']],repaint)),
   field('背景',select(drawing,'bg',[['light','VESTA 风格白底'],['dark','暗底']],repaint))),
   row(check('画晶胞',drawing,'cell',repaint),check('视图缩放包含真空晶胞',drawing,'fitCell',repaint),check('画周期边界键',drawing,'pbc',repaint),check('方向坐标轴',drawing,'axes',repaint)),
   row(field('原子大小系数',form(drawing,'sphere')),field('自动判键半径系数',form(drawing,'factor'))),
   field('按元素对指定成键距离 / Å',area(drawing,'rules',{placeholder:'Zn S 1.80 2.65\nIn S 2.00 2.90\nZn In 0 0  （隐藏时只写前四列）'})),
   bar(button('应用成键/样式',()=>{if(st)modelBonds(st,drawing,active,dims());range(drawing.sphere,.4,2.4,'大小系数');repaint();}),
       button('重置视角',()=>{view={x:-.30,y:.26,scale:1,dx:0,dy:0};repaint();}),
       button('另存结构图 PNG',()=>{painter.toBlob(b=>{if(b)download(b,'structure.png','image/png');});})),
   note('成键按几何距离展示，不等于电子结构判定；键长区间以 Å 为单位。'));
  const legend=st?row(...st.species.map(e=>$('span',{class:'atom-chip'},$('span',{style:'background:'+(VIEW_COLORS[e]||'#998bae')},''),e))):null;
  repaint();return $('div',{},painter,inf,legend,ui);
 }
 function rotateView(canvas,st,md,inf){
  let ro=null, bonds=[], error='';
  try{if(st)bonds=modelBonds(st,drawing,md,dims());}catch(e){error=e.message;}
  let selected=[], pickers=[];
  const shade=(hex,q)=>{const x=parseInt(hex.slice(1),16);return '#'+[16,8,0].map(h=>Math.round(Math.max(0,Math.min(255,((x>>h)&255)*q+(q>1?(q-1)*125:0)))).toString(16).padStart(2,'0')).join('');};
  const draw=()=>{
   if(!canvas.isConnected)return;
   const r=canvas.getBoundingClientRect(),d=window.devicePixelRatio||1, w=r.width,H=r.height;if(!w||!H)return;
   canvas.width=Math.ceil(w*d);canvas.height=Math.ceil(H*d);const g=canvas.getContext('2d');g.scale(d,d);
   const dark=drawing.bg==='dark',bg=dark?'#192a39':'#fbfcfe', fg=dark?'#dbe9f5':'#344862';
   g.fillStyle=bg;g.fillRect(0,0,w,H);g.font='12px system-ui';
   if(!st){g.fillStyle=fg;g.fillText('导入结构后可旋转、缩放和调整成键',13,25);return;}
   const origin=st.a[0]?.r||[0,0,0];
   const cellF=frac(st.I,origin).map((v,i)=>i<dims()?Math.floor(v+.000001):0);
   const o=cart(st.L,cellF);
   const cellPts=Array.from({length:8},(_,i)=>add(o,cart(st.L,[i&1,(i>>1)&1,(i>>2)&1])));
   const mid=mul(st.a.reduce((v,a)=>add(v,a.r),[0,0,0]),1/st.a.length);
   const bounds=drawing.cell&&drawing.fitCell&&dims()?st.a.map(a=>a.r).concat(cellPts):st.a.map(a=>a.r);
   const rad=Math.max(...bounds.map(a=>norm(sub(a,mid))),1), sc=Math.min(w,H)*.47/rad*view.scale;
   const transform=q=>rotate(rotate(q,[0,0,1],view.y),[1,0,0],view.x+1.04);
   const point=p=>{const q=transform(sub(p,mid));return [w/2+view.dx+q[0]*sc,H/2+view.dy-q[1]*sc,q[2]];};
   const renderQueue=[];
   const segment=(a,b,c1,c2,width,type='bond')=>{
    const z=(a[2]+b[2])/2;renderQueue.push({z,draw:()=>{
     g.lineCap=type==='cell'?'butt':'round';
     if(type==='cell'){g.setLineDash([4,3]);g.strokeStyle=dark?'#819cb4aa':'#7f8fa9a6';g.lineWidth=1.1;}
     else{
      g.setLineDash([]);const dx=b[0]-a[0],dy=b[1]-a[1],k=Math.max(.1,Math.hypot(dx,dy));
      const grad=g.createLinearGradient((a[0]+b[0])/2-dy*width/(2*k),(a[1]+b[1])/2+dx*width/(2*k),(a[0]+b[0])/2+dy*width/(2*k),(a[1]+b[1])/2-dx*width/(2*k));
      let c=c1;
      if(k<.15)c=c2||c;
      grad.addColorStop(0,shade(c,.55));grad.addColorStop(.47,shade(c,1.2));grad.addColorStop(1,shade(c,.74));
      g.strokeStyle=grad;g.lineWidth=width;
     }
     g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke();g.setLineDash([]);
    }});
   };
   if(drawing.cell&&dims())for(let i=0;i<8;i++)for(const mask of [1,2,4])if(!(i&mask))segment(point(cellPts[i]),point(cellPts[i|mask]),'',null,1,'cell');
   const col=e=>VIEW_COLORS[e]||'#9d83ac';
   const pts=st.a.map((a,i)=>({i,a,q:point(a.r)}));
   if(drawing.style!=='space')for(const {i,j,d,n,pbc} of bonds){
    const a=st.a[i],b=st.a[j], width=drawing.style==='wire'?1.75:Math.max(2.2,Math.min(10,.122*sc*(cr(a.e)+cr(b.e))));
    const u=pts[i].q, v=pts[j].q;
    if(!pbc){
     const m=point(add(a.r,mul(d,.5)));
     segment(u,m,col(a.e),null,width);segment(m,v,col(b.e),null,width);
    }else{
     segment(u,point(add(a.r,mul(d,.5))),col(a.e),null,width);
     segment(v,point(sub(b.r,mul(d,.5))),col(b.e),null,width);
    }
   }
   pickers=[];
   for(const {i,a,q} of pts){
    const [x,y,z]=q, scale=Math.max(.4,Math.min(2.4,+drawing.sphere||1));
    const sz=drawing.style==='space'?(cr(a.e)+.4)*sc*.71:drawing.style==='wire'?3.2:cr(a.e)*sc*.47;
    const ra=Math.min(48,Math.max(3.2,sz*scale));
    pickers.push({i,x,y,z,r:ra});
    renderQueue.push({z:z+.002,draw:()=>{
     const c=col(a.e), grad=g.createRadialGradient(x-ra*.34,y-ra*.37,ra*.09,x,y,ra);
     grad.addColorStop(0,shade(c,1.65));grad.addColorStop(.36,shade(c,1.16));grad.addColorStop(.72,c);grad.addColorStop(1,shade(c,.48));
     g.beginPath();g.arc(x,y,ra,0,2*Math.PI);g.fillStyle=grad;g.fill();g.strokeStyle=selected.includes(i)?(dark?'#caffff':'#087a87'):shade(c,.51);g.lineWidth=selected.includes(i)?2.2:.6;g.stroke();
    }});
   }
   renderQueue.sort((a,b)=>a.z-b.z).forEach(x=>x.draw());
   if(drawing.axes){
    const origin=[29,H-28];
    for(const [i,[lab,c]] of [['a','#d15751'],['b','#3c9866'],['c','#496ccf']].entries()){
     const v=transform(unit(st.L[i])), x=origin[0]+v[0]*20, y=origin[1]-v[1]*20;
     g.strokeStyle=c;g.fillStyle=c;g.lineWidth=1.7;g.beginPath();g.moveTo(...origin);g.lineTo(x,y);g.stroke();g.fillText(lab,x+2,y);
    }
   }
   g.fillStyle=fg;g.fillText(error||'拖动旋转 · 滚轮缩放 · Shift+拖动平移',11,21);
   g.fillText(st.atoms+' 原子 · '+bonds.length+' 条几何键',11,39);
   if(canvas._hover&&!canvas._drag){
    const at=hit(...canvas._hover);if(at){g.fillStyle=fg;g.fillText(st.a[at.i].e+' #'+(at.i+1),w-83,21);}
   }
  };
  const hit=(x,y)=>pickers.filter(q=>Math.hypot(x-q.x,y-q.y)<=q.r+3).sort((a,b)=>b.z-a.z)[0];
  let sx=0,sy=0, moved=false;
  canvas.onpointerdown=e=>{canvas._drag=true;moved=false;sx=e.clientX;sy=e.clientY;canvas.setPointerCapture(e.pointerId);};
  canvas.onpointercancel=()=>{canvas._drag=false;};
  canvas.onpointerup=e=>{canvas._drag=false;
   if(!moved&&st){const at=hit(e.offsetX,e.offsetY);if(at){
    if(selected.length===2||!selected.length)selected=[at.i];else if(selected[0]!==at.i)selected.push(at.i);
    if(inf){const u=selected.map(i=>st.a[i].e+' #'+(i+1)).join(' – ');
     inf.textContent=selected.length===2?u+'：'+norm(mic(st,sub(st.a[selected[1]].r,st.a[selected[0]].r),drawing.pbc?dims():0)).toFixed(3)+' Å':u+'，再选一个原子量距离。';
    }
   }}draw();};
  canvas.onpointerleave=()=>{canvas._hover=null;draw();};
  canvas.onpointermove=e=>{if(canvas._drag){
   const dx=e.clientX-sx,dy=e.clientY-sy;
   if(Math.abs(dx)+Math.abs(dy)>2||moved){
    moved=true;if(e.shiftKey){view.dx+=dx;view.dy+=dy;}else{view.y+=dx*.013;view.x+=dy*.012;}
    sx=e.clientX;sy=e.clientY;
   }
   }canvas._hover=[e.offsetX,e.offsetY];draw();};
  canvas.onwheel=e=>{e.preventDefault();view.scale=Math.max(.37,Math.min(7,view.scale*Math.exp(-e.deltaY*.001)));draw();};
  if(typeof ResizeObserver!=='undefined'){ro=new ResizeObserver(draw);ro.observe(canvas);}requestAnimationFrame(draw);
  return ()=>ro?.disconnect();
 }
 function scheduling(){return detail('Slurm 资源与计算并行（可选）',row(field('MPI ranks',form(sched,'ranks')),field('每 rank CPU',form(sched,'cpu')),field('时限',form(sched,'wall')),field('分区',form(sched,'part')),field('账户',form(sched,'account')),field('数组最大并发',form(sched,'parallel'))));}
 function staticDetails(title,...content){const d=detail(title,...content);d.open=rankState.basis==='static';return d;}
 function vaspCard(){
  return detail('VASP 模板参数 · 默认 PBE，不替你判断收敛',
    row(field('ENCUT / eV',form(p.vasp,'encut')),field('EDIFF / eV',form(p.vasp,'ediff')),field('力阈值 / eV Å⁻¹',form(p.vasp,'force')),field('Γ 网格',form(p.vasp,'mesh'))),
    row(field('自旋',select(p.vasp,'spin',[['1','非自旋'],['2','共线自旋']],null)),field('MAGMOM（自旋时按原子编号）',form(p.vasp,'moments','text',{placeholder:'例如 30*0 2*4'}))),
    check('加入 D3(BJ)（IVDW = 12；同一比较组保持一致）',p.vasp,'d3'),
    note('固定晶胞；保留 POSCAR 中的 Selective dynamics。体系有 SOC、缺陷电荷、偶极修正、显式/隐式溶剂等需求时，先按自己的收敛测试设置模板。'));
 }
 const profile=(packName,kind,files,cases,extra={})=>pack({...files,'manifest.json':json({schema:'surface-reaction/1',kind,cases,...extra}),'run_surface.py':SURFACE_SERVER,'运行说明.txt':SHELL_GUIDE},packName);
 function exportAds(){
  const rows=activeCandidates().filter(x=>pickedRows.has(x.id));if(!rows.length)fail('请至少勾选一个候选。');if(rows.some(x=>x.seedClash))fail('手建初始构型有严重短接触，不参与批量提交。请检查分子编号、越界或修复几何。');
  if(p.demo)fail('示例的 ZnIn₂S₄ 是示意薄片，不可作为 VASP 作业导出。请导入手建真实模型。');
  const q=setup({...p.vasp,atoms:rows[0].st.atoms}), files={};
  for(const x of rows){
   files[x.id+'/POSCAR']=writePOS(x.st,x.id+' '+x.kind);
   files[x.id+'/INCAR']=incText({...q.base,IBRION:2,NSW:220,EDIFFG:-q.f});
   files[x.id+'/KPOINTS']=q.K;
  }
  files['screen_results.py']=SCREEN_SERVER;
  files['cases.txt']=rows.map(x=>x.id).join('\n')+'\n';
  files['submit-array.slurm']=slurmOutput(sched,rows.length)+'mapfile -t cases < cases.txt\npython3 run_surface.py run "${cases[$SLURM_ARRAY_TASK_ID]}"\n';
  profile('adsorption-relax','relax',files,rows.map(x=>x.id),{sample:rows.map(({st,...x})=>x)});
  msg('已导出 '+rows.length+' 个候选的 VASP 输入。先统一设置进行松弛，再导回 CONTCAR 与 OUTCAR 排名。');
 }
 function getPreview(){
  const x=candidates?.seed===p.seed&&candidates.dims===dims()?candidates.keep.find(x=>x.id===picked):null;
  if(x){const a=p.records[x.id]?.geom;return a?structure(a):x.st;}
  try{return p.seed?structure(p.seed):null;}catch{return null;}
 }
 function search(){
  const x=p.cfg, opts=$('div',{},
   field('吸附分子原子编号（1 开始，例 33-48）',form(x,'mol','text',{placeholder:'必填，使用 POSCAR 原子行顺序'})),
   field('锚点原子编号（留空选分子内 O/N/S/P）',form(x,'anchors','text',{placeholder:'例如 39,42,44'})),
   row(field('表面方向',select(x,'face',[['top','上表面 (+a×b)'],['bottom','下表面 (−a×b)']],null)),field('起始高度 / Å',form(x,'height')),field('新构型数上限',form(x,'limit'))),
   detail('位点、空位与采样选项',row(field('表层深度 / Å',form(x,'depth')),field('桥/空穴邻距 / Å',form(x,'near')),field('限制表层元素',form(x,'elems','text',{placeholder:'例如 Zn, In, S'}))),
    check('生成桥位',x,'bridges'),check('生成三原子空穴位',x,'hollows'),
    field('手动/硫空位坐标（分数坐标，每行 x y z）',area(x,'custom',{placeholder:'例如 0.33 0.42 0.55'})),
    note('空位需指定坐标，不自动判定缺陷。以你建的分子为刚体，围绕锚点采样，保留原来的晶胞和原子编号。')));
  const cs=card('导入结构、选择搜索方式',
   bar(picker('导入 POSCAR / CONTCAR',async([f])=>{const txt=await read(f,2e6);structure(txt);p.seed=txt;p.demo=false;render();msg('结构已读入，请确认周期边界与搜索方式。');}),
       picker('导入分子 XYZ',async([f])=>{const txt=await read(f,2e6);p.seed=fromXYZ(txt);p.vasp.period='molecule';p.vasp.mesh='1 1 1';p.cfg.mode='perturb';p.demo=false;render();msg('已按元素重组编号并装入分子盒，额外留 10 Å 真空；请先核对编号和真空收敛。');}),
       picker('在当前薄片上放置 XYZ 分子',async([f])=>{
        if(!p.seed.trim())fail('先导入洁净薄片的 POSCAR。');
        if(p.cfg.mol.trim())fail('当前项目已标记吸附分子；如要放置新分子，请先用洁净薄片并清空吸附分子编号。');
        const x=combineAds(p.seed,await read(f,2e6),p.cfg.face);p.seed=x.poscar;p.cfg.mol=x.mol;p.cfg.anchors='';p.cfg.mode='surface';p.vasp.period='slab';p.vasp.mesh='3 3 1';p.demo=false;render();
        msg('已放置分子作搜索初猜。元素分组改变了编号，吸附物新编号：'+x.mol+'。请复核表面和锚点。');
       }),button('载入 5-HMF 演示',useDemo)),
   row(field('结构周期性',select(p.vasp,'period',[['slab','薄片 / 表面（ab 周期）'],['bulk','体相 / 三维周期'],['molecule','分子 / 团簇（非周期路径）']],()=>{
    p.vasp.mesh=p.vasp.period==='bulk'?'3 3 3':p.vasp.period==='molecule'?'1 1 1':'3 3 1';
    if(p.vasp.period!=='slab'&&x.mode==='surface')x.mode='perturb';render();
   })),
   field('结构搜索方式',select(x,'mode',[['surface','吸附位点与分子取向'],['perturb','通用局部构型扰动'],['manual','手工候选并行优化']],render))),
   field('POSCAR 或 CONTCAR 文本',(()=>{const a=area(p,'seed',{rows:'5',spellcheck:'false'});a.classList.add('mono');a.addEventListener('input',()=>p.demo=false);return a;})()),
   x.mode==='surface'?opts:x.mode==='perturb'?$('div',{},row(field('活动原子（留空 = 所有可移动原子）',form(x,'mol','text',{placeholder:'例 3,7,21-24'})),field('最大扰动 / Å',form(x,'amp')),field('新构型数上限',form(x,'limit'))),
      note('对结构做有限的坐标扰动，保留晶胞和原子排序。不自动搜索未知组成、晶胞、反应机理或全局最小值。')):
      $('div',{},bar(picker('批量导入手工候选结构',async fs=>{if(fs.length>180)fail('最多 180 个手工候选。');const txt=await Promise.all(fs.map(f=>read(f,2e6)));txt.forEach(structure);p.extra=txt;render();},{multi:true})),note('当前已导入 '+p.extra.length+' 个；仅支持同晶胞、组成、元素顺序和约束的一组。'),
       field('用于重复构型对比的原子（默认全体）',form(x,'mol'))),
   bar(button('搜索/整理候选构型',async()=>{if(running)return;running=true;msg('正在检查几何并生成候选…');await new Promise(r=>setTimeout(r,25));try{doSample();}finally{running=false;}},true)),vaspCard(),scheduling());
  const st=getPreview(), rhs=card('三维结构预览',viewControls(st,candidates?.seed===p.seed?candidates.mol:[]),note(st?st.atoms+' 原子 · '+st.species.join(' / ')+' · '+picked:'等待导入模型。'));
  if(!candidates||candidates.seed!==p.seed||candidates.dims!==dims())return $('div',{class:'grid'},cs,rhs);
  if(p.demo)rhs.append(note('结构仅用于试界面，不是可计算的 ZnIn₂S₄ 晶面。','warn'));
  const labels={seed:'手建',top:'顶位',bridge:'桥位',hollow:'空穴',manual:'指定',variant:'局部扰动',import:'手工导入'};
  const t=table(['导出','编号','位点','锚点','角度 / 倾角','最近接触 / Å'],candidates.keep.map(x=>{
   const n=$('input',{type:'checkbox','aria-label':'选中 '+x.id});n.checked=pickedRows.has(x.id);n.onchange=()=>n.checked?pickedRows.add(x.id):pickedRows.delete(x.id);
   return [n,button(x.id,()=>{picked=x.id;render();}),labels[x.kind]+' · '+x.desc+(x.seedClash?' · 严重短接触':''),x.anchor||'—',x.angle==null?'—':x.angle+'° / '+x.tilt+'°',x.score==null?'—':x.score.toFixed(2)];
  }));
  return $('div',{},$('div',{class:'grid'},cs,rhs),card('候选结构 · 几何筛选，不作能量承诺',
   $('div',{class:'kpi'},...['位点 '+candidates.searched+'/'+candidates.nsites,'采样组合 '+candidates.tried+'/'+candidates.possible,'碰撞 '+candidates.clashes,'重复 '+candidates.duplicate,'保留 '+candidates.keep.length].map(y=>$('span',{},y))),
   note('有限几何采样不能证明全局最低；可补充手工候选。请在相同物理设置下优化后，再用能量排序。'),
   bar(button('全选',()=>{pickedRows=new Set(candidates.keep.map(x=>x.id));render();}),button('清空选择',()=>{pickedRows.clear();render();}),
    button('下载当前候选 POSCAR',()=>{const u=recID();download(writePOS(u.st,u.id),u.id+'.POSCAR','text/plain');}),button('导出所选 VASP 优化任务',exportAds,true)),t));
 }
 function table(cols,rows){
  return $('div',{class:'twrap'},$('table',{},$('thead',{},$('tr',{},...cols.map(x=>$('th',{scope:'col'},x)))), $('tbody',{},...rows.map(r=>$('tr',{},...r.map(x=>$('td',{},x)))))));
 }
 function validRecord(rec){return possibleMinimum(rec);}
 function fmt(x,d=4){return Number.isFinite(x)?x.toFixed(d):'—';}
 async function ingest(id,files,asFreq=false){
  const xs=activeCandidates(), x=xs.find(y=>y.id===id);if(!x)fail('没有识别到候选目录编号。');
  const r={...(p.records[id]||{})};
  for(const f of files){
   if(/^(?:CONTCAR)(?:\.|$)/i.test(f.name)&&!asFreq){
    const txt=await read(f,2e6), s=structure(txt);comparable(x.st,s);
    if(s.a.some((a,i)=>a.f.join()!==x.st.a[i].f.join()))fail(id+' 的 CONTCAR 约束和候选不一致。');
    if(r.geom&&r.geom!==txt){delete r.vib;delete r.staticOpt;delete r.staticPositions;delete r.staticPair;rankState.confirmStatic=false;}
    r.geom=txt;
   }else if(/OUTCAR/i.test(f.name)){
    const full=await read(f), out=outcar(full);if(asFreq){if(!out.done||!out.electronic||!out.freq.length)fail('振动 OUTCAR 未完成、末次电子步未收敛或无频率。');r.vib=out;vib.verified=false;}else{r.opt=out;r.positions=positionsFromOUTCAR(full,x.st.atoms);}
   }
  }
  if(r.geom&&r.positions)r.pair=validatePair(structure(r.geom),r.positions);
  p.records[id]=r;if(!asFreq){p.match=false;rankState.confirmStatic=false;}
  if(r.pair?.ok===false)fail(id+' 的 CONTCAR 与 OUTCAR 最后一帧不匹配；请重新导入同一计算的输出。');
 }
 async function batchFiles(fs){
  const d=new Map();
  for(const f of fs){if(!/^(OUTCAR|CONTCAR)$/i.test(f.name))continue;
   const id=f.webkitRelativePath.split('/').slice(0,-1).at(-1);
   if(!/^(manual-000|ads-\d{3})$/.test(id||''))continue;
   if(!d.has(id))d.set(id,[]);d.get(id).push(f);
  }
  const errs=[];let n=0;
  for(const [id,f] of d)try{await ingest(id,f);n++;}catch(e){errs.push(id+'：'+e.message);}
  render();msg('导入 '+n+' 组。'+(!d.size?'没有找到候选编号目录，需保持导出的目录名。':'')+' '+errs.join('；'),!!errs.length||!d.size);
 }
 const rankState={basis:'opt',confirmStatic:false};
 function electronicControls(o,phase){
  const keys=['ENCUT','ISMEAR','SIGMA','ISPIN','IVDW','GGA','NKPTS','NELECT','NBANDS','METAGGA','LHFCALC','LDAU','LDAUTYPE','LSOL','LDIPOL','IDIPOL','LNONCOLLINEAR','LSORBIT','titel'];
  if(phase==='opt')keys.push('EDIFFG');
  return JSON.stringify(keys.map(k=>o.settings[k]||''));
 }
 function comparableRecords(){
  const st=rankState.basis==='static', energy=r=>st?r?.staticOpt:r?.opt;
  const eligible=r=>st?matchedStatic(r):validRecord(r);
  const xs=candidates?.keep||[], all=xs.map(x=>({...x,rec:p.records[x.id]})),
   valid=all.filter(x=>eligible(x.rec)).sort((a,b)=>energy(a.rec).E-energy(b.rec).E);
  const distinct=new Set(valid.map(x=>electronicControls(energy(x.rec),rankState.basis)));
  const missing=valid.some(x=>!['ENCUT','NKPTS','NELECT','titel'].every(k=>energy(x.rec).settings[k]));
  const ranks=(st?rankState.confirmStatic:p.match)&&distinct.size===1&&!missing;
  const gs=[];const grouped=new Map();
  if(ranks)for(const x of valid){
   const geom=structure(x.rec.geom), E=energy(x.rec).E,
    same=gs.find(y=>sameBasin(y.geom,geom,candidates.mol)&&Math.abs(y.E-E)<.04);
   if(same)grouped.set(x.id,same.id);else gs.push({geom,id:x.id,E});
  }
  return {list:ranks?[...valid,...all.filter(x=>!eligible(x.rec))]:all,distinct,missing,ranks,grouped,energy,eligible};
 }
 function exportStatic(){
  const xs=activeCandidates().filter(x=>validRecord(p.records[x.id]));
  if(!xs.length)fail('请先回读至少一组可用的收敛结构。');
  if(p.demo)fail('演示结构不能导出用于实际计算。');
  const q=setup({...p.vasp,atoms:xs[0].st.atoms}), files={};
  for(const x of xs){
   const st=structure(p.records[x.id].geom);
   files[x.id+'/POSCAR']=writePOS(st,x.id+' converged geometry');
   files[x.id+'/INCAR']=incText({...q.base,IBRION:-1,NSW:0});
   files[x.id+'/KPOINTS']=q.K;
  }
  const roster=xs.map(x=>x.id);
  files['cases.txt']=roster.join('\n')+'\n';
  files['submit-array.slurm']=slurmOutput({...sched,name:'vasp-static'},xs.length)+'mapfile -t cases < cases.txt\npython3 run_surface.py run "${cases[$SLURM_ARRAY_TASK_ID]}"\n';
  profile('converged-static','static',files,roster);
  msg('已导出 '+xs.length+' 个收敛构型的静态单点作业。');
 }
 async function ingestStatic(id,f){
  const r=p.records[id];if(!validRecord(r))fail(id+' 尚无可配对的已收敛几何。');
  const raw=await read(f), out=outcar(raw), geom=structure(r.geom);
  const pos=positionsFromOUTCAR(raw,geom.atoms);
  const pair=coordinateSnapshot(geom,pos,dims());
  if(!out.done||!out.electronic||!Number.isFinite(out.E)||+out.settings.NSW!==0)fail('不是完整收敛的 NSW=0 静态单点 OUTCAR。');
  if(!pair?.ok)fail('静态 OUTCAR 缺最后一帧坐标，或与此候选的收敛结构不匹配。');
  r.staticOpt=out;r.staticPositions=pos;r.staticPair=pair;rankState.confirmStatic=false;
 }
 async function batchStatic(fs){
  const by=new Map(), errors=[];
  for(const f of fs){
   if(!/^OUTCAR$/i.test(f.name))continue;
   const id=f.webkitRelativePath.split('/').slice(0,-1).at(-1);
   if(!/^(manual-000|ads-\d{3})$/.test(id))continue;
   if(by.has(id)){errors.push(id+' 重复目录');by.set(id,null);}else by.set(id,f);
  }
  let num=0;for(const [k,f] of by){if(!f)continue;try{await ingestStatic(k,f);num++;}catch(e){errors.push(k+'：'+e.message);}}
  render();msg('回读 '+num+' 份已配对静态单点。'+(errors.length?' '+errors.join('；'):!num?' 未找到候选目录的 OUTCAR。':''),!num||errors.length>0);
 }
 function freqExport(){
  const c=recID(), r=p.records[c.id];if(!validRecord(r))fail('先导入同一个候选经验证收敛的 OUTCAR + CONTCAR。');
  const s=structure(r.geom),q=setup({...p.vasp,atoms:s.atoms});
  const inds=atomList(vib.inds,s.a.length), optional=inds.length?new Set(inds):new Set(candidates.mol);
  const a=s.a.map((a,i)=>({...a,f:optional.has(i)?a.f:['F','F','F']}));
  if(a.every(x=>x.f.every(y=>y==='F')))fail('选中的原子没有可用的振动自由度。');
  if(a.some(x=>x.f.includes('T')&&x.f.includes('F')))fail('VASP IBRION=5 的局部振动模板要求选中原子 T T T；此部分不导出混合方向约束。');
  profile(c.id+'-frequencies','freq',{'POSCAR':writePOS({...s,a},c.id+' partial Hessian'),'INCAR':incText({...q.base,IBRION:5,NSW:1,NFREE:2,POTIM:.015,EDIFF:Math.min(1e-7,q.base.EDIFF),ISYM:0}),'KPOINTS':q.K},['.'],{activeAtomIndices:[...optional].filter(i=>a[i].f.includes('T')).map(i=>i+1)});
  msg('已导出局部 Hessian 模板。保持优化的物理设置并核对活动原子。');
 }
 const vib={inds:'',cut:'30',imagTolerance:'30',verified:false}, therm={sub:'',mol:'',temp:'298.15',refOk:false};
 function analysisPane(){
  const ids=candidates?.keep||[];
  const rel=comparableRecords();let low=null, minF=null;
  const vf=new Map(), reports=new Map();
  for(const {id,rec} of rel.list){
   if(rec?.vib?.freq.length){
    const ref=rel.energy(rec);
    const f=thermo(rec.vib.freq,+p.temp||298.15,+vib.cut||0,+vib.imagTolerance||0);
    if(rel.eligible(rec)&&ref.settings.titel&&rec.vib.settings.titel&&['ENCUT','NELECT','NKPTS','titel','ISPIN','GGA','IVDW','LSOL','LDIPOL','IDIPOL','LDAU','LSORBIT','LNONCOLLINEAR','ISMEAR','SIGMA'].every(k=>(ref.settings[k]||'')===(rec.vib.settings[k]||''))&&rec.vib.electronic&&f.imag===0&&vib.verified&&rel.ranks)vf.set(id,ref.E+f.F);
    reports.set(id,f);
   }
   if(rel.eligible(rec)&&rel.ranks&&!rel.grouped.has(id))low=low===null?rel.energy(rec).E:Math.min(rel.energy(rec).E,low);
  }
  if(reports.size&&vf.size){const lengths=new Set(rel.list.filter(x=>vf.has(x.id)).map(x=>x.rec.vib.freq.length));if(lengths.size!==1)vf.clear();}
  if(vf.size)minF=Math.min(...vf.values());
  const selected=ids.find(x=>x.id===picked), rr=p.records[picked], t=reports.get(picked), lowF=[...vf].sort((a,b)=>a[1]-b[1])[0];
  const bestE=rel.ranks?rel.list.find(x=>rel.eligible(x.rec)):null;
  const basisText=rankState.basis==='static'?'统一静态单点':'收敛优化末步';
  const available=rel.list.filter(x=>validRecord(x.rec)).length;
  const adsRef=therm.refOk&&therm.sub.trim()&&therm.mol.trim()&&Number.isFinite(+therm.sub)&&Number.isFinite(+therm.mol)?+therm.sub+(+therm.mol):null;
  function saveConverged(id,tag){
   if(!id||!validRecord(p.records[id]))fail('没有符合条件的收敛结构。');
   download(p.records[id].geom,id+'-'+tag+'.CONTCAR','text/plain');
  }
  const selection=$('select',{class:'box','aria-label':'要处理的候选'},...ids.map(x=>$('option',{value:x.id},x.id+' · '+x.desc)));selection.value=picked;selection.onchange=()=>{picked=selection.value;render();};
  const fmode=vib.verified?'已确认振动方案一致':'未确认振动方案一致';
  return $('div',{},$('div',{class:'grid'},card('导入收敛结构',
   note('仅把 OUTCAR 已完成、电子与离子收敛，且有匹配 CONTCAR 的结构列入排序。能读到 OUTCAR 坐标时自动核对最后一帧。导入单个候选时，先在下面选中编号。'),
   field('要处理的候选',selection),
   bar(picker('批量导入计算目录',batchFiles,{multi:true,dir:true}),picker('为当前候选上传 OUTCAR 和 CONTCAR',async fs=>{await ingest(picked,fs);render();msg('已读入 '+picked+' 的输出。');},{multi:true})),
   field('电子能来源（不混排）',select(rankState,'basis',[['opt','收敛优化最后一步'],['static','同一设置静态单点']],render)),
   staticDetails('可选：对收敛结构补统一静态单点',
    note('候选差距接近数值误差时，先统一做精细单点。静态结果必须匹配该候选 CONTCAR 坐标，不能代替结构优化证明。'),
    bar(button('导出收敛构型的静态单点',exportStatic),picker('批量导入静态单点目录',batchStatic,{multi:true,dir:true}),
     picker('导入当前候选的静态 OUTCAR',async([f])=>{await ingestStatic(picked,f);render();msg('静态 OUTCAR 已匹配收敛结构。');})),
    check('我已核对静态单点所用赝势、泛函、电荷、k 网格等一致',rankState,'confirmStatic',render)),
   rankState.basis==='opt'?check('我已核对同一晶胞、赝势、泛函、电子数、k 网格和优化标准',p,'match',render):null,
   note(rel.ranks?'排序依据：'+basisText+'的 E(σ→0)，相近几何及能量标记为可能同一势阱。':rel.distinct.size>1?'导入结果的 VASP 设置不一致，不能作能量排名。':rel.missing?'OUTCAR 设置记录不齐全，无法排除不可比数据，暂不排名。':'导入并核对计算设置后，才会启用能量排名。','hint')),
   card('振动与自由能',
   note('这里计算 E + ZPE + Fᵥᵢᵦ,thermal。未加溶剂、气/液化学势、电位或构型熵。吸附 ΔG 另需洁净 slab 和分子参考态。'),
   row(field('温度 / K',form(p,'temp')),field('正低频处理 / cm⁻¹',form(vib,'cut')),field('虚频容差 / cm⁻¹',form(vib,'imagTolerance'))),
   field('活动原子（默认吸附分子，可加附近表面原子）',form(vib,'inds','text',{placeholder:'例如 15-29,2,6'})),
   bar(button('导出选中候选的振动任务',freqExport),picker('导入该候选的振动 OUTCAR',async([f])=>{await ingest(picked,[f],true);render();msg('已读取振动频率');}),button('更新自由能',()=>{range(p.temp,1,2000,'温度');range(vib.cut,0,200,'截断');range(vib.imagTolerance,0,60,'虚频容差');render();})),
   check('我已核对每组振动的活动区域、设置及与松弛结构一一对应',vib,'verified',render),
   note(selected&&t?picked+' · ZPE '+fmt(t.zpe)+' eV · Fᵥᵢᵦ '+fmt(t.F)+' eV · 显著虚频 '+t.imag+' · 近零/低频 '+t.soft+' · '+fmode:'等待该候选的振动结果。','hint'),
   lowF?note('在 '+vf.size+' 个具有可比振动结果的候选中，'+lowF[0]+' 的 E + Fᵥᵢᵦ 最低。'+(adsRef!==null?'以输入参考态计，ΔG_ads 约 '+fmt(lowF[1]-adsRef)+' eV。':''),'hint'):null,
   detail('绝对吸附自由能 ΔG_ads（可选）',row(field('洁净表面参考自由能 / eV',form(therm,'sub')),field('该分子在指定状态的化学势 / eV',form(therm,'mol'))),
    check('我已核对相同温度、同等理论设置、覆盖度和分子标准态',therm,'refOk',render),
    note('仅对比一分子/同一组成的吸附态。ΔG_ads = G_slab+ads − G_clean − μ_ads。输入值应包含你要考虑的相态、熵和溶剂修正；左边的谐振近似不自动补这些项。')))),
   card('收敛结构排序与反应端点',
    note(available+' / '+ids.length+' 个候选达到结构收敛判据；当前口径 '+rel.list.filter(x=>rel.eligible(x.rec)).length+' 份有效能量；'+vf.size+' 个具有可比振动修正。','hint'),
    bestE?note('本轮最低电子能：'+bestE.id+'，'+fmt(rel.energy(bestE.rec).E)+' eV。','hint'):null,
    bar(button('导出候选比较 CSV',()=>{
     const rows=rel.list.map(({id,rec})=>[id,validRecord(rec)?'structure-converged':'unverified',
       rel.eligible(rec)?String(rel.energy(rec).E):'',
       low!==null&&rel.eligible(rec)?String(rel.energy(rec).E-low):'',
       vf.has(id)?String(vf.get(id)):'',vf.has(id)?String(vf.get(id)-minF):'',rel.grouped.get(id)||'']);
     download('\uFEFF'+['candidate,status,E_sigma0_eV,relative_E_eV,E_plus_Fvib_eV,relative_F_eV,possible_same_basin',...rows.map(r=>r.join(','))].join('\r\n'), 'candidate-'+rankState.basis+'.csv','text/csv;charset=utf-8');
    }),button('下载最低电子能收敛结构',()=>saveConverged(bestE?.id,'min-E')),button('下载最低自由能收敛结构',()=>saveConverged(lowF?.[0],'min-F')),button('下载当前收敛结构',()=>saveConverged(picked,'converged'))),
    bar(button('设已收敛构型为初态',()=>{if(!validRecord(rr))fail('该候选尚未满足收敛检查。');p.ends.a=rr.geom;p.ends.ok=false;band=null;pane='path';render();}),
        button('设已收敛构型为末态',()=>{if(!validRecord(rr))fail('该候选尚未满足收敛检查。');p.ends.b=rr.geom;p.ends.ok=false;band=null;pane='path';render();})),
    table(['候选','松弛状态','E / eV','相对 E / eV','E + Fᵥᵢᵦ / eV','相对值 / eV','同势阱提示'],rel.list.map(x=>[
     button(x.id,()=>{picked=x.id;render();}),
     validRecord(x.rec)?(x.rec.pair?'已收敛 · 坐标匹配':'已收敛 · 未自动配对'):x.rec?.pair?.ok===false?'坐标不匹配':x.rec?'待核实或未收敛':'未计算',
     rel.eligible(x.rec)?fmt(rel.energy(x.rec).E):'—',rel.eligible(x.rec)&&low!==null?fmt(rel.energy(x.rec).E-low):'—',
     fmt(vf.get(x.id)),vf.has(x.id)?fmt(vf.get(x.id)-minF):'—',rel.grouped.get(x.id)||'—']))));
 }
 const pathOpt={pre:'.08',climb:'.035',spring:'.10',steps:'220',breaks:'',forms:'',energy:'',relaxed:false,mode:false,linked:false,active:'',ts:'',note:''};let tsFreq=null, profileEn=null, framePick=0, pathPairs=[];
 function buildBand(){
  const a=structure(p.ends.a),b=structure(p.ends.b);
  band=makePath(a,b,+p.ends.n,p.ends.ok,p.ends.group,dims());profileEn=null;
  band.sig=json([p.ends,dims()]);framePick=0;render();
  msg('已生成 '+band.frames.length+' 帧。最大单原子位移 '+band.maxMove.toFixed(2)+' Å；这只是初始路径，不是过渡态。');
 }
 function prepareBand(){
  if(!band||band.sig!==json([p.ends,dims()]))fail('请先生成或更新路径。');
  const pre=range(pathOpt.pre,.02,.50,'普通 NEB 预收敛阈值'), f=range(pathOpt.climb,.003,.13,'Climbing 力阈值');
  const spring=range(pathOpt.spring,.02,1.0,'ASE NEB 弹簧常数'), steps=range(pathOpt.steps,30,3000,'每段优化步数',true);
  if(f>=pre)fail('Climbing 力阈值应比普通 NEB 的预收敛阈值更严格。');
  if(band.frames[0].a.some(a=>a.f.includes('F')&&a.f.includes('T')))fail('ASE CI-NEB 含混合方向约束的原子暂不导出；两端点均换成 T T T 或 F F F，且固定位置一致。');
  if(band.frames[0].a.every(a=>a.f.includes('F')))fail('没有可移动原子，请确认路径约束。');
  const q=setup({...p.vasp,atoms:band.frames[0].atoms});
  const files={'INCAR':incText({...q.base,IBRION:-1,NSW:0,ISYM:0}),KPOINTS:q.K,'run_cineb.py':CINEB_SERVER};
  for(const [i,s] of band.frames.entries())files[String(i).padStart(2,'0')+'/POSCAR']=writePOS(s,'CI-NEB initial image '+i);
  return {pre,f,spring,steps,files};
 }
 async function bandDigest(j){
  const n=band.frames.length-1, name=i=>String(i).padStart(2,'0')+'/POSCAR';
  return fileSetDigest([j.files[name(0)],j.files[name(n)],j.files.INCAR,j.files.KPOINTS,
   String(n),String(dims()),String(j.pre),String(j.f),String(j.spring),String(j.steps)]);
 }
 async function exportBand(){
  const j=prepareBand(),{pre,f,spring,steps,files}=j, runKey=await bandDigest(j);
  files['submit-cineb.slurm']=slurmOutput({...sched,name:'vasp-cineb'},0)+`python3 run_cineb.py
`;
  files['CI-NEB说明.txt']=`这里用 ASE 驱动 VASP 计算每帧能量与力；VASP 输入本身是静态单点，不应加 IMAGES/LCLIMB。ASE 先运行普通 NEB，两阶段共享同一计算设置，再切换 climb=True。一个图像内部并行，图像之间顺序调用。
先检查同晶胞、原子映射与端点收敛。若线性插值有近接，先用 python3 run_surface.py idpp 改善后再逐帧复核；如果是端点本身短接触须重做端点。
运行 python3 run_cineb.py --check，只做输入检查。通过后在计算资源里运行 python3 run_cineb.py 或按本集群的方式提交 submit-cineb.slurm。需要 ASE、NumPy 和授权 VASP/POTCAR。
结果：cineb-results/cineb-result.json + TS-candidate.CONTCAR。请对最高内部图像另做振型验证。路径能垒使用 VASP TOTEN（与力一致的电子自由能；不是含振动修正的活化自由能）。
`;
  profile('reaction-ci-neb','cineb',files,['.'],{engine:'ase',runKey,images:band.frames.length-2,period:dims(),closeContact:band.minContact.some(x=>x!==null),preForce:pre,climbForce:f,spring,steps});
  msg('已导出真正 CI-NEB：ASE 控制 climbing，VASP 计算每帧能量与力。');
 }
 async function readCI(d){
  if(!band||band.sig!==json([p.ends,dims()]))fail('先生成与作业一致的初末态及图像。');
  if(!d||d.schema!=='surface-cineb/2'||d.method!=='ASE+VASP CI-NEB'||d.status!=='cineb-converged'||!Array.isArray(d.E)||d.E.length!==band.frames.length||d.E.some(x=>!Number.isFinite(x)))fail('不是可核验的 1.3.0 CI-NEB 报告。旧报告可逐图像手动回读，但不会标记为已通过作业关联。');
  const input=prepareBand(), runKey=await bandDigest(input);
  if(runKey!==d.runKey)fail('报告与本项目的初末态、图像数或 CI-NEB/VASP 设置不一致，已阻止错配。');
  if(!Number.isFinite(d.projectedFmax)||!Number.isFinite(d.targetFmax)||Math.abs(d.targetFmax-input.f)>1e-10||d.projectedFmax<0||d.projectedFmax>d.targetFmax+1e-8)fail('Climbing 力未达到本项目的阈值。');
  const E=d.E, peak=Math.max(...E.slice(1,-1)), i=E.indexOf(peak,1);
  if(i!==d.highestInternal)fail('报告中的最高内部图像编号与能量不符。');
  return {E,peak,i,F:peak-E[0],R:peak-E.at(-1),ci:true,fmax:d.projectedFmax,report:d};
 }
 async function importCI([f]){
  profileEn=await readCI(JSON.parse(await read(f,300000)));
  // Do not copy TOTEN into an external E(sigma->0) editor.
  render();msg('已验证端点及设置指纹，并载入 CI-NEB 报告。仍需验收虚频与两端连通性。');
 }
 function exportTSFreq(){
  if(!pathOpt.ts.trim())fail('请导入经 CI-NEB 优化的 TS 候选 CONTCAR。');
  const a=structure(p.ends.a), t=structure(pathOpt.ts);comparable(a,t);
  const ids=atomList(pathOpt.active,t.a.length);if(!ids.length)fail('请标出频率分析的活动原子编号，纳入断键/成键及邻近基底。');
  const set=new Set(ids), q=setup({...p.vasp,atoms:t.atoms}), at=t.a.map((x,i)=>({...x,f:set.has(i)?x.f:['F','F','F']}));
  if(at.some(x=>x.f.includes('T')&&x.f.includes('F'))||at.every(x=>x.f.every(f=>f==='F')))fail('活动原子需要全方向移动且至少有一个。');
  profile('ts-vibration','freq',{'POSCAR':writePOS({...t,a:at},'TS candidate frequency'),'INCAR':incText({...q.base,IBRION:5,NSW:1,NFREE:2,POTIM:.015,EDIFF:Math.min(1e-7,q.base.EDIFF)}),'KPOINTS':q.K},['.'],{activeAtomIndices:ids.filter(i=>at[i].f.includes('T')).map(i=>i+1)});
 }
 async function collectNEB(fs){
  if(!band||band.sig!==json([p.ends,dims()]))fail('请先生成与计算相同的路径。');
  const map=new Map();
  for(const f of fs){
   if(f.name!=='OUTCAR')continue;
   const id=f.webkitRelativePath.split('/').slice(0,-1).at(-1);
   if(!/^\d{2}$/.test(id||''))continue;
   if(map.has(+id))fail('存在重复图像目录 '+id);
   const y=outcar(await read(f));if(y.done&&y.electronic&&Number.isFinite(y.E))map.set(+id,y.E);
  }
  for(let i=0;i<band.frames.length;i++)if(!map.has(i))fail('缺少已完成且电子收敛的 '+String(i).padStart(2,'0')+'/OUTCAR。两个端点需要单独的同设置静态 OUTCAR。');
  pathOpt.energy=band.frames.map((_,i)=>map.get(i)).join(', ');profileEn=null;pathOpt.relaxed=false;render();msg('已读入全路径电子能。请确认 NEB 力已收敛，才能计算势垒估计。');
 }
 function calcBarrier(){
  if(!band||band.sig!==json([p.ends,dims()]))fail('请先生成对应的路径。');
  if(!pathOpt.relaxed)fail('请确认路径离子力已收敛，且两端与图像采用可比设置。');
  const e=pathOpt.energy.trim().split(/[\s,，;；]+/).filter(Boolean).map(Number);
  if(e.length!==band.frames.length||e.some(x=>!Number.isFinite(x)))fail('请按 00 到末端顺序输入 '+band.frames.length+' 个有限能量值（eV）。');
  const peak=Math.max(...e.slice(1,-1)), i=e.indexOf(peak,1);
  profileEn={E:e,peak,i,F:peak-e[0],R:peak-e.at(-1)};render();
 }
 function energyGraph(e){
  const lo=Math.min(...e),hi=Math.max(...e), w=660, h=130;
  const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 '+w+' '+h);svg.setAttribute('aria-label','NEB 相对能曲线');
  const pts=e.map((v,i)=>[20+i*(w-40)/(e.length-1),h-22-(v-lo)/(hi-lo||1)*(h-43)]);
  const line=document.createElementNS(ns,'polyline');line.setAttribute('points',pts.map(p=>p.join(',')).join(' '));line.setAttribute('stroke','#247769');line.setAttribute('stroke-width','3');line.setAttribute('fill','none');svg.append(line);
  for(const [i,[x,y]] of pts.entries()){const c=document.createElementNS(ns,'circle');c.setAttribute('cx',x);c.setAttribute('cy',y);c.setAttribute('r','4.5');c.setAttribute('fill','#287267');const t=document.createElementNS(ns,'text');t.setAttribute('x',x);t.setAttribute('y',h-4);t.setAttribute('text-anchor','middle');t.setAttribute('font-size','12');t.textContent=String(i).padStart(2,'0');svg.append(c,t);}
  return svg;
 }
 function rankPairs(){
  if(!p.ends.b)fail('先导入一个已优化、原子顺序匹配的目标末态。');
  if(!p.ends.ok)fail('先确认优化与原子映射；批量筛选时也要逐项核对每个初态的同元素映射。');
  if(!candidates||!candidates.keep.some(x=>validRecord(p.records[x.id])))fail('先回读已通过收敛检查的吸附初态。');
  const end=structure(p.ends.b), output=[];
  bondDelta(end,end,pathOpt.breaks,pathOpt.forms,dims()); // validate labels before screening
  const pool=candidates.keep.filter(x=>validRecord(p.records[x.id])).slice(0,36);
  for(const x of pool){
   const t={id:x.id,geom:p.records[x.id].geom};
   try{
    const a=structure(t.geom), bd=bondDelta(a,end,pathOpt.breaks,pathOpt.forms,dims());
    if(!bd.pass){output.push({...t,pass:false,why:'不满足指定键长变化：'+bd.pairs.map(k=>k.key+' '+fmt(k.d0,2)+'→'+fmt(k.d1,2)).join(' / ')});continue;}
    const q=makePath(a,end,3,true,p.ends.group,dims()), clash=q.minContact.filter(x=>x!==null).length;
    output.push({...t,pass:true,clash,move:q.maxMove,why:clash?'需要 IDPP 或手动修正短接触':'可作 NEB 初猜'});
   }catch(e){output.push({...t,pass:false,why:e.message});}
  }
  pathPairs=output.sort((x,y)=>Number(y.pass)-Number(x.pass)||(x.clash??99)-(y.clash??99)||(x.move??999)-(y.move??999));render();
  msg('已筛 '+pool.length+' 个已收敛初态。默认最多比较 36 个；几何排序不能代替 NEB 势垒排序。');
 }
 function pathPane(){
  const e=p.ends;
  const onEdit=()=>{e.ok=false;band=null;profileEn=null;pathPairs=[];};
  const fi=(key,label)=>picker(label,async([f])=>{const txt=await read(f,2e6);structure(txt);e[key]=txt;onEdit();render();});
  function endpoint(key){const ta=area(e,key,{rows:'3',placeholder:'上传或粘贴已优化的 CONTCAR',spellcheck:'false'});ta.addEventListener('input',onEdit);return ta;}
  const left=card('定义一个基元反应',
   note('先指定一个基元反应，建立包含所有原子且一一对应的初态、末态，分别优化。没有末态不能自动给出可靠的过渡态。'),
   bar(fi('a','读入初态 CONTCAR'),fi('b','读入末态 CONTCAR')),
   field('初态 POSCAR / CONTCAR',endpoint('a')),field('末态 POSCAR / CONTCAR',endpoint('b')),
   row(field('中间图像数',form(e,'n','number',{min:'1',max:'16'})),field('同一分子整体跨界编号（可选）',form(e,'group','text',{placeholder:'例如 15-29；两端都须分子完整'}))),
   check('已确认两端优化、同晶胞、相同原子逐项对应，且是同一基元反应',e,'ok'),
   detail('CI-NEB 计算设置',row(field('普通 NEB 预收敛力 / eV Å⁻¹',form(pathOpt,'pre')),field('攀爬图像力阈值 / eV Å⁻¹',form(pathOpt,'climb')),field('弹簧常数 / eV Å⁻²',form(pathOpt,'spring')),field('每段最大步数',form(pathOpt,'steps'))),scheduling()),
   bar(button('生成并检查初始路径',buildBand,true),button('导出 CI-NEB 作业',exportBand)),
   note('ASE 控制攀爬图像，原版 VASP 也可作为能量/力计算后端，无须 VTST 补丁。线性图像严重短接触时停止；先检查末态及原子映射，必要时用 IDPP。'));
  const cv=$('canvas',{class:'viewer','aria-label':'可旋转反应路径图像'}), right=card('初始路径逐帧查看',cv);
  if(band){
   let ri=$('input',{type:'range',min:0,max:band.frames.length-1,value:framePick,'aria-label':'路径图像编号',class:'fill'});
   const msgi=note('');
   const show=()=>{cancelDraw?.();cancelDraw=rotateView(cv,band.frames[framePick],[]);msgi.textContent='图像 '+framePick+' / '+(band.frames.length-1)+'；'+(band.minContact[framePick]===null?'未检测到严重短接触':'检测到严重短接触')+'；最大原子位移 '+band.maxMove.toFixed(2)+' Å。'};
   ri.oninput=()=>{framePick=+ri.value;show();};
   right.append(ri,msgi);if(band.minContact.some(x=>x!==null)||band.maxMove>3)right.append(note('请逐帧核对跨边界、同元素原子映射和构型。短接触或位移过大时，先修改初猜或分解反应步骤。','warn'));show();
  }else cancelDraw=rotateView(cv,null,[]);
  const ts=card('回读 CI-NEB 能垒与验证过渡态',
   bar(picker('导入收敛 CI-NEB 报告',importCI,{accept:'.json'}),picker('读入外部 NEB 图像 OUTCAR 目录',collectNEB,{multi:true,dir:true})),
   field('各图像 E(σ→0) / eV，包括初末态',area(pathOpt,'energy',{placeholder:'用空格或逗号隔开；00，01，…，末态'})),
   check('我已核对 NEB 力收敛和可比的端点设置',pathOpt,'relaxed'),
   bar(button('计算路径电子能垒估计',calcBarrier)),
   profileEn?$('div',{},energyGraph(profileEn.E),note((profileEn.ci?'CI-NEB 已收敛（已核对作业 · 力 '+fmt(profileEn.fmax,3)+' eV Å⁻¹，TOTEN） · ':'外部路径估计，未独立验证 climbing · ')+'最高内部图像 '+profileEn.i+' · 正向 '+fmt(profileEn.F)+' eV · 逆向 '+fmt(profileEn.R)+' eV'+(profileEn.F<0||profileEn.R<0?'；高点低于至少一个端点，请检查是否有内部鞍点或参考不一致。':'。这是路径估计，不等同于已验证 TS。'),'hint')):null,
   bar(picker('导入CI-NEB 的 TS 候选 CONTCAR',async([f])=>{const t=await read(f,2e6);structure(t);pathOpt.ts=t;tsFreq=null;pathOpt.mode=false;pathOpt.linked=false;render();msg('已读入 TS 候选结构。');})),
   field('TS 振动活动原子编号',form(pathOpt,'active')),
   bar(button('导出 TS 振动任务',exportTSFreq),picker('导入 TS 振动 OUTCAR',async([f])=>{const d=outcar(await read(f));if(!d.done||!d.freq.length)fail('该文件没有已完成的振动分析。');tsFreq=d;pathOpt.mode=false;pathOpt.linked=false;render();})),
   check('我已查看虚频振型，确认对应目标成键/断键',pathOpt,'mode',render),
   check('我已确认差分结构/IRC 沿此振型两侧回到指定端点',pathOpt,'linked',render),
   note(tsFreq?(()=>{const z=thermo(tsFreq.freq,298.15,30);return '振动总数 '+tsFreq.freq.length+'；显著虚频 '+z.imag+' 个（< −30 cm⁻¹）；近零或低频 '+z.soft+' 个。'+(z.imag===1&&pathOpt.mode&&pathOpt.linked?' 已按你的勾选记录振型和端点复核，请保留原始证据。':' 未完成 TS 确认。');})():'频率与振型都未核验时，不报告“已找到过渡态”。','hint'));
  return $('div',{},$('div',{class:'grid'},left,right),
   card('多个初态对同一末态 · 筛 NEB 起点',
    note('从已收敛的吸附构型选初态。按目标键距离是否按期望方向变化（至少 0.25 Å）、路径短接触和位移排序。不用吸附能冒充反应能垒，也不会自动猜哪条键要断。'),
    row(field('断键原子对',form(pathOpt,'breaks','text',{placeholder:'例如 24-26'})),field('成键原子对',form(pathOpt,'forms','text',{placeholder:'例如 9-26，多组逗号隔开'}))),
    bar(button('筛选已收敛初态',rankPairs)),
    pathPairs.length?table(['初态','可行性','短接触帧数','最大位移 / Å','处理'],pathPairs.map(x=>[x.id,x.why,x.clash??'—',fmt(x.move,2),x.pass?button('用作初态',()=>{e.a=x.geom;e.ok=false;band=null;profileEn=null;render();}):'—'])):null),
   ts);
 }
 const astro={method:'optics',deltaMode:'vertical',safeVersion:false,nbands:'128',cshift:'.10',nel:'',from:'',to:'',confirm:false,gwcut:'160',qp:'36',val:'8',con:'12',omega:'50',nstep:'4350',dt:'.0023',spacing:'.18',kick:'.01',pol:'1'};
 const customJob={inc:'',kp:'',pos:'',grid:'manual',name:'custom-vasp',extras:'',slurm:true};
 const ec={g:'',n:'1',u:'0',ph:'0',temp:'298.15',scale:'RHE'};
 let excTab='photo', reactionEnergy='', electro='', deltaValues='';const cycle={g0:'',x0:'',x1:'',g1:''};
 const reaction={rows:'',temp:'298.15'};
 function calcReaction(){
  const t=range(reaction.temp,1,2000,'温度');
  const lines=reaction.rows.split(/\n/).map(s=>s.trim()).filter(s=>s&&!s.startsWith('#'));
  if(lines.length<2||lines.length>150)fail('输入至少两条反应方，每行：名称，系数，电子能，热/溶剂/化学势修正。');
  let g=0,ee=0,pCount=0,rCount=0;
  for(const line of lines){const a=line.split(/[,，\t]/).map(s=>s.trim());if(a.length!==4||a.some(x=>!x))fail('每行要填写四列。');
   const [nu,E,c]=a.slice(1).map(Number);if(![nu,E,c].every(Number.isFinite)||nu===0)fail('系数、电子能、总修正须为有效数字，系数非零。');
   if(nu>0)pCount++;else rCount++;ee+=nu*E;g+=nu*(E+c);
  }
  if(!pCount||!rCount)fail('应同时包含负系数反应物和正系数产物。');
  reactionEnergy='按输入参考态（'+t+' K）：ΔE = '+fmt(ee)+' eV；ΔG / ΔF = '+fmt(g)+' eV。请核对原子/电荷守恒及所用标准态，工具不自动补齐。';render();
 }
 function deltaCycle(){
  const val=k=>range(cycle[k],-1e8,1e8,k+' / eV');
  const g0=val('g0'),x0=val('x0'),x1=val('x1'),g1=val('g1');
  if(x0<g0||x1<g1)fail('发现激发次序异常：请复核电子态跟踪、同几何能量和各态收敛。');
  if(x1>x0+.025||g0>g1+.025)fail('结构优化后的能量高于同一电子态的交叉几何能量，请排查态切换或没有收敛。');
  deltaValues='垂直吸收 '+fmt(x0-g0)+' eV；零声子线电子能近似 '+fmt(x1-g0)+' eV；垂直发射 '+fmt(x1-g1)+' eV。未加零点振动修正。';render();
 }
 function calcChe(){
  const d=che(range(ec.g,-100,100,'ΔG°'),range(ec.n,-20,20,'质子电子对数',true),range(ec.u,-10,10,'电位'),range(ec.ph,0,14,'pH'),range(ec.temp,1,2000,'温度'),ec.scale);
  electro='电位/pH 修正 '+fmt(d.term)+' eV；ΔG = '+fmt(d.g)+' eV。使用 '+ec.scale+' 标尺。';render();
 }
 function realGeometry(){
  if(p.demo)fail('请先换成你的真实几何。示意薄片不能导出计算。');
  const s=getPreview();if(!s)fail('请在结构搜索页导入真实的 POSCAR 或 CONTCAR。');return s;
 }
 function opticsPack(){
  const st=realGeometry();
  if(astro.method==='optics')profile('optical-vasp','optics',optical(p.vasp,st,astro),['.']);
  else if(astro.method==='delta'){
   const files=deltaScf(p.vasp,st,astro);
   if(astro.deltaMode==='excited'){
    if(!astro.safeVersion)fail('激发态几何优化须确认使用 VASP ≥ 6.5 并检查态跟踪；旧版不要直接套用。');
    const q=setup(p.vasp);
    files.INCAR=incText({...stripJobValues(files.INCAR),IBRION:2,ISIF:2,NSW:180,EDIFFG:-q.f});
    files['激发态优化说明.txt']='须确认受限态在每步保持相同轨道特征，避免带重排、交叉和陷入别的电子态。若发生变化，不能把这条路径解释为原激发态。ZPL 由各自在优化几何上的基态/激发态能量作差；发射需在激发态几何另算非受限基态。能量差中此模板并未加入零点振动。\n';
   }
   profile(astro.deltaMode==='excited'?'delta-scf-excited-geometry':'delta-scf-vertical','delta',files,['.']);
  }
  else if(astro.method==='bse'){
   if(p.vasp.spin==='2')fail('此 GW+BSE 模板仅支持非自旋半导体。');
   const q=setup({...p.vasp,atoms:st.atoms}), nb=range(astro.nbands,8,6000,'NBANDS',true),
    gcut=range(astro.gwcut,40,800,'ENCUTGW'),qp=range(astro.qp,2,nb,'NBANDSGW',true), nV=range(astro.val,1,qp-1,'NBANDSO',true),nC=range(astro.con,1,qp-1,'NBANDSV',true),w=range(astro.omega,10,200,'NOMEGA',true);
   if(nV+nC>qp)fail('BSE 带窗之和不能大于准粒子校正带数；还须核对带边位置确实在准粒子带窗中。');
   const base={...q.base,IBRION:-1,NSW:0,ISYM:0,SIGMA:.01}, cases=['01-gs','02-diag','03-gw','04-bse'];
   const stages=[{LWAVE:'.TRUE.'},{ISTART:1,ICHARG:0,ALGO:'Exact',NELM:1,NBANDS:nb,LOPTICS:'.TRUE.',LPEAD:'.TRUE.',LWAVE:'.TRUE.'},{ISTART:1,ICHARG:0,ALGO:'GW0',NELM:1,NBANDS:nb,ENCUTGW:gcut,NOMEGA:w,NBANDSGW:qp,LWAVE:'.TRUE.'},{ISTART:1,ICHARG:0,ALGO:'BSE',ANTIRES:0,NBANDS:nb,NBANDSO:nV,NBANDSV:nC,ENCUTGW:gcut}];
   const files={};cases.forEach((id,i)=>{files[id+'/POSCAR']=writePOS(st,id);files[id+'/KPOINTS']=q.K;files[id+'/INCAR']=incText({...base,...stages[i]});});
   files['阶段传递.txt']='PBE 非自旋半导体的 GW+BSE 起始模板，需按 VASP 版本整理各阶段文件。01-gs WAVECAR → 02-diag；02-diag WAVECAR/WAVEDER → 03-gw；03-gw 更新的 WAVECAR 与其产生的屏蔽数据（按安装版），以及 02-diag WAVEDER → 04-bse。\n检查 NBANDS 与并行取整、赝势适用性、虚带/带窗、ENCUTGW、k 网格、真空/屏蔽库仑和频率参数收敛。若真空 slab 一定要测试周期镜像；不能直接沿用块体收敛。只输出激子/响应的准备模板，不是在激发面上的动力学或势垒。\nVASP 官方：https://vasp.at/wiki/Bethe-Salpeter-equations_calculations\n';
   profile('gw-bse-stages','bse',files,cases);
  }else{
   const st=realGeometry(), ids=atomList(astro.cluster||'',st.a.length);
   if(!ids.length)fail('Octopus 模板仅用于明确选择的非周期分子/团簇，请填写原子编号，不自动把整个周期薄片转成团簇。');
   const dt=range(astro.dt,.0001,.03,'TD 时间步'), ns=range(astro.nstep,200,300000,'总步数',true), dx=range(astro.spacing,.07,.4,'实空间网格'), kk=range(astro.kick,.00001,.1,'扰动强度'), pol=range(astro.pol,1,3,'偏振',true);
   if(!astro.clusterOK)fail('请确认你选的是完整的非周期结构，团簇边界/电荷已处理。');
   const c=mul(ids.reduce((x,i)=>add(x,st.a[i].r),[0,0,0]),1/ids.length);
   const co=ids.map(i=>'"'+st.a[i].e+'" | '+sub(st.a[i].r,c).map(x=>x.toFixed(8)+'*angstrom').join(' | ')).join('\n');
   const base='UnitsOutput = eV_angstrom\nRadius = 5*angstrom\nSpacing = '+dx+'*angstrom\n%Coordinates\n'+co+'\n%\n';
   pack({'inp.gs':'CalculationMode = gs\n'+base,'inp.td':'CalculationMode = td\nFromScratch = yes\n'+base+'TDPropagator = aetrs\nTDTimeStep = '+dt+'/eV\nTDMaxSteps = '+ns+'\nTDDeltaStrength = '+kk+'/angstrom\nTDPolarizationDirection = '+pol+'\n','运行说明.txt':'Octopus 17 非周期、中性、默认闭壳层小分子/团簇输入。先复制 inp.gs 为 inp 执行 octopus，再在同一目录保留基态重启文件，复制 inp.td 为 inp 执行 octopus。使用 oct-propagation_spectrum 处理结果。请核对赝势、不同偏振、实空间盒子、步长和时间收敛。不是周期 slab 模板，不自动模拟光催化路径。'},'octopus-rttddft');
  }
  msg('计算模板已导出。请先做体系和版本适用性核对。');
 }
 function catalyst(){
  const po=()=>card('光催化 · 电子激发与光学响应',
   field('计算方法',select(astro,'method',[['optics','VASP · 独立粒子线性光学 LOPTICS'],['delta','VASP · ΔSCF 垂直激发、激发态几何'],['bse','VASP · GW+BSE 激子吸收分阶段准备'],['td','Octopus · 实时 TDDFT 非周期团簇光谱']],render)),
   note('使用当前选中的构型；有回读 CONTCAR 时使用回读几何，请确认其已收敛。光谱和垂直激发能都不是激发态反应能垒。','hint'),
   astro.method==='optics'?row(field('总带数 NBANDS',form(astro,'nbands')),field('展宽 CSHIFT / eV',form(astro,'cshift'))):null,
   astro.method==='delta'?$('div',{},row(field('总带数 NBANDS',form(astro,'nbands')),field('基态电子数 NELECT',form(astro,'nel')),field('初占据带号 (1 开始)',form(astro,'from')),field('目标空带号',form(astro,'to'))),
      field('ΔSCF 任务',select(astro,'deltaMode',[['vertical','指定几何的垂直激发'],['excited','受限占据下激发态几何优化（核对版本）']],render)),
      check('已核对同设置 Γ 点非自旋基态与 WAVECAR，且人工选择跃迁',astro,'confirm'),
      astro.deltaMode==='excited'?check('已核对 VASP ≥ 6.5，逐步追踪轨道、占据和自旋/态性质',astro,'safeVersion'):null,
      detail('从四个能量计算垂直跃迁和 ZPL',row(field('基态几何 × 基态 E_g0',form(cycle,'g0')),field('基态几何 × 激发态 E_x0',form(cycle,'x0')),field('激发几何 × 激发态 E_x1',form(cycle,'x1')),field('激发几何 × 基态 E_g1',form(cycle,'g1'))),
      bar(button('计算吸收、ZPL、发射',deltaCycle),links('VASP ΔSCF 官方说明','https://vasp.at/wiki/Delta_self-consistent_field')),deltaValues?note(deltaValues,'hint'):null),
      note('闭壳层中性模板；各移 0.5 的 FERWE 数值对应一电子激发。只计算你指定的受限激发；必须检查收敛后是否保持目标轨道特征。')):null,
   astro.method==='bse'?$('div',{},row(field('总带数 NBANDS',form(astro,'nbands')),field('ENCUTGW / eV',form(astro,'gwcut')),field('NBANDSGW',form(astro,'qp')),field('占据带窗 NBANDSO',form(astro,'val')),field('空带窗 NBANDSV',form(astro,'con')),field('NOMEGA',form(astro,'omega'))),
      note('模板分 4 段；按安装版手动传递中间文件。用于激子响应，不保证 slab 的真空或屏蔽处理已经收敛。')):null,
   astro.method==='td'?$('div',{},field('非周期团簇原子编号（不自动截取薄片）',form(astro,'cluster','text',{placeholder:'如 15-29；必须是完整结构'})),
      check('确认所选是完整的非周期分子/已钝化团簇，核对电荷与自旋',astro,'clusterOK'),
      row(field('时间步 / ℏ eV⁻¹',form(astro,'dt')),field('步数',form(astro,'nstep')),field('网格 / Å',form(astro,'spacing')),field('kick / Å⁻¹',form(astro,'kick')),field('偏振 1=x，2=y，3=z',form(astro,'pol')))):null,
   vaspCard(),bar(button('导出当前方法输入',opticsPack,true),links('VASP BSE 文档','https://vasp.at/wiki/Bethe-Salpeter-equations_calculations'),links('Octopus RT-TDDFT','https://www.octopus-code.org/17/tutorial/response/optical_spectra_from_time-propagation.html')));
  return $('div',{},bar(...[['photo','光催化'],['thermal','热催化'],['electro','电催化']].map(([k,s])=>button(s,()=>{excTab=k;render();},excTab===k))),
   excTab==='photo'?po():excTab==='thermal'?card('热催化 · 热修正与活化自由能',
    note('热催化通常使用基态势能面和热布居。以 TS 为产品、初态为反应物可计算 ΔG‡ 估计；表面局部振动修正近似给出 Helmholtz 项。气、液和溶剂需要输入与标准态一致的化学势，不自动用同一个谐振模型代替。'),
    field('每行：状态名, 化学计量数, 电子能 eV, 总修正 eV（产物正、反应物负）',area(reaction,'rows',{rows:'5',placeholder:'初态,-1,-123.45,0.12\n过渡态,1,-122.78,0.10'})),
    row(field('温度 / K',form(reaction,'temp'))),bar(button('计算反应或活化自由能',calcReaction,true),button('去过渡态工作台',()=>{pane='path';render();})),
    reactionEnergy?note(reactionEnergy,'hint'):null):
   card('电催化 · CHE 电位与 pH 修正',
    note('CHE 适用于成对消耗或产生 H⁺/e⁻ 的热力学步骤。n>0 是反应消耗、n<0 是产生；使用 SHE 时含显式 pH 项，使用 RHE 时不重复加 pH。CHE 不预测电子转移势垒或恒电位 TS，也不模拟双电层。恒电位/溶剂与电荷响应要使用明确兼容的外部方法，并注明参考电极、离子强度和相应的大正则势；不能套用 CHE 得到动力学。'),
    row(field('标准 ΔG° / eV（0 V，pH 0）',form(ec,'g')),field('消耗 H⁺/e⁻ 对数',form(ec,'n')),field('电位 / V',form(ec,'u')),field('标尺',select(ec,'scale',[['RHE','RHE'],['SHE','SHE']])),
    field('pH',form(ec,'ph')),field('温度 / K',form(ec,'temp'))),bar(button('计算 CHE 修正',calcChe,true),links('CHE 原始论文','https://pubs.acs.org/doi/10.1021/jp047349j'),links('VASPsol / 版本说明','https://github.com/VASPsol/VASPsol')),
    electro?note(electro,'hint'):null));
 }
 function customPane(){
  return card('自定义 VASP 任务',
   note('可以用自己的参数做磁性、DFT+U、SOC、杂化泛函、溶剂或其他 VASP 任务。自由文本只做关键字段提示和文件打包，不会擅自改或声明所有标签适配。'),
   field('任务名称（英文、数字、短横线）',form(customJob,'name')),
   bar(picker('导入自定义 POSCAR',async([f])=>{const t=await read(f,2e6);structure(t);customJob.pos=t;render();}),picker('导入自定义 INCAR',async([f])=>{customJob.inc=await read(f,200000);render();}),picker('导入自定义 KPOINTS',async([f])=>{customJob.kp=await read(f,1e6);customJob.grid='manual';render();})),
   detail('自定义结构（留空使用当前选中的结构）',field('自定义 POSCAR 文本',area(customJob,'pos',{rows:'4',spellcheck:'false'}))),
   field('INCAR 原文',area(customJob,'inc',{rows:'7',spellcheck:'false'})),
   field('k 点输入方式',select(customJob,'grid',[['manual','使用 KPOINTS 文件（含 line-mode）'],['gamma','用通用参数里的 Gamma 网格'],['spacing','由自定义 INCAR 中的 KSPACING 生成']],render)),
   customJob.grid==='manual'?field('KPOINTS 原文',area(customJob,'kp',{rows:'4',spellcheck:'false'})):customJob.grid==='gamma'?vaspCard():null,
   detail('附加文件与 Slurm',field('附加文本文件（每个文件标题行为 @文件名）',area(customJob,'extras',{rows:'4',placeholder:'@ICONST\nR 1 2 0'})),
    check('生成单任务 Slurm 提交脚本',customJob,'slurm'),scheduling(),
    note('POTCAR、WAVECAR、CHGCAR 等授权或大型文件不要粘贴在这里，请在服务器上放置。')),
   bar(button('检查并导出自定义输入',()=>{
    const n=customJob.name.trim();if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,47}$/.test(n))fail('名称仅可使用字母、数字、下划线、短横线。');
    const st=customJob.pos.trim()?structure(customJob.pos):realGeometry();
    const tags=stripJobValues(customJob.inc);if(!Object.keys(tags).length||customJob.inc.length>200000)fail('请填入有效的 INCAR 原文。');
    if(+tags.IMAGES>0)fail('自定义页打包的是单目录任务；多图像请使用 CI-NEB 页，或手工管理各图像。');
    const files={POSCAR:writePOS(st,n),INCAR:customJob.inc,'说明.txt':'自定义任务保留 INCAR 和附加文本，不自动补齐 POTCAR、WAVECAR、CHGCAR。不修改已有的用户输入。按安装版和任务要求手工核对全部前置文件。'};
    if(customJob.grid==='manual'){
     if(!customJob.kp.trim())fail('请提供 KPOINTS，或切换为由 KSPACING 生成。');
     if(customJob.kp.split(/\r?\n/).length<3)fail('KPOINTS 至少应含注释、k 点数/网格和类型。');
     files.KPOINTS=customJob.kp;
    }else if(customJob.grid==='gamma')files.KPOINTS=setup({...p.vasp,atoms:st.atoms}).K;
    else if(!Number.isFinite(+tags.KSPACING)||+tags.KSPACING<=0)fail('INCAR 中需要正的 KSPACING。');
    const other=customJob.extras.trim();
    if(other){
      if(other.length>500000||other[0]!=='@')fail('附加文本总长不超过 500 KB、首行使用 @文件名。');
      for(const f of other.split(/^@/m).slice(1)){
       const nl=f.indexOf('\n');if(nl<0)fail('附加文件至少需一行内容。');const key=f.slice(0,nl).trim(), body=f.slice(nl+1);
       if(!/^[A-Za-z0-9][\w.\-]{0,80}$/.test(key)||key.includes('..')||/^(?:POTCAR|WAVECAR|CHGCAR|CHG|INCAR|POSCAR|CONTCAR|KPOINTS|OUTCAR|OSZICAR|manifest.json|run_surface.py|submit.slurm)$/i.test(key)||Object.hasOwn(files,key))fail('附加文件名非法、重复或使用了保留文件名：'+key);
       files[key]=body.endsWith('\n')?body:body+'\n';
      }
    }
    if(customJob.slurm)files['submit.slurm']=slurmOutput({...sched,name:n},0)+`if [[ ! -s POTCAR ]]; then echo "Missing local licensed POTCAR"; exit 2; fi
if [[ -e OUTCAR || -e OSZICAR || -e CONTCAR ]]; then echo "Refusing to overwrite previous outputs"; exit 2; fi
srun "\${VASP_BIN:-vasp_std}"
`;
    files['输入核对.txt']='元素顺序：'+st.species.join(' ')+'\n原子数：'+st.atoms+'\n'+(tags.KSPACING&&files.KPOINTS?'存在 KPOINTS；实际网格应按 KPOINTS，不按 KSPACING。\n':'')+(tags.ISTART&&tags.ISTART!=='0'?'按 ISTART 检查所需 WAVECAR。\n':'')+(tags.ICHARG==='11'||tags.ICHARG==='1'?'按 ICHARG 检查所需 CHGCAR 与基态一致性。\n':'');
    pack(files,n);msg('已导出自定义 VASP 作业；输入核对说明包含元素顺序和重复 k 点设置提示。');
   },true)));
 }
 function save(){
  const job={drawing,sched,rankState,format:'surface-reaction-project/1',p,vib,therm,pathOpt,tsFreq,astro,ec,reaction,cycle,customJob,band:!!band,profileEn,excTab,picked,pane,pickedRows:[...pickedRows],candidateInput:candidates&&candidates.seed===p.seed?{seed:candidates.seed,cfg:JSON.parse(candidates.cfg),extra:candidates.extra,dims:candidates.dims}:null};
  download(json(job),'surface-reaction-project.json','application/json');msg('项目已保存到本地 JSON。换电脑或重开窗口时可重新导入。');
 }
 function merge(a,b){if(!b||typeof b!=='object')return;for(const k of Object.keys(a))if(typeof a[k]===typeof b[k]&&(typeof a[k]==='string'||typeof a[k]==='boolean'))a[k]=b[k];}
 async function load(f){
  const d=JSON.parse(await read(f,25e6));if(d.format!=='surface-reaction-project/1')fail('不是本插件的项目文件。');
  if(d.p.seed)structure(d.p.seed);let newC=null;
  if(d.candidateInput){
   const s=structure(d.candidateInput.seed), dims=d.candidateInput.dims??2, extra=d.candidateInput.extra??[], b=makeCandidates(s,d.candidateInput.cfg,extra,dims);newC={...b,seed:d.candidateInput.seed,cfg:json(d.candidateInput.cfg),extra,dims};
  }
  if(d.p.seed&&newC&&d.p.seed!==newC.seed)fail('项目里的构型与原始结构不一致。请先更新搜索结果再恢复输出。');
  const rec={};
  for(const k of newC?.keep||[]){const x=d.p.records?.[k.id];if(!x)continue;if(x.geom)comparable(k.st,structure(x.geom));
   const clean=o=>o&&typeof o==='object'&&o.settings&&typeof o.settings==='object'&&Array.isArray(o.freq)&&o.freq.length<=2400&&o.freq.every(Number.isFinite)?o:null;
   rec[k.id]={geom:x.geom,opt:clean(x.opt),vib:clean(x.vib),positions:Array.isArray(x.positions)&&x.positions.length===k.st.atoms&&x.positions.every(r=>Array.isArray(r)&&r.length===6&&r.every(Number.isFinite))?x.positions:null};if(rec[k.id].geom&&rec[k.id].positions)rec[k.id].pair=validatePair(structure(rec[k.id].geom),rec[k.id].positions);
   if(rec[k.id].geom&&clean(x.staticOpt)&&Array.isArray(x.staticPositions)&&x.staticPositions.length===k.st.atoms&&x.staticPositions.every(r=>Array.isArray(r)&&r.length===6&&r.every(Number.isFinite))){rec[k.id].staticOpt=clean(x.staticOpt);rec[k.id].staticPositions=x.staticPositions;rec[k.id].staticPair=coordinateSnapshot(structure(rec[k.id].geom),x.staticPositions,newC.dims);}
  }
  merge(rankState,d.rankState);if(!['opt','static'].includes(rankState.basis))rankState.basis='opt';
  merge(p,d.p);merge(p.cfg,d.p.cfg);merge(p.vasp,d.p.vasp);merge(p.ends,d.p.ends);merge(vib,d.vib);merge(therm,d.therm);merge(pathOpt,d.pathOpt);merge(astro,d.astro);merge(cycle,d.cycle);merge(ec,d.ec);merge(reaction,d.reaction);merge(customJob,d.customJob);merge(drawing,d.drawing);merge(sched,d.sched);
  if(typeof d.astro?.cluster==='string')astro.cluster=d.astro.cluster;if(d.astro?.clusterOK===true)astro.clusterOK=true;
  p.extra=Array.isArray(d.p.extra)?d.p.extra.slice(0,180):[];p.records=rec;candidates=newC;pickedRows=new Set(Array.isArray(d.pickedRows)?d.pickedRows.filter(k=>newC?.keep.some(x=>x.id===k)):[]);
  picked=newC?.keep.some(x=>x.id===d.picked)?d.picked:'manual-000';
  tsFreq=d.tsFreq&&Array.isArray(d.tsFreq.freq)&&d.tsFreq.freq.length<=2400&&d.tsFreq.freq.every(Number.isFinite)?d.tsFreq:null;
  band=null;framePick=0;profileEn=null;pathPairs=[];
  if(d.band&&p.ends.a&&p.ends.b&&p.ends.ok){band=makePath(structure(p.ends.a),structure(p.ends.b),+p.ends.n,true,p.ends.group,dims());band.sig=json([p.ends,dims()]);if(d.profileEn?.report)try{profileEn=await readCI(d.profileEn.report);}catch{profileEn=null;}}
  pane=['search','rank','path','energy','custom','guide'].includes(d.pane)?d.pane:'search';excTab=['photo','thermal','electro'].includes(d.excTab)?d.excTab:'photo';
  render();msg('已打开项目。');
 }
 function render(){
  cancelDraw?.();cancelDraw=null;
  const body=$('div',{class:'lim'}), before=wrap.scrollTop;
  body.append($('header',{class:'hero'},$('div',{},$('div',{class:'tag'},'DEEPSEEK HARNESS · VASP PROJECT'),$('h1',{},'材料计算工作台'),$('p',{},'吸附构型搜索　/　自由能　/　过渡态　/　催化能态')),
    $('div',{},field('项目名称',form(p,'name')),bar(picker('打开项目',async([f])=>load(f),{accept:'.json'}),button('保存项目',save)))),
    $('nav',{class:'nav','aria-label':'工作台导航'},...[
     ['search','01　结构搜索'],['rank','02　收敛结构与自由能'],['path','03　CI-NEB 与过渡态'],['energy','04　催化能态'],['custom','05　自定义任务'],['guide','06　计算手册与排错']
    ].map(([k,label])=>{const b=button(label,()=>{pane=k;render();wrap.scrollTop=0;},k===pane);b.setAttribute('aria-pressed',String(k===pane));return b;})));
  els.notice=$('div',{class:'hint','role':'status',hidden:''});body.append(els.notice);
  try{
   if(pane==='rank'&&candidates&&(candidates.seed!==p.seed||candidates.dims!==dims()))body.append(card('原始结构已修改',note('先回到「结构搜索」更新候选，才能用新模型排名。')));
   else if(pane==='guide')body.append(mountGuide({$,button,download,field,links,note,row,bar,go:id=>{pane=id;render();wrap.scrollTop=0;}},CALC_GUIDE,guideState));
   else{
    body.append($('div',{class:'guide-shortcut'},button('查本节流程与排错',()=>{guideState.section=pane;guideState.q='';pane='guide';render();wrap.scrollTop=0;})));
    body.append(pane==='search'?search():pane==='rank'?analysisPane():pane==='path'?pathPane():pane==='energy'?catalyst():customPane());
   }
  }catch(e){body.append(note(e.message||String(e),'err'));}
  wrap.replaceChildren(body);wrap.scrollTop=before;
 }
 const SHELL_GUIDE='先审阅输入；本软件不保证计算参数对你的体系已收敛。\n把作业包解压到服务器，放入你有授权的 POTCAR，或设 VASP_POTCAR=/path/to/POTCAR。\npython3 run_surface.py check 只检查输入和元素顺序，不运行 VASP。\n在已分配的 Slurm 资源中，确认 VASP_BIN、SLURM_NTASKS 或 VASP_RANKS，然后 python3 run_surface.py run ads-001（替换编号）；只有根目录任务可省略编号。不在登录节点直接跑大任务。\n本脚本不自动投队列；使用你集群的 sbatch 脚本或已有分配。mpirun 可以用 VASP_LAUNCHER=mpirun 和 VASP_RANKS。\nNEB 可先安装兼容 ASE 后 python3 run_surface.py idpp；核对输出，MPI ranks 必须为中间图像数的整数倍。\n使用自有授权 VASP 与 POTCAR；压缩包不提供这些文件。\n';
 render();return ()=>cancelDraw?.();
}

const {createElement:h,useEffect,useRef}=require('react');
const PANEL='vasp-surface-reaction';
function Icon({size=20}={}){
 return h('svg',{width:size,height:size,viewBox:'0 0 24 24',fill:'none','aria-hidden':true},
 h('path',{d:'M12 2.9 20.3 7.5v9L12 21.1l-8.3-4.6v-9L12 3z M3.7 7.5 12 12l8.3-4.5 M12 12v9.1 M7.8 5.2l8.3 4.6v9',stroke:'currentColor',strokeWidth:1.45,strokeLinejoin:'round'}));
}
function Page(){
 const ref=useRef(null);
 useEffect(()=>ref.current?mountSurface(ref.current):undefined,[]);
 return h('div',{ref,style:{width:'100%',height:'100%',minHeight:0,overflow:'hidden'}});
}
const inject=['slots'];
function apply(ctx){
 ctx.effect(function*(){
   yield ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key:PANEL,inject:()=>({})},Page));
   yield ctx.slots.inject('sidebar.panellist',()=>ctx.slots.register({name:'sidebar.panellist',id:PANEL,order:17,label:()=> '材料计算工作台'},Icon));
 });
}

return {name:'surface-reaction-client',inject,apply};
},meta:()=>({})});
