const NUM='[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[EeDd][+-]?\\d+)?';
const numRe=new RegExp('^'+NUM+'$');
const number=x=>Number(String(x).replace(/[Dd]/g,'E'));
const validRaw=x=>numRe.test(x)&&Number.isFinite(number(x));
const tokens=s=>String(s||'').split(/[!#]/)[0].trim().split(/\s+/).filter(Boolean);
const fail=s=>{throw Error(s);};
function det(v){return v[0][0]*(v[1][1]*v[2][2]-v[1][2]*v[2][1])-v[0][1]*(v[1][0]*v[2][2]-v[1][2]*v[2][0])+v[0][2]*(v[1][0]*v[2][1]-v[1][1]*v[2][0]);}
export function parsePOSCAR(input){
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
export function structure(s){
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
export function writePOS(s,title='surface model'){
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
export function atomList(v,n){
 const ids=new Set();for(const p of String(v||'').trim().split(/[,，、;；\s]+/).filter(Boolean)){
  const m=p.match(/^(\d+)(?:-(\d+))?$/);if(!m)fail('原子编号格式示例：33-48 或 33,36,40。');
  const a=+m[1],b=m[2]?+m[2]:a;if(a<1||b<a||b>n)fail('原子编号超出结构范围。');for(let i=a;i<=b;i++)ids.add(i-1);
 }
 return [...ids].sort((a,b)=>a-b);
}
const radii={H:.31,B:.84,C:.76,N:.71,O:.66,F:.57,Al:1.21,Si:1.11,P:1.07,S:1.05,Cl:1.02,Ti:1.6,Fe:1.32,Co:1.26,Ni:1.24,Cu:1.32,Zn:1.22,Se:1.2,Mo:1.54,Ag:1.45,Cd:1.44,In:1.42,W:1.62,Pt:1.36,Au:1.36};
const cr=e=>radii[e]||1.2;
export function sample(s,cfg){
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
export function comparable(a,b){
 if(a.a.length!==b.a.length||a.species.join()!==b.species.join()||a.counts.join()!==b.counts.join()||a.a.some((x,i)=>x.e!==b.a[i].e))fail('端点/输出的元素、原子数或物种顺序不同。');
 if(a.L.some((v,i)=>norm(sub(v,b.L[i]))>1e-5))fail('晶格不同：同一路径或吸附构型排序必须使用同一晶胞。');
}
export function makePath(a,b,n,confirmed,groups='',period=2){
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
export function outcar(t){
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
export function thermo(freq,temp,cut=30,imagTolerance=30){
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
export function che(g,n,u,ph,t,scale){
 range(g,-100,100,'ΔG°');range(n,-20,20,'消耗 H⁺/e⁻ 对数',true);range(u,-10,10,'电位');range(ph,0,14,'pH');range(t,1,2000,'温度');
 const term=n*(u+(scale==='SHE'?KB*t*Math.log(10)*ph:0));
 return {term,g:g+term};
}
export function sameBasin(a,b,ids){comparable(a,b);if(!ids.length)return false;
 return Math.sqrt(ids.reduce((s,i)=>s+norm(mic(a,sub(a.a[i].r,b.a[i].r)))**2,0)/ids.length)<.24;
}
export function setup(cfg){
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
export const incText=inc=>Object.entries(inc).map(([k,v])=>k+' = '+v).join('\n')+'\n';
export function optical(cfg,st,opts){
 const q=setup({...cfg,atoms:st.atoms}), nb=range(opts.nbands,2,6000,'NBANDS',true), sigma=range(opts.cshift,.005,.5,'CSHIFT'); 
 return {'POSCAR':writePOS(st),'KPOINTS':q.K,'INCAR':incText({...q.base,IBRION:-1,NSW:0,LOPTICS:'.TRUE.',NBANDS:nb,CSHIFT:sigma,NEDOS:2001,LWAVE:'.TRUE.'}), '说明.txt':'独立粒子介电/吸收谱输入，不是激发态反应路径。请为 NBANDS、k 点、CSHIFT 做收敛验证。slab 真空使三维介电量随晶胞高度变化，避免直接比较不同真空厚度的强度。\n适用：采用本项目 PBE 非自旋模板；如需磁性、SOC、杂化泛函或其他设置，从你的收敛体系生成同等级设置。\n'};
}
export function deltaScf(cfg,st,opts){
 if(cfg.spin==='2')fail('这个 ΔSCF 模板仅支持非自旋闭壳层。');
 const q=setup(cfg), nb=range(opts.nbands,2,6000,'NBANDS',true), mesh=q.K.split('\n')[3];if(mesh!=='1 1 1')fail('此模板只支持 Γ 点 1 1 1；多 k 点占据不可把同一占据列表简单复制。');
 const N=range(opts.nel,2,12000,'NELECT（来自已收敛基态）',true),
   from=range(opts.from,1,nb,'空穴带编号',true), to=range(opts.to,1,nb,'电子带编号',true);
 if(N%2||N/2>=nb||from>N/2||to<=N/2)fail('仅支持闭壳层、偶数电子的中性激发模板；请选一个占据带和一个空带并提供足够的空带。');
 if(!opts.confirm)fail('请先确认基态同一结构、同一设置、Γ 点、非自旋，并保持已有 WAVECAR。');
 const occ=Array.from({length:nb},(_,i)=>i<N/2?1:0);occ[from-1]-=.5;occ[to-1]+=.5;
 return {'POSCAR':writePOS(st),'KPOINTS':q.K,'INCAR':incText({...q.base,ISTART:1,ICHARG:0,ALGO:'Damped',TIME:0.4,LDIAG:'.FALSE.',ISMEAR:-2,NELECT:N,NBANDS:nb,FERWE:occ.join(' '),IBRION:-1,NSW:0,LWAVE:'.TRUE.',LCHARG:'.TRUE.'}), '说明.txt':'准备 Γ 点、非自旋的 ΔSCF 垂直跃迁单点，和同一结构的收敛基态能量相减。请复制对应 WAVECAR 并根据 OUTCAR 确认成功读入、核查带序、占据、差分电荷/载流子定位及态跟踪。\n该模板不预测跃迁选择定则、不提供自旋纯态，也不生成激发态几何或过渡态。近简并/强杂化体系可能出现占据交换；不应直接把结果用作路径上的激发面。\n'};
}
export function bondDelta(a,b,breaks,forms,period=3){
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
export function fromXYZ(str,margin=10){
 const lines=String(str).replace(/^\uFEFF/,'').trim().split(/\r?\n/), len=range(lines[0],1,800,'XYZ 原子数',true), extra=range(margin,6,60,'额外真空宽度');
 if(lines.length!==len+2)fail('XYZ 要求单帧：原子数、注释及逐行元素和三维坐标。');
 if(/Lattice\s*=/i.test(lines[1]))fail('检测到带晶胞的扩展 XYZ：请保留原有晶胞并转换为 POSCAR 后再导入。');
 const groups=new Map();
 const atoms=lines.slice(2).map(l=>{const [e,...v]=l.trim().split(/\s+/);if(v.length!==3||!v.every(validRaw)||!/^([A-Z][a-z]?)$/.test(e))fail('XYZ 原子行无效。');const r=v.map(number);if(!groups.has(e))groups.set(e,[]);groups.get(e).push(r);return r;});
 const minima=[0,1,2].map(i=>Math.min(...atoms.map(x=>x[i]))), lens=minima.map((x,i)=>Math.max(...atoms.map(y=>y[i]))-x+extra);
 const buf=['Molecule from XYZ','1.0',...lens.map((l,i)=>[0,1,2].map(j=>i===j?l:0).join(' ')),[...groups.keys()].join(' '),[...groups.values()].map(a=>a.length).join(' '),'Cartesian',...[...groups.values()].flat().map(r=>r.map((x,i)=>(x-minima[i]+extra/2).toFixed(10)).join(' '))].join('\n')+'\n';
 return structure(buf).text;
}
export function variations(st,cfg,period=3){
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
export function manualSet(st,txt,ids){
 const buf=txt.map(x=>structure(x));buf.forEach(s=>{comparable(st,s);if(s.a.some((a,i)=>a.f.join()!==st.a[i].f.join()))fail('手工候选须保持一致的约束。');});
 const items=[st,...buf]; if(items.length>181)fail('手工候选一次最多 180 个。');
 const keep=items.map((s,i)=>({id:i?'ads-'+String(i).padStart(3,'0'):'manual-000',kind:i?'import':'seed',desc:i?'手工候选 '+i:'原始结构',st:s}));
 return {keep,tried:buf.length,clashes:0,duplicate:0,nsites:0,searched:0,possible:buf.length,mol:atomList(ids,st.atoms).length?atomList(ids,st.atoms):st.a.map((_,i)=>i)};
}
