#!/usr/bin/env python3
"""Two-stage ASE CI-NEB with calculator calls to licensed, locally installed VASP."""
from pathlib import Path
import argparse, hashlib, json, os, re, shutil, subprocess
import numpy as np
from ase.constraints import FixAtoms
from ase.calculators.calculator import Calculator, all_changes
from ase.io import read, write
from ase.mep import NEB
from ase.optimize import FIRE
from ase.data import covalent_radii

ROOT = Path(__file__).resolve().parent

def reach(images, pre, climb, k, steps, log, callback=None, restart=None):
    neb = NEB(images, k=k, method='improvedtangent', climb=False, parallel=False, allow_shared_calculator=False)
    opt = FIRE(neb, logfile=str(log/'pre-neb.log'), trajectory=str(log/'pre-neb.traj'), maxstep=.12)
    if not opt.run(fmax=pre, steps=steps):
        raise RuntimeError('Ordinary NEB pre-stage did not converge. Inspect pre-neb files; not starting climbing.')
    if callback: callback('preconverged', neb)
    neb.climb = True
    opt = FIRE(neb, logfile=str(log/'climb.log'), trajectory=str(log/'climb.traj'), maxstep=.08)
    if not opt.run(fmax=climb, steps=steps):
        raise RuntimeError('Climbing stage did not converge. Inspect climb files; no TS candidate is certified.')
    if callback: callback('cineb-converged', neb)
    return neb

class VaspImage(Calculator):
    implemented_properties = ['energy', 'free_energy', 'forces']
    def __init__(self, work, cmd, inputs, pots):
        super().__init__()
        self.work, self.cmd = work, cmd
        self.n = 0
        work.mkdir()
        for k in ['INCAR','KPOINTS']:
            shutil.copyfile(inputs/k, work/k)
        (work/'POTCAR').symlink_to(pots)

    def calculate(self, atoms=None, properties=('energy','forces'), system_changes=all_changes):
        super().calculate(atoms, properties, system_changes)
        self.n += 1
        work=self.work
        for f in ('OUTCAR', 'OSZICAR', 'CONTCAR', 'vasprun.xml'):
            (work/f).unlink(missing_ok=True)
        write(work/'POSCAR', self.atoms, format='vasp', direct=True, sort=False)
        with (work/'vasp.log').open('ab') as log:
            log.write(f'\n### Evaluation {self.n}\n'.encode()); log.flush()
            code=subprocess.run(self.cmd, cwd=work, stdout=log, stderr=subprocess.STDOUT, check=False)
        if code.returncode:
            raise RuntimeError(f'VASP error in {work.name}, evaluation {self.n}; see vasp.log.')
        t=(work/'OUTCAR').read_text(errors='replace')
        if not re.search(r'General timing and accounting informations? for this job',t,re.I) or not re.search(r'aborting loop because EDIFF is reached',t,re.I):
            raise RuntimeError(f'Electronic convergence missing in {work.name}; inspect OUTCAR.')
        frame=read(work/'OUTCAR', index=-1, format='vasp-out')
        if not np.array_equal(frame.numbers,self.atoms.numbers):
            raise RuntimeError('Atom ordering of the VASP output changed.')
        force=np.asarray(frame.get_forces(apply_constraint=False))
        ene=float(frame.get_potential_energy())
        free=float(frame.get_potential_energy(force_consistent=True))
        if not np.isfinite(force).all() or not np.isfinite([ene,free]).all():
            raise RuntimeError('Non-finite forces or energy.')
        # A smearing-dependent free energy is the functional consistent with ionic forces.
        self.results={'energy':free,'free_energy':free,'forces':force}
        self.zero=ene

def task_key(root, paths, m):
    inputs=[paths[0].read_bytes(),paths[-1].read_bytes(),(root/'INCAR').read_bytes(),(root/'KPOINTS').read_bytes()]
    nums=[len(paths)-1,int(m['period']),m['preForce'],m['climbForce'],m['spring'],m['steps']]
    values=[format(float(x),'.14g').encode() for x in nums]
    return hashlib.sha256(b'\0'.join(inputs+values)).hexdigest()

def potential_order(path):
    if not path.is_file():
        raise RuntimeError('Provide licensed POTCAR in export root or set VASP_POTCAR.')
    with path.open('rb') as f:
        return [m[1].decode() for x in f if (m:=re.match(rb'^\s*VRHFIN\s*=\s*([A-Z][a-z]?)\s*:',x))]

