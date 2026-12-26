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
