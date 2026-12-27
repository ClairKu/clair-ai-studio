/* The checked annual dataset is independent of the older branch-level feed. */
const STORAGE_KEY = "pain-off-wishlist-v1";
const PASSCODE_KEY = "pain-off-passcode";
const RELAY_CONFIG_URL = "./data/relay-config.json";
const SNAPSHOT_URL = "./data/latest.json";
const JOB_POLL_MS = 3000;
const JOB_TIMEOUT_MS = 10 * 60 * 1000;
const DAY_MS = 86400000;

const CATEGORY_META = {
  urgent_bug: { title: "紧急 BUG", kicker: "用户牵引 × 必须尽快", symbol: "!" },
  important: { title: "重要建设", kicker: "团队牵引 × 必须尽快", symbol: "◆" },
  user_request: { title: "用户想要", kicker: "用户牵引 × 日常改善", symbol: "♥" },
  surprise: { title: "惊喜探索", kicker: "团队牵引 × 日常改善", symbol: "✦" },
};
const $ = (selector) => document.querySelector(selector);

const escapeHtml = (value = "") => String(value)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#39;");

const formatDate = (value, withYear = false) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("zh-CN", withYear
    ? { timeZone: "Asia/Shanghai",year: "numeric", month: "2-digit", day: "2-digit" }
    : {timeZone:"Asia/Shanghai", month: "2-digit", day: "2-digit" }).format(date);
};

