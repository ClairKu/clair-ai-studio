(() => {
'use strict';
const $=id=>document.getElementById(id), movie=$('movie');
if(!matchMedia('(prefers-reduced-motion: reduce)').matches){movie.play().catch(()=>{});}
$('replay').onclick=()=>{movie.currentTime=0;movie.play().catch(()=>{});};
const catalog='urn:example:yingmi:a2ui:account-diagnosis:1',records={high:{target:40,actual:46,parts:[28,18]},low:{target:40,actual:34,parts:[22,12]}};
const make=(name,t,cl)=>{const e=document.createElement(name);if(t!=null)e.textContent=t;if(cl)e.className=cl;return e;};
const surface=$('surface'),wire=$('wire'),log=$('log'); let modern=true,serial=0,active=null,lines=[],messages=[],snap=null,sequence=0;
function addLog(key,desc,payload){if(payload)messages.push(payload);lines.push([key,desc]);log.replaceChildren(...lines.slice(-5).map(([k,s])=>{const li=make('li');li.append(make('code',k),document.createTextNode('　'+s));return li;}));wire.textContent=messages.length?JSON.stringify(messages,null,2):'本轮未发送 A2UI 消息。';}
const ptr=key=>({'@path':'/'+key});
function model(){return {title:'权益资产占比',target:snap.target,actual:snap.actual,delta:snap.actual-snap.target,asOf:'2026-12-07',details:null};}
function defs(){return [
 {id:'root',component:'Column',children:['title','compare','badge','date','button','parts']},
 {id:'title',component:'Text',text:ptr('title')},
 {id:'compare',component:'AllocationComparison',target:ptr('target'),actual:ptr('actual')},
 {id:'badge',component:'DeviationBadge',delta:ptr('delta')},
 {id:'date',component:'SnapshotDate',value:ptr('asOf')},
 {id:'button',component:'Button',child:'label',action:{event:{name:'show_breakdown',userMessage:'查看权益构成'}}},
 {id:'label',component:'Text',text:'查看权益构成'},
 {id:'parts',component:'BreakdownList',items:ptr('details')}
];}
function outputText(s){surface.replaceChildren(make('p',s,'notice'));}
function render(){
 const st=active;if(!st)return;const data=st.data,nodes=new Map(st.components.map(n=>[n.id,n]));
 const val=x=>x&&typeof x==='object'?data[x['@path'].slice(1)]:x;
 function node(id){
  const x=nodes.get(id);if(!x)throw Error('unregistered ID');
  switch(x.component){
   case 'Column': {const box=make('div');x.children.forEach(c=>box.append(node(c)));return box;}
   case 'Text':return make(id==='title'?'h3':'span',val(x.text));
   case 'AllocationComparison': {const b=make('div');[['目标',val(x.target)],['当前',val(x.actual)]].forEach(([label,n],i)=>{const r=make('div',null,'barrow '+(i?'actual':'')),track=make('span',null,'track'),bar=make('i');bar.style.width=n+'%';track.append(bar);r.append(make('span',label),track,make('strong',n+'%'));b.append(r);});return b;}
   case 'DeviationBadge':{const d=val(x.delta);return make('span',d===0?'与目标持平':(d>0?'高出 ':'低于 ')+Math.abs(d)+' 个百分点','delta');}
   case 'SnapshotDate':return make('div','估值日 '+val(x.value)+' · 虚构快照','asof');
   case 'Button': {const btn=make('button',null,'callBtn');btn.type='button';btn.append(node(x.child));btn.setAttribute('aria-expanded',String(data.details!==null));if(data.details){btn.disabled=true;btn.textContent='已展开权益构成';}btn.onclick=()=>dispatch(st.id,x.id,x.action.event);return btn;}
   case 'BreakdownList': {const box=make('div'),rows=val(x.items);if(rows){box.className='items';box.append(make('small','以下均占账户总资产'));rows.forEach(([label,n])=>{const r=make('div',null,'numb');r.append(make('span',label),make('b',n+'%'));box.append(r);});}return box;}
   default:throw Error('unknown component');
  }}
 surface.replaceChildren(node('root'));
}
function dispatch(id,source,event){
 if(!active||active.id!==id||source!=='button'||event.name!=='show_breakdown'||!records[$('scenario').value])return;
 const s=$('scenario').value;
 const msg={version:'1.0',action:{name:event.name,surfaceId:id,sourceComponentId:source,timestamp:new Date().toISOString(),userMessage:event.userMessage,context:{}}};
 addLog('action','点了明细，回传这个动作。',msg);
 const rec=records[s];const rows=[['境内权益',rec.parts[0]],['境外权益',rec.parts[1]]];
 const rep={version:'1.0',updateDataModel:{surfaceId:id,path:'/details',value:rows}};
 active.data.details=rep.updateDataModel.value;
 addLog('updateDataModel','演示服务校验后，只补当前卡的明细。',rep);render();
}
function start(){
 const previous=active;serial++;lines=[];messages=[];active=null;snap=null;surface.replaceChildren();
 if(previous)addLog('deleteSurface','切换样本或终端，先移除旧卡。',{version:'1.0',deleteSurface:{surfaceId:previous.id}});
 const s=$('scenario').value;
 $('modern').setAttribute('aria-pressed',String(modern));$('legacy').setAttribute('aria-pressed',String(!modern));
 if(s==='denied'){outputText('你没有这个账户的查看权限。');addLog('权限校验','拒绝读取，页面不展示账户数值。');return;}
 if(s==='stale'){outputText('最近可用快照为 2026-11-30，已超出演示有效期。请刷新账户数据后再诊断。');addLog('快照校验','快照过期，跳过偏离计算与详情查询。');return;}
 snap=records[s];addLog('账户服务','返回同一日期、同一分母的目标与实际占比。');
 if(!modern){outputText('估值日 2026-12-07。权益占账户总资产 '+snap.actual+'%，目标 '+snap.target+'%，'+(snap.actual>snap.target?'高出':'低于')+' 6 个百分点。境内权益占总资产 '+snap.parts[0]+'%，境外权益占 '+snap.parts[1]+'%。');addLog('文字兜底','宿主未声明组件目录，返回可独立阅读的摘要。');return;}
 const id='demo-allocation-'+(++sequence);const req={version:'1.0',createSurface:{surfaceId:id,catalogId:catalog,sendDataModel:false,components:defs(),dataModel:model()}};
 active={id,components:req.createSurface.components,data:req.createSurface.dataModel};
 // Keep the original message immutable in the trace, even as the surface changes.
 addLog('createSurface','界面说明到了，工作台用本地组件绘制。',JSON.parse(JSON.stringify(req)));render();
}
$('scenario').onchange=start;$('legacy').onclick=()=>{if(modern){modern=false;start();}};$('modern').onclick=()=>{if(!modern){modern=true;start();}};start();
})();
