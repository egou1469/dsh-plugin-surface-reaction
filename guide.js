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