function formatAge(value) {
  if (!value) return "时间未知";
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (!Number.isFinite(minutes) || minutes < 0) return formatDate(value, true);
  if (minutes < 1) return "刚刚";
  if (minutes < 60) return `${minutes} 分钟前`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)} 小时前`;
  return `${Math.round(minutes / (60 * 24))} 天前`;
}


const offline=false;
const stateLabels={main:"有主干记录",test:"仅合入测试",open:"尚未合并",site:"已完成建站",skills:"参与编写"};
const total=a=>a.reduce((x,y)=>x+y,0);
const isOther=d=>d.stage==="skills"||d.stage==="site";
const countStage=(d,s)=>d.demands.filter(row=>row.stage===s).length;
function normalize(raw){
 if(!raw||raw.schema_version!=="product-demand-pulse/team-v3"||!Number.isFinite(Date.parse(raw.meta?.generated_at))||!Number.isInteger(raw.team_size)||!Array.isArray(raw.demands)||!raw.demands.length||!raw.summary||!raw.cycle||!Array.isArray(raw.types)||!Array.isArray(raw.milestones))return null;
 if(new Set(raw.demands.map(r=>r.id)).size!==raw.demands.length||raw.demands.some(d=>!/^work-\d+$/.test(d.id)||!Object.hasOwn(stateLabels,d.stage)||!raw.types[d.type]))return null;
 const n=raw.summary;
 if(![n.submitted,n.merged,n.master,n.test,n.staging,n.closed,n.opened,n.authors,n.participants,n.supplemental].every(x=>Number.isInteger(x)&&x>=0))return null;
 if(!n.submitted||!n.merged||n.submitted!==n.merged+n.closed+n.opened||n.merged!==n.master+n.test+n.staging||n.groups!==raw.demands.length||n.with_main!==countStage(raw,"main")||n.non_repo!==raw.demands.filter(isOther).length||n.authors>n.participants||n.participants>raw.team_size||raw.milestones.length!==n.with_main||!Array.isArray(n.by_type)||n.by_type.length!==raw.types.length||total(n.by_type)!==n.submitted)return null;
 return raw;
}
async function fetchJson(url, init) {
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(6500), ...init });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

let relayBase = null;

async function loadRelayConfig() {
  try {
    const config = await fetchJson(`${RELAY_CONFIG_URL}?v=${Date.now()}`);
    relayBase = config.worker_base ? String(config.worker_base).replace(/\/$/, "") : null;
  } catch (error) {
    relayBase = null;
  }
}


let feedWarning="";
async function loadSnapshot(){
 if(offline)return {data,origin:"private"};
 const sources=[["pages",SNAPSHOT_URL]];
 if(relayBase)sources.push(["relay",relayBase+"/snapshot"]);
 const reads=await Promise.allSettled(sources.map(async ([origin,url])=>({origin,raw:await fetchJson(url+"?v="+Date.now())})));
 const candidates=reads.flatMap(r=>r.status==="fulfilled"?[{origin:r.value.origin,raw:r.value.raw,data:normalize(r.value.raw)}]:[]);
 const versions=candidates.filter(v=>v.data&&!v.data.private);
 const stamp=v=>Date.parse(v.meta.generated_at);
 let top={data,origin:dataOrigin};
 for(const v of versions)if((stamp(v.data)>stamp(top.data)&&stamp(v.data)<Date.now()+300000)||(stamp(v.data)===stamp(top.data)&&top.origin==="builtin"))top=v;
 feedWarning=!versions.length?"未取得可用的年度更新，继续显示已核验的本地副本。":candidates.some(v=>!v.data&&Date.parse(v.raw?.meta?.generated_at)>stamp(top.data))?"检测到不同口径的新记录，尚未并入年度数据。":"";
 return top;
}
let data=normalize(window.DEMAND_PULSE_DATA);
if(!data)throw Error("年度数据校验未通过");
let dataOrigin=offline?"private":"builtin";
let wishlist = loadWishlist();
let refreshing = false;

function loadWishlist() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch (error) {
    return [];
  }
}

function saveWishlist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(wishlist));
  renderWishlist();
  renderQuadrants();
}

// Only the local wish list needs assignee slots. Preserve old local IDs.
const localSlots=["P01","P02","P04","P05","P06","P07","P08"].map((id,i)=>({id,display_name:"成员 "+(i+1),avatar:"✦"}));
function personById(id) {
  return localSlots.find((person) => person.id === id);
}


function isStale(){return Date.now()-Date.parse(data.meta.generated_at)>data.meta.stale_after_minutes*60000;}
const stampText=v=>new Intl.DateTimeFormat("zh-CN",{timeZone:"Asia/Shanghai",hourCycle:"h23",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"}).format(new Date(v));
const shortDate=v=>stampText(v).slice(5,10).replace("/","月")+"日";
const fill=(id,txt)=>$(id).textContent=txt;
function renderMeta(){
 const at=data.meta.generated_at, stamp=stampText(at);
 fill("#freshness-label",shortDate(at)+" "+stamp.slice(-5)+" 核验");
 $("#freshness-chip").dataset.state=isStale()?"stale":"fresh";
 $("#freshness-chip").title=stamp+"（北京时间） · "+formatAge(at);
 fill("#cutoff-label","核验于 "+stamp+" · 北京时间");
 fill("#hero-source","GitLab 核验于 "+stamp+"（北京时间） · "+(offline?"内部明细":"团队汇总")+" · 业务成果含人工补充");
 const current=$("#demand-pm").value;
 $("#demand-pm").innerHTML=localSlots.map(p=>'<option value="'+escapeHtml(p.id)+'">'+escapeHtml(p.display_name)+'</option>').join("");
 if(personById(current))$("#demand-pm").value=current;
 if(offline){document.querySelectorAll("[data-refresh-update]").forEach(b=>b.hidden=true);}
}
function renderStats(){
 const n=data.summary, period=data.meta.window_start.replaceAll("-",".")+" — "+stampText(data.meta.generated_at).slice(5,10).replace("/",".");
 const stats=[["业务实践",n.groups,"paper",data.types.length+" 类需求 · 3 种交付方式"],["有主干记录的实践",n.with_main,"acid","按业务目标归组，含研发另发请求"],["参与 AI 交付的成员",n.participants+"/"+data.team_size,"cyan",n.authors+" 人发起 MR，另 "+(n.participants-n.authors)+" 人参与工具与建站"]];
 $("#score-grid").innerHTML=stats.map(([title,v,tone,desc])=>'<article class="score-card '+tone+'"><span>'+title+'</span><strong>'+v+'</strong><small>'+desc+'</small></article>').join("");
 fill("#hero-lead",n.participants+" 位产品与设计成员，"+n.groups+" 组 AI 交付实践。"+n.authors+" 人在 "+n.repos+" 个仓库发起 "+n.submitted+" 条合并请求，"+n.merged+" 条已合并，其中 "+n.master+" 条进入主干。");
 fill("#impact-stamp",n.participants+" / "+data.team_size+" 人参与");
 fill("#review-period","产品与设计团队　/　年度 AI 交付复盘　/　"+period);
 $("#mq-title").innerHTML="<b>"+n.participants+" 人"+(n.participants===data.team_size?"全部":"")+"</b>参与 AI 交付，形成 <b>3 种</b>实践模式";
 fill("#review-deck","按业务目标归纳为 "+n.groups+" 组实践。"+(n.groups-n.non_repo)+" 组有代码合并请求记录，"+n.non_repo+" 组为顾问工具和产品介绍网站。");
 $("#review-types").innerHTML="<strong>"+data.types.length+" 类需求</strong>"+data.types.map(t=>"<span>"+escapeHtml(t)+"</span>").join("");
 fill("#mr-totals",n.authors+" 位成员在 "+n.repos+" 个仓库发起 "+n.submitted+" 条合并请求");
 fill("#mr-explain","其中 "+n.merged+" 条已合并，合并占比 "+Number((n.merged/n.submitted*100).toFixed(1))+"%。"+n.master+" 条合入主干，合并人均与发起人不同。");
 const chart=(title,items,extra)=>'<div class="mq-series '+extra+'"><h3>'+title+'</h3><div aria-hidden="true">'+items.map(([l,v])=>'<i style="flex:'+v+'"></i>').join('')+'</div><p>'+items.map(([l,v])=>'<span>'+l+' <b>'+v+'</b></span>').join("")+'</p></div>';
 $("#mr-charts").innerHTML=chart("全部 "+n.submitted+" 条请求",[["已合并",n.merged],["开放中",n.opened],["已关闭",n.closed]],"")+chart("已合并的 "+n.merged+" 条请求",[["主干",n.master],["测试",n.test],["预发布",n.staging]],"mq-targets");
 fill("#mr-note","统计可见仓库中由团队成员发起的全部请求，包含已关闭的请求。不同分支可对应同一组实践。正式上线须单独核实。");
 fill("#delivery-period","全栈交付里程碑　/　"+period);
 $("#delivery-review-title").innerHTML="<em>"+n.with_main+" 组</em>实践有主干合并记录";
 fill("#milestone-intro","其中 "+(n.with_main-n.supplemental)+" 组有产品或设计成员直接发起的主干请求，"+n.supplemental+" 组由研发另发主干请求。单组有主干记录，不代表组内所有改动均已部署。");
 $("#milestones").innerHTML=data.milestones.map(([date,title],i)=>'<li><b>'+(i+1)+'</b><time>'+escapeHtml(date)+'</time><strong>'+escapeHtml(title)+'</strong></li>').join("");
 fill("#dr-text","截至 "+shortDate(data.meta.generated_at)+"，我带领产品与设计团队将 AI 用于系统开发、顾问 Skills 编写与自主建站。"+n.participants+" 名成员参与 "+data.types.length+" 类需求，形成 "+n.groups+" 组实践。"+n.authors+" 名成员在 "+n.repos+" 个仓库发起 "+n.submitted+" 条 MR，"+n.merged+" 条已合并，其中 "+n.master+" 条进入主干。群组策略人数改造由同一名产品经理提交前后端改动，从首次提交到两端合入主干仅用 3 小时 39 分。");
}

function renderTeam(){
 const n=data.summary;
 fill("#team-title",n.participants+" 位成员，3 种交付方式");
 $("#members").innerHTML='<span>参与覆盖 '+Math.round(n.participants/data.team_size*100)+'%</span><span>发起 MR '+n.authors+' 人</span><span>其他方式交付 '+(n.participants-n.authors)+' 人</span>';
 const buckets=[[n.authors+" 人","业务系统开发","提交页面、交互、接口和看板代码，研发把关主干合并。"],[countStage(data,"skills")+" 组","顾问 Skills","把顾问业务方法写成可执行工具。"],[countStage(data,"site")+" 组","独立建站","用 AI 实验室完成产品介绍网站。"]];
 const target=$("#achiever-grid");
 target.innerHTML=buckets.map(([num,title,desc])=>'<article class="achiever-card"><span class="team-number">'+num+'</span><h3>'+title+'</h3><p>'+desc+'</p></article>').join("");
}
function renderQuadrants(){
 $("#quadrant-grid").innerHTML=data.types.map((t,i)=>{
 const items=data.demands.filter(d=>d.type===i), count=data.summary.by_type[i];
 return '<section class="quadrant"><header><span class="quadrant-symbol">0'+(i+1)+'</span><div><h3>'+escapeHtml(t)+'</h3><small>'+items.length+' 组 · '+(count?count+' 条 MR':'工具成果')+'</small></div><b>'+items.length+'</b></header>'+items.map(d=>'<a class="map-ticket" data-jump="'+d.id+'" href="#'+d.id+'"><i class="'+(isOther(d)?"other":d.stage)+'"></i><span>'+escapeHtml(d.brief)+'</span><small>'+stateLabels[d.stage]+' ↘</small></a>').join('')+'</section>'
 }).join('');
 fill("#map-summary",data.types.length+" 类需求 · "+data.demands.length+" 组实践");
 fill("#map-note","每组按主要业务目标归类一次，点选可查看进展。个人清单另有 "+wishlist.length+" 个本地想法，未计入统计。");
}
let traceFilter="all",traceType="all";
function renderTrace(){
 const kinds=$("#trace-kind");
 kinds.innerHTML='<option value="all">全部类型</option>'+data.types.map((t,i)=>'<option value="'+i+'">'+escapeHtml(t)+'</option>').join('');
 kinds.value=traceType;
 document.querySelectorAll("[data-trace-filter]").forEach(btn=>{const on=traceFilter===btn.dataset.traceFilter;btn.classList.toggle("is-on",on);btn.setAttribute("aria-pressed",String(on))});
 const rows=data.demands.filter(d=>(traceFilter==="all"||d.stage===traceFilter||traceFilter==="other"&&isOther(d))&&(traceType==="all"||String(d.type)===traceType));
 $("#trace-list").innerHTML=rows.map(d=>{
 const statusNote={main:"已查到相关主干合并，不代表全部改动均已部署。",test:"仅核实测试分支合并，尚未核实主干。",open:"已有开放的合并请求，未计为已合并。",site:"团队确认完成建站，未核实对外发布日期。",skills:"已参与业务工具编写，按实际成果统计。"};
 return '<article class="trace-row" id="'+d.id+'" data-status="'+d.stage+'"><div class="trace-main"><div class="tag-row"><span class="tag stage-'+d.stage+'">'+stateLabels[d.stage]+'</span><span class="tag">'+escapeHtml(data.types[d.type])+'</span></div><h3>'+escapeHtml(d.brief)+'</h3></div><div class="trace-links"><p>'+escapeHtml(d.outcome)+'</p><small>'+statusNote[d.stage]+'</small></div></article>';
 }).join('')||'<div class="empty-state">当前条件下没有匹配的实践。<button type="button" class="text-button" data-reset-trace>清除筛选</button></div>';
 fill("#trace-note","显示 "+rows.length+" / "+data.demands.length+" 组。主干记录包含研发补充发起的请求。生产发布单尚未逐项核验，个人明细和内部链接仅见内部版。");
}
function resetTrace(){traceFilter="all";traceType="all";renderTrace()}
document.addEventListener("click",e=>{
 const jump=e.target.closest("[data-jump]");
 if(jump){e.preventDefault();resetTrace();document.getElementById(jump.dataset.jump).scrollIntoView({block:"start"});history.replaceState(null,"","#"+jump.dataset.jump);}
 if(e.target.closest("[data-reset-trace]"))resetTrace();
});
$("#trace-kind").onchange=e=>{traceType=e.target.value;renderTrace()};
function renderWall(){
 $("#impact-wall").innerHTML=data.demands.filter(d=>d.stage!=="open").map(d=>'<article class="impact-card '+(d.stage==="test"?"moving":"done")+'"><div class="tag-row"><span class="tag">'+escapeHtml(data.types[d.type])+'</span></div><h3>'+escapeHtml(d.brief)+'</h3><p>'+escapeHtml(d.outcome)+'</p><footer><a data-jump="'+d.id+'" href="#'+d.id+'">核对进度 ↑</a><b>'+stateLabels[d.stage]+'</b></footer></article>').join("");
}
function renderValue(){
 const cycle=data.cycle, fmt=v=>v<60?v+" 分钟":Math.floor(v/60)+" 小时 "+v%60+" 分";
 const cards=[["↗","主干 MR 耗时中位数",fmt(cycle.median),"仅统计成员发起且合入主干的 "+cycle.sample+" 条请求"],["↯","平均耗时",fmt(cycle.avg),"从创建到合入主干，含非工作时间"],["⚡","最快一次",fmt(cycle.fastest),"按分钟估算，不含前期开发与后续部署"]];
 $("#value-grid").innerHTML=cards.map(([symbol,label,value,note])=>'<article class="value-card"><span>'+symbol+'</span><div><small>'+label+'</small><strong>'+value+'</strong><em>'+note+'</em></div></article>').join("");
}
function renderCriteria(){
 const n=data.summary;
 fill("#criteria-source",data.meta.source_of_truth);
 const labels=[["核验时间",stampText(data.meta.generated_at)+"（北京时间），按年初至核验时点、当前账号可见范围统计。"],["团队覆盖",n.participants+" 人有可核实的实践，含顾问 Skills 与建站。成员参与和主干合并分别统计。"],["合并请求","按仓库与编号去重。成员发起即统计，含开放和关闭记录。同一需求可有多条 MR。"],["业务实践","按业务目标合并不同分支、关联修复与前后端请求。文章表格横滑并入阅读体验。"],["主干证据","同一组只计一次，含研发另发的主干请求。后者不计入产品发起量。主干合并不代表已经部署。"],["交付进度",countStage(data,'main')+" 组有主干记录，"+countStage(data,'test')+" 组仅测试，"+countStage(data,'open')+" 组未合并，"+n.non_repo+" 组以工具或网站为成果。"]];
 $("#criteria-grid").innerHTML=labels.map(([l,t])=>'<div class="criteria-item"><dt>'+l+'</dt><dd>'+escapeHtml(t)+'</dd></div>').join("");
}
function renderWishlist() {
  const target = $("#pending-list");
  if (!wishlist.length) {
    target.innerHTML = `
      <div class="pending-empty">
        <span>✦</span>
        <div><b>清单还是空的</b></div>
        <button class="text-button" type="button" data-open-composer>记下第一个想法 →</button>
      </div>`;
    return;
  }
  target.innerHTML = wishlist.map((item, index) => {
    const person = personById(item.person_id);
    const category = CATEGORY_META[item.category] || CATEGORY_META.user_request;
    return `
      <article class="pending-card" data-pending-id="${escapeHtml(item.id)}">
        <div class="pending-index">${String(index + 1).padStart(2, "0")}</div>
        <div class="pending-main">
          <div class="tag-row"><span class="tag category-${escapeHtml(item.category)}">${category.symbol} ${escapeHtml(category.title)}</span><span class="tag priority">${escapeHtml(item.priority)}</span></div>
          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.detail || "还可以补充场景、影响范围或参考信息。")}</p>
          <div class="pending-edit" hidden>
            <textarea maxlength="240" aria-label="补充需求信息">${escapeHtml(item.detail || "")}</textarea>
            <button class="text-button" type="button" data-save-detail>保存补充</button>
          </div>
        </div>
        <div class="pending-owner">
          <label>成员<select data-reassign aria-label="重新选择 PM">${localSlots.map((option) => `<option value="${escapeHtml(option.id)}"${option.id === item.person_id ? " selected" : ""}>${escapeHtml(option.display_name)}</option>`).join("")}</select></label>
          <span>${escapeHtml(person?.avatar || "✦")} ${formatDate(item.submitted_at)}</span>
        </div>
        <div class="pending-actions">
          <button type="button" data-edit-detail>补充信息</button>
          <button type="button" data-remove-pending>移除</button>
        </div>
      </article>`;
  }).join("");
}

function renderAll() {
  renderMeta();
  renderStats();
  renderCriteria();
  renderTeam();
  renderValue();
  renderWishlist();
  renderQuadrants();
  renderTrace();
  renderWall();
}

/* ---------------------------------------------------------------- 更新数据 */

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 3600);
}

function setRefreshButtons(busy) {
  refreshing = busy;
  document.querySelectorAll("[data-refresh-update]").forEach((button) => {
    button.disabled = busy;
    button.classList.toggle("is-refreshing", busy);
    if (!button.dataset.idleLabel) button.dataset.idleLabel = button.textContent.trim();
    button.textContent = busy ? "正在更新" : button.dataset.idleLabel;
  });
}


function showRefreshResult(state,title,message,delta=null,{offerRecompute=false}={}){
 const panel=$("#refresh-result");panel.hidden=false;panel.dataset.state=state;
 fill("#refresh-result-badge",({running:"检查中",updated:"已更新",no_change:"已核对",blocked:"提醒"})[state]);
 fill("#refresh-result-title",title);fill("#refresh-result-message",message);
 $("#refresh-extra").hidden=!(offerRecompute&&relayBase&&!offline);
}
function applySnapshot(next,origin){
 if(!next||Date.parse(next.meta.generated_at)<Date.parse(data.meta.generated_at))return;
 data=next;dataOrigin=origin;renderAll();
}
/* ---- 口令对话框 ---- */

let passcodeResolver = null;

function askPasscode(errorMessage = "") {
  const backdrop = $("#passcode-backdrop");
  const error = $("#passcode-error");
  error.hidden = !errorMessage;
  error.textContent = errorMessage;
  backdrop.hidden = false;
  window.setTimeout(() => $("#passcode-input").focus(), 50);
  return new Promise((resolve) => {
    passcodeResolver = resolve;
  });
}

function closePasscode(value) {
  $("#passcode-backdrop").hidden = true;
  $("#passcode-input").value = "";
  const resolve = passcodeResolver;
  passcodeResolver = null;
  if (resolve) resolve(value);
}

$("#passcode-form").addEventListener("submit", (event) => {
  event.preventDefault();
  closePasscode($("#passcode-input").value.trim());
});
$("#passcode-cancel").addEventListener("click", () => closePasscode(null));
$("#passcode-backdrop").addEventListener("click", (event) => {
  if (event.target === $("#passcode-backdrop")) closePasscode(null);
});

/* ---- 让内网重算一次 ---- */

async function requestRecompute(reason) {
  let passcode = sessionStorage.getItem(PASSCODE_KEY) || "";
  let hint = "";

  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (!passcode) {
      passcode = await askPasscode(hint);
      if (!passcode) return { cancelled: true };
    }
    const response = await fetch(`${relayBase}/jobs`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Pulse-Passcode": passcode },
      body: JSON.stringify({ reason }),
    });
    if (response.ok) {
      sessionStorage.setItem(PASSCODE_KEY, passcode);
      return { job: (await response.json()).job };
    }
    if (response.status === 403) {
      sessionStorage.removeItem(PASSCODE_KEY);
      passcode = "";
      hint = "口令不对，再试一次。";
      continue;
    }
    if (response.status === 429) return { error: "触发太频繁了，等一分钟再点。" };
    return { error: `中继返回 HTTP ${response.status}` };
  }
  return { error: "口令连续输错，已停止。" };
}

async function waitForJob(jobId) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < JOB_TIMEOUT_MS) {
    await new Promise((resolve) => window.setTimeout(resolve, JOB_POLL_MS));
    const { job } = await fetchJson(`${relayBase}/jobs/${encodeURIComponent(jobId)}?v=${Date.now()}`);
    if (job.status === "pending" || job.status === "running") continue;
    return job;
  }
  throw new Error("等待超过 10 分钟——内网取数 agent 可能没在运行。");
}

async function recompute(reason) {
  const requested = await requestRecompute(reason);
  if (requested.cancelled) {
    showRefreshResult("no_change", "已取消重算", "当前显示的仍是最近一次已发布的快照。", null, { offerRecompute: true });
    return;
  }
  if (requested.error) {
    showRefreshResult("blocked", "没能发起重算", requested.error, null, { offerRecompute: true });
    return;
  }

  showRefreshResult("running", "内网正在重算", "已排入队列，取数完成后本页会自动刷新。通常 10–60 秒。");
  const job = await waitForJob(requested.job.id);

  if (job.status === "failed") {
    showRefreshResult("blocked", "内网重算失败", job.summary || "取数没有完成。", null, { offerRecompute: true });
    return;
  }


  const res=await loadSnapshot();applySnapshot(res.data,res.origin);
  showRefreshResult(feedWarning?"blocked":"no_change","内网任务已结束",feedWarning||"当前年度数据核验于 "+stampText(data.meta.generated_at)+"。只采用口径一致且核验时间更晚的数据。",null,{offerRecompute:true});
}
async function updateData({force=false}={}){
 if(refreshing||offline)return;
 setRefreshButtons(true);
 showRefreshResult("running","正在获取已发布的年度数据","核对统计范围和核验时间。");
 try{
   if(force){await recompute("手动核对最新记录");return}
   const previous=data.meta.generated_at;
   const next=await loadSnapshot();applySnapshot(next.data,next.origin);
   const changed=previous!==data.meta.generated_at;
   const headline=changed?"已加载新的年度数据":feedWarning?"保留当前核验结果":"已是最新发布版本";
   showRefreshResult(feedWarning?"blocked":changed?"updated":"no_change",headline,feedWarning||"核验于 "+stampText(data.meta.generated_at)+"（北京时间）。此按钮读取已发布的数据。",null,{offerRecompute:true});
   showToast(headline);
 }catch(error){showRefreshResult("blocked","更新未完成","保留当前数据。"+error.message,null,{offerRecompute:true})}
 finally{setRefreshButtons(false)}
}
/* ---------------------------------------------------------------- 本地清单 */

function openComposer(personId = "") {
  const form = $("#demand-composer");
  form.hidden = false;
  if (personId) $("#demand-pm").value = personId;
  form.scrollIntoView({ behavior: "smooth", block: "center" });
  window.setTimeout(() => $("#demand-title").focus(), 350);
}

function closeComposer() {
  $("#demand-composer").hidden = true;
}

function createWish(form) {
  const fields = new FormData(form);
  const title = String(fields.get("title") || "").trim();
  const personId = String(fields.get("person_id") || "");
  if (!title || !personById(personId)) return;
  wishlist.unshift({
    id: `LOCAL-${Date.now()}`,
    title,
    detail: String(fields.get("detail") || "").trim(),
    person_id: personId,
    category: String(fields.get("category") || "user_request"),
    priority: String(fields.get("priority") || "P1"),
    submitted_at: new Date().toISOString(),
  });
  form.reset();
  closeComposer();
  saveWishlist();
  showToast("已记入本地清单，不计入团队数据。");
}

function celebrate() {
  const target = $("#confetti");
  const colors = ["#dfff4f", "#ff6b58", "#7b61ff", "#50d6d1", "#fffdf7"];
  target.replaceChildren(...Array.from({ length: 42 }, (_, index) => {
    const piece = document.createElement("i");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[index % colors.length];
    piece.style.setProperty("--drift", `${(Math.random() - .5) * 220}px`);
    piece.style.animationDelay = `${Math.random() * .35}s`;
    return piece;
  }));
  window.setTimeout(() => target.replaceChildren(), 2300);
}

/* ---------------------------------------------------------------- 事件 */

document.addEventListener("click", (event) => {
  if (event.target.closest("[data-refresh-update]")) return void updateData();
  if (event.target.closest("#force-recompute")) return void updateData({ force: true });
  if (event.target.closest("[data-open-composer]")) return openComposer();
  if (event.target.closest("[data-close-composer]")) return closeComposer();
  const starter = event.target.closest("[data-start-pm]");
  if (starter) return openComposer(starter.dataset.startPm);
  if (event.target.closest("#celebrate-button")) return celebrate();

  const filter = event.target.closest("[data-trace-filter]");
  if (filter) {
    traceFilter = filter.dataset.traceFilter;
    document.querySelectorAll("[data-trace-filter]").forEach((chip) => chip.classList.toggle("is-on", chip === filter));
    return renderTrace();
  }

  const card = event.target.closest("[data-pending-id]");
  if (!card) return;
  const id = card.dataset.pendingId;
  if (event.target.closest("[data-remove-pending]")) {
    wishlist = wishlist.filter((item) => item.id !== id);
    saveWishlist();
    showToast("已从清单移除。");
  }
  if (event.target.closest("[data-edit-detail]")) {
    const editor = card.querySelector(".pending-edit");
    editor.hidden = !editor.hidden;
    if (!editor.hidden) editor.querySelector("textarea").focus();
  }
  if (event.target.closest("[data-save-detail]")) {
    const item = wishlist.find((entry) => entry.id === id);
    if (item) item.detail = card.querySelector(".pending-edit textarea").value.trim();
    saveWishlist();
    showToast("补充信息已保存。");
  }
});

document.addEventListener("change", (event) => {
  const select = event.target.closest("[data-reassign]");
  if (!select) return;
  const card = select.closest("[data-pending-id]");
  const item = wishlist.find((entry) => entry.id === card.dataset.pendingId);
  if (item && personById(select.value)) {
    item.person_id = select.value;
    saveWishlist();
    showToast(`已交给 ${personById(select.value).display_name}。`);
  }
});

$("#demand-composer").addEventListener("submit", (event) => {
  event.preventDefault();
  createWish(event.currentTarget);
});


renderAll();
if(!offline){
 (async()=>{await loadRelayConfig();if(refreshing)return;const initial=await loadSnapshot();if(!refreshing&&initial.data!==data)applySnapshot(initial.data,initial.origin)})().catch(()=>{});
}