def main():
    args=argparse.ArgumentParser()
    args.add_argument('--check',action='store_true')
    opts=args.parse_args()
    m=json.loads((ROOT/'manifest.json').read_text())
    if m.get('kind')!='cineb' or m.get('engine')!='ase':raise RuntimeError('This package is not an ASE CI-NEB job.')
    n=int(m['images']); period=int(m['period'])
    paths=[ROOT/f'{i:02d}'/'POSCAR' for i in range(n+2)]
    if task_key(ROOT,paths,m)!=m.get('runKey'):raise RuntimeError('Endpoints or CI-NEB inputs were edited after export. Re-export from the plugin. Interior IDPP is allowed.')
    imgs=[read(p,format='vasp') for p in paths]
    for img in imgs:
        img.pbc=tuple(i<period for i in range(3))
        if not np.array_equal(img.numbers,imgs[0].numbers) or not np.allclose(img.cell,imgs[0].cell,rtol=0,atol=1e-6):
            raise RuntimeError('Cell or atom order differs between images.')
        if any(not isinstance(c,FixAtoms) for c in img.constraints):
            raise RuntimeError('This ASE CI-NEB template accepts only TTT/FFF atoms, not partially fixed directions.')
    def fixed(a): return sorted(i for c in a.constraints for i in c.get_indices())
    if any(fixed(a)!=fixed(imgs[0]) for a in imgs):
        raise RuntimeError('Image constraints differ.')
    ids=fixed(imgs[0])
    if ids and any(not np.allclose(img.positions[ids],imgs[0].positions[ids],atol=1e-5,rtol=0) for img in imgs):
        raise RuntimeError('Fixed atoms move along the path.')
    pot=Path(os.environ.get('VASP_POTCAR',ROOT/'POTCAR')).expanduser().resolve()
    if potential_order(pot)!=paths[0].read_text().splitlines()[5].split():
        raise RuntimeError('POTCAR order differs from POSCAR.')
    for i,img in enumerate(imgs):
        r=covalent_radii[img.numbers]
        q=img.get_all_distances(mic=period>0)/(r[:,None]+r[None,:])
        np.fill_diagonal(q,np.inf)
        if q.min()<.64:raise RuntimeError(f'Clashing image {i:02d}; apply IDPP or inspect endpoints and mapping.')
    if opts.check:
        print('CI-NEB preflight passed; no VASP run.')
        return
    exe=shutil.which(os.environ.get('VASP_BIN','vasp_std'))
    launch=os.environ.get('VASP_LAUNCHER','srun')
    if not exe or launch not in ('direct','srun','mpirun'):raise RuntimeError('Set VASP_BIN and a valid VASP_LAUNCHER.')
    ranks=os.environ.get('VASP_RANKS') or os.environ.get('SLURM_NTASKS')
    if launch=='srun' and not os.environ.get('SLURM_JOB_ID'):raise RuntimeError('srun requires an active allocation.')
    if launch=='mpirun' and (not ranks or not ranks.isdigit() or int(ranks)<1):raise RuntimeError('Set VASP_RANKS.')
    cmd=([exe] if launch=='direct' else ([launch,'-n',ranks,exe] if ranks else [launch,exe]))
    out=ROOT/'cineb-results';out.mkdir()
    for i,img in enumerate(imgs):img.calc=VaspImage(out/f'{i:02d}',cmd,ROOT,pot)
    def save(phase,neb):
        data={'schema':'surface-cineb/2','runKey':m['runKey'],'method':'ASE+VASP CI-NEB','status':phase,
              'metric':'VASP TOTEN (force-consistent)','E':[float(x.get_potential_energy()) for x in imgs],
              'image_e0':[float(x.calc.zero) for x in imgs],
              'projectedFmax': float(np.linalg.norm(neb.get_forces().reshape((-1,3)),axis=1).max()),
              'targetFmax':m['climbForce']}
        data['highestInternal']=int(np.argmax(data['E'][1:-1]))+1
        tmp=out/'cineb-result.tmp';tmp.write_text(json.dumps(data,indent=2));tmp.replace(out/'cineb-result.json')
        for i,img in enumerate(imgs):write(out/f'{i:02d}'/'CONTCAR',img,format='vasp',direct=True,sort=False)
        if phase=='cineb-converged':write(out/'TS-candidate.CONTCAR',imgs[data['highestInternal']],format='vasp',direct=True,sort=False)
    reach(imgs,m['preForce'],m['climbForce'],m['spring'],m['steps'],out,save)
    print('CI-NEB forces converged. Verify a single reaction-coordinate imaginary mode on the TS candidate.')
if __name__=='__main__':
    main()
