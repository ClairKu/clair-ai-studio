const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const variant=document.body.className, main=$('main'), dialog=$('dialog')
let cancelMotion=()=>{},hideTimer,toastTimer
function toast(t){clearTimeout(toastTimer);$('#notice').textContent=t;$('#notice').hidden=false;toastTimer=setTimeout(()=>$('#notice').hidden=true,2800)}
async function copy(v){try{await navigator.clipboard.writeText(v);toast('已复制')}catch{let t=document.createElement('textarea');t.value=v;dialog.replaceChildren(t);dialog.showModal();t.select();try{if(document.execCommand('copy')){dialog.close();toast('已复制');return}}catch{} dialog.insertAdjacentHTML('beforeend','<p>请选中并手动复制</p><button data-dismiss>关闭</button>')}}
function drop(show){clearTimeout(hideTimer);$('#drop').setAttribute('aria-expanded',show);$('#mega').hidden=!show}
function closeNav(){drop(false);$('nav').classList.remove('open');$('#menu').setAttribute('aria-expanded','false');$('#menu').innerHTML=icon('menu',26)}
const desktop=()=>matchMedia('(min-width:1051px) and (hover:hover)').matches
let byHover=false
$('.hub').addEventListener('mouseenter',()=>{if(desktop()){byHover=true;drop(true)}})
$('.hub').addEventListener('mouseleave',()=>{if(desktop())hideTimer=setTimeout(()=>drop(false),200)})
$('#drop').onclick=()=>{drop((byHover&&desktop())||$('#mega').hidden);byHover=false}
$('#menu').onclick=()=>{drop(false);let o=$('nav').classList.toggle('open');$('#menu').setAttribute('aria-expanded',o);$('#menu').innerHTML=icon(o?'close':'menu',26)}
document.addEventListener('focusin',e=>{if(!e.target.closest('.hub'))drop(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('#mega').hidden)$('#drop').focus();else if($('nav.open'))$('#menu').focus();closeNav()}})
function syncFilter(){
const q=$('.listing input').value.trim().toLowerCase(),f=$('[data-filter][aria-pressed=true]').dataset.filter
let count=0
all('[data-id]').forEach(el=>{let c=byC(el.dataset.id),s=c?[c.role,c.title,c.tag,c.desc,c.keywords,byP(c.pid).name].join(' '):el.textContent+' '+el.dataset.role
s=s.toLowerCase()
let match=!q||s.includes(q)
if(!match&&c&&q.length>2){let grams=Array.from(q.slice(1),(_,i)=>q.slice(i,i+2)).filter(t=>!['我的','帮我','一个','如何','一下','怎么','基金'].includes(t));match=grams.some(t=>s.includes(t))}
el.hidden=!match||(f!=='全部'&&el.dataset.role!==f);if(!el.hidden)count++})
$('.empty').hidden=count>0
}
function changeGroup(b,key){for(const x of b.parentNode.querySelectorAll('[data-'+key+']'))x.setAttribute('aria-pressed',x===b)}
function mailData(){const f=new FormData($('#mail')),s='盈米 AI 咨询 · '+topics[f.get('topic')],t='您好，我想了解'+topics[f.get('topic')]+'。\n'+(f.get('org')?'机构名称：'+f.get('org')+'\n':'')+f.get('message');return [s,t]}
function updateDemo(n){
let k=$('[data-demo]').dataset.demo
const fields=all('[name=metric]:checked').map(x=>x.value)
$('#answer').innerHTML=demoResult(k,n,fields)
if(k==='build'){$('#prompt').textContent=fields.length?byC(k).prompt+' 指标包括'+fields.join('、')+'。':'请在上方选择至少一个指标。';$('[data-copy=prompt]').disabled=!fields.length}
}
document.addEventListener('click',e=>{
let b=e.target.closest('button'),link=e.target.closest('a')
if(!e.target.closest('header')||link)closeNav()
if(link&&link.getAttribute('href')==='#main'){e.preventDefault();main.focus();main.scrollIntoView();return}
if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}
if(link&&link.hash&&link.getAttribute('href').startsWith('#')&&link.hash===location.hash){e.preventDefault();routeTo()}
if(!b)return
let d=b.dataset
if('dismiss'in d)dialog.close()
if('top'in d)scrollTo(0,0)
if(d.qr){dialog.innerHTML=`<button data-dismiss aria-label="关闭">${icon('close')}</button><h3>${b.textContent}</h3><img src="media/${d.qr}qr.png" alt="${b.textContent}"><p>使用微信扫码</p>`;dialog.showModal()}
if(d.mode){changeGroup(b,'mode');$('#display').innerHTML=mode(+d.mode)}
if(d.filter){changeGroup(b,'filter');syncFilter()}
if('clear'in d){$('.listing input').value='';$('[data-filter]').click();$('.listing input').focus()}
if(d.copy)copy($('#'+d.copy).innerText)
if(d.tool)copy(d.tool)
if('email'in d)copy('oap@yingmi.cn')
if('mailcopy'in d&&$('#mail').reportValidity())copy(mailData().join('\n\n'))
if(d.opt) {changeGroup(b,'opt');updateDemo(+d.opt)}
})
document.addEventListener('input',e=>{if(e.target.matches('.listing input'))syncFilter();if(e.target.matches('#quantity,[name=metric]'))updateDemo(+e.target.value)})
document.addEventListener('submit',e=>{
e.preventDefault()
if(e.target.id==='mail'){const [s,t]=mailData();location.href='mailto:oap@yingmi.cn?subject='+encodeURIComponent(s)+'&body='+encodeURIComponent(t);toast('请在邮件客户端确认发送，或复制邮件内容')}
else if(e.target.closest('.heroB'))location.hash='cases?q='+encodeURIComponent(e.target.elements.q.value.trim())
else {syncFilter();($('.card:not([hidden])')||$('.empty')).scrollIntoView({block:'nearest'})}
})
function waves(){
const can=$('canvas'),ctx=can.getContext('2d'),holder=can.parentNode,pause=$('[data-pause]')
if(!ctx)return
let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,frame,vis=true,w,h,t=0,last=0,intensity=0,aim=0
function draw(){
ctx.clearRect(0,0,w,h)
ctx.globalCompositeOperation='lighter'
let seed=345,rand=()=>((seed=seed*16807%2147483647)/2147483647)
for(let i=0;i<320;i++){ctx.fillStyle='rgba(100,185,255,'+rand()*.55+')';const r=rand()*1.5;ctx.fillRect(rand()*w,rand()*h,r,r)}
const N=w>800?64:43, S=Math.ceil(w/4)
for(let i=0;i<N;i++){
let z=i/N,preX=0,preY=0,dy=0
ctx.beginPath()
for(let j=0;j<=S;j++){
let u=j/S,x=w*u,v=u*6.28,
arc=.755-.16*Math.cos(v+.32*Math.sin(t*.55))+z*.21,
twist=.13*Math.sin(v*1.58-1.95*z+t*.53+intensity)*Math.cos(v*.45-.24),
curve=.075*Math.sin(2.1*v+z*3.8-t*.43)+.013*Math.sin(5*v-z*6+t),
y=(arc+twist+curve)*h
if(!j)ctx.moveTo(x,y);else ctx.lineTo(x,y)
if(j%2===0){
let r=rand(),alpha=.22+.35*r
ctx.fillStyle=`rgba(${40+z*80},${135+z*80},255,${alpha})`
ctx.fillRect(x,y,r*1.2+.4,r*1.2+.4)
if(r>.987){ctx.fillStyle='#98ecff';ctx.fillRect(x,y,2.1,2.1);ctx.fillStyle='#278eff28';ctx.fillRect(x-2,y-2,6,6)}
}
}
ctx.lineWidth=i%15===0?1.3:.63;ctx.strokeStyle=`rgba(${22+z*40},${113+z*80},255,${i%15===0?.64:.12+.16*Math.sin(Math.PI*z)})`;ctx.stroke()
}
}
function resize(){const d=Math.min(2,devicePixelRatio||1);w=holder.clientWidth;h=holder.clientHeight;can.width=w*d;can.height=h*d;ctx.scale(d,d);draw()}
function loop(ms){if(ms-last>=42){last=ms;t+=.035;intensity+=(aim-intensity)*.08;draw()}frame=requestAnimationFrame(loop)}
function sync(){cancelAnimationFrame(frame);if(playing&&vis&&!document.hidden)frame=requestAnimationFrame(loop);pause.innerHTML=icon(playing?'pause':'play');pause.setAttribute('aria-label',playing?'暂停动效':'播放动效')}
holder.onpointermove=e=>aim=(e.clientX/w-.5)*.8;pause.onclick=()=>{playing=!playing;sync()};let io=new IntersectionObserver(([x])=>{vis=x.isIntersecting;sync()});io.observe(can)
window.addEventListener('resize',resize);document.addEventListener('visibilitychange',sync);resize();sync();cancelMotion=()=>{io.disconnect();cancelAnimationFrame(frame);window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',sync)}
}
function routeTo(init=false){
let [r,params]=location.hash.slice(1).split('?'),args=new URLSearchParams(params)
r=Object.hasOwn(pageTitles,r)?r:'home';closeNav();cancelMotion();cancelMotion=()=>{}
if(!init||r!=='home'){main.innerHTML=renderPage(r,variant);scrollTo(0,0);main.focus({preventScroll:true})}
document.title=r==='home'?'盈米 AI · 财富管理 AI 开放平台':pageTitles[r]+' | 盈米 AI'
all('nav a').forEach(x=>{if(x.getAttribute('href')==='#'+r)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current')})
if($('.listing')){$('.listing input').value=args.get('q')||'';syncFilter()}
if($('#mail')&&Object.hasOwn(topics,args.get('topic')))$('#mail select').value=args.get('topic')
if($('canvas'))waves()
}
window.addEventListener('hashchange',()=>routeTo());routeTo(true)
