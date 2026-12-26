export const VIEW_COLORS={Zn:'#8899b6',In:'#af72d7',S:'#e7be16',C:'#555d67',O:'#e44941',H:'#f6f6f3',Ti:'#7f8eaa',N:'#3e68d0',Fe:'#d97832',Co:'#bd6188',Ni:'#68b887',Cu:'#c78856',Si:'#dda178',Se:'#e4983e',P:'#ef843a',Cl:'#5dc46c',F:'#68c98a',Cd:'#ccac91',Mo:'#7d91b7',W:'#657d9c',Al:'#b7acbd',Ca:'#8ac55e',Mg:'#85d36a',Na:'#a47ae5',K:'#9667c9',B:'#e5b38b',Pt:'#b7b5af',Au:'#dfb753'};
export function pairRules(txt, species){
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
export function modelBonds(st,opts,active=[],period=3){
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
export function positionsFromOUTCAR(t,n){
 const re=/^\s*POSITION\s+TOTAL-FORCE\s*\(eV\/Angst\)/gmi, matches=[...t.matchAll(re)];
 if(!matches.length||!n)return null;
 const m=matches.at(-1);
 const lines=t.slice(m.index+m[0].length).split(/\r?\n/).filter(x=>x.trim()&&!/^\s*-+\s*$/.test(x)).slice(0,n);
 const rows=lines.map(x=>x.trim().split(/\s+/).slice(0,6).map(Number));
 if(rows.length!==n||rows.some(r=>r.length!==6||!r.every(Number.isFinite)))return null;
 return rows;
}
export function validatePair(st,rows,limit=.012){
 if(!rows||rows.length!==st.atoms)return null;
 const dis=rows.map((x,i)=>norm(mic(st,sub(x.slice(0,3),st.a[i].r))));
 const max=Math.max(...dis);
 return {ok:max<=limit,max};
}
export function stripJobValues(text){
 const keys={};
 for(const s of text.split('\n').flatMap(x=>x.split(/[#!]/)[0].split(';'))){
  const m=s.match(/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/i);if(m)keys[m[1].toUpperCase()]=m[2].trim();
 }
 return keys;
}
export function slurmOutput(s,n){
 const name=String(s.name||'vasp-task').trim();if(!/^[\w-]{1,48}$/.test(name))fail('Slurm 作业名只用字母、数字、下划线、连字符。');
 const rank=range(s.ranks,1,4096,'MPI ranks',true), cpu=range(s.cpu,1,128,'CPU/rank',true);
 const wall=String(s.wall).trim();if(!/^\d{1,3}:[0-5]\d:[0-5]\d$/.test(wall)||/^0+:00:00$/.test(wall))fail('时限用 HHH:MM:SS 格式，且不能为 0。');
 for(const key of ['part','account'])if(s[key]&&!/^[\w.-]{1,48}$/.test(s[key]))fail('分区/账户只允许英文、数字、下划线、连字符、点。');
 const arr=n?'#SBATCH --array=0-'+(n-1)+'%'+Math.min(n,range(s.parallel,1,128,'最大并行任务数',true))+'\n':'';
 return '#!/usr/bin/env bash\n#SBATCH -J '+name+'\n#SBATCH -n '+rank+'\n#SBATCH -c '+cpu+'\n#SBATCH -t '+wall+'\n'+arr+
  (s.part?'#SBATCH -p '+s.part+'\n':'')+(s.account?'#SBATCH -A '+s.account+'\n':'')+
  'set -euo pipefail\ncd -- "${SLURM_SUBMIT_DIR:-$PWD}"\nexport OMP_NUM_THREADS="${SLURM_CPUS_PER_TASK:-1}"\n';
}
export function combineAds(slab, xyz, face='top'){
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
export async function fileSetDigest(values){
 if(!globalThis.crypto?.subtle)fail('当前界面不支持本地作业指纹；请通过本机 Harness 网页或受信任的 HTTPS 打开。');
 const bytes=new TextEncoder().encode(values.join('\u0000'));
 const dig=new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes));
 return [...dig].map(x=>x.toString(16).padStart(2,'0')).join('');
}
export function coordinateSnapshot(st,rows,mode=3,tolerance=.012){
 if(!rows||rows.length!==st.atoms)return null;
 const max=Math.max(...rows.map((x,i)=>norm(mic(st,sub(x.slice(0,3),st.a[i].r),mode))));
 return {ok:max<=tolerance,max};
}
export function possibleMinimum(rec){return !!(rec?.geom&&rec?.opt?.done&&rec?.opt?.ionic&&rec?.opt?.electronic&&rec.pair?.ok!==false&&Number.isFinite(rec.opt.E));}
export function matchedStatic(rec){
 const s=rec?.staticOpt;
 return possibleMinimum(rec)&&s?.done&&s?.electronic&&rec.staticPair?.ok&&Number.isFinite(s.E)&&+(s.settings.NSW??NaN)===0;
}
