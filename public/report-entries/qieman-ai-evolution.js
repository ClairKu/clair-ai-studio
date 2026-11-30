(() => {
  const key = 'clair-service-report-workbench-v1';
  const entry = { id:'qieman-ai-evolution',groupId:'product-planning',title:'且慢 AI 产品发展图谱',url:'https://clairku.github.io/clair-ai-studio/reports/qieman-ai-evolution/',preview:'./reports/qieman-ai-evolution/poster.jpg',pinned:false,position:-17,createdAt:'2026-11-30T07:30:00Z',modifiedAt:'2026-11-30T07:30:00Z',source:'产品演进 · 七幕动图与服务关系全景',access:'production',workType:'product-planning',tags:['AI 小顾','产品演进','开放平台','顾问工作台'] };
  try {
    const marker = 'clair-studio-entry-' + entry.id;
    if (localStorage.getItem(marker)) return;
    const saved = JSON.parse(localStorage.getItem(key) || '{"groups":[],"reports":[]}');
    if (!Array.isArray(saved.reports)) return;
    if (!saved.reports.some(item => item.id === entry.id || item.url === entry.url)) {
      saved.reports.push(entry);
      localStorage.setItem(key, JSON.stringify(saved));
    }
    localStorage.setItem(marker, '1');
  } catch { /* The home page also contains a direct link. */ }
})();