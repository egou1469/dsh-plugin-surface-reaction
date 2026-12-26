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
