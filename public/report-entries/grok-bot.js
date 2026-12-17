(function(){
  const btn=document.getElementById('bookmark');
  if (!btn) return;
  const entry={"id":"grok-bot","groupId":"ai-workbench","title":"Grok Bot 任务启动台","url":"https://clairku.github.io/clair-ai-studio/reports/grok-bot/","preview":"grok-bot.svg","pinned":false,"position":-45,"createdAt":"2026-12-17T05:34:41Z","modifiedAt":"2026-12-17T05:34:41Z","source":"9 个可编辑的任务，覆盖公开研究、X 反馈、官网走查、数据验证、Pages、技能和例行任务。","access":"production","workType":"product-demo","tags":["Grok Bot","AI 工作台","竞品调研","MCP","Skills","自动化"]};
  btn.onclick=function(){
    const storageKey='clair-service-report-workbench-v1';
    try{
      if(location.origin!=='https://clairku.github.io') {btn.textContent='请在工作台官网收藏';return}
      const value=JSON.parse(localStorage.getItem(storageKey)||'{"groups":[],"reports":[]}');
      if(!Array.isArray(value.groups)||!Array.isArray(value.reports))throw Error('format');
      const prior=value.reports.find(r=>r.id===entry.id||r.url===entry.url);
      if(prior){btn.textContent=prior.archived?'已在归档中':'已在本机工作台';return}
      if(value.reportDispositions && value.reportDispositions[entry.id]){btn.textContent='请在工作台中恢复';return}
      value.reports.push(entry);
      localStorage.setItem(storageKey,JSON.stringify(value));
      btn.textContent='已收藏到本机';
    }catch{btn.textContent='无法收藏，请用浏览器书签'}
  }
})();
