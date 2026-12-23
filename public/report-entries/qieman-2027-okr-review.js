(()=>{
const entry={"id": "qieman-2027-okr-review", "groupId": "product-planning", "title": "2027 且慢产品团队 OKR｜新版规划整合稿", "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-2027-okr-review/", "preview": "./previews/qieman-2027-okr-review.svg", "pinned": true, "position": -55, "createdAt": "2026-12-18T10:10:00+08:00", "modifiedAt": "2026-12-23T15:00:00+08:00", "source": "按新版规划整合四项目标与十四条关键结果；基础业务单独验收，完整量化稿沿用本人原文件权限。", "access": "production", "workType": "product-planning", "tags": ["2027", "产品规划", "年度OKR", "整合版", "HTML"]}, previous={"title": "且慢产品团队 · 2027 年度 OKR 精简评审版", "source": "四个年度目标、十二条关键结果及季度验收框架。原项目拆解另行保留。", "preview": "./previews/qieman-2027-okr-review.svg", "tags": ["2027", "产品规划", "年度OKR", "精简版"]};
const key="clair-service-report-workbench-v1",marker="clair-studio-entry-"+entry.id,revision=marker+"-revision";
try{
 if(localStorage.getItem(revision)==="20261223-v3")return;
 const saved=JSON.parse(localStorage.getItem(key)||'{"groups":[],"reports":[]}');
 if(!Array.isArray(saved.reports))return;
 const current=saved.reports.find(x=>x.id===entry.id||x.url===entry.url);
 if(current){
   for(const field of ["title","source","preview"]){if(current[field]===undefined||current[field]===previous[field])current[field]=entry[field]}
   if(JSON.stringify(current.tags)===JSON.stringify(previous.tags)||current.tags===undefined)current.tags=entry.tags;
   current.modifiedAt=entry.modifiedAt;
 }else if(!localStorage.getItem(marker))saved.reports.push(entry);
 localStorage.setItem(key,JSON.stringify(saved));
 localStorage.setItem(marker,'1');localStorage.setItem(revision,"20261223-v3");
}catch{}})();
