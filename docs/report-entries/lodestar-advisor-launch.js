(() => {
  const key = 'clair-service-report-workbench-v1';
  const entry = { id:'lodestar-advisor-launch',groupId:'product-planning',title:'Lodestar｜盈米基金 × 且慢 AI Native 顾问工作台',url:'https://clairku.github.io/clair-ai-studio/reports/lodestar-advisor-launch/',preview:'./reports/lodestar-advisor-launch/poster.jpg?v=cobrand3',pinned:false,position:-16,createdAt:'2026-11-30T02:00:00Z',modifiedAt:'2026-11-30T02:00:00Z',source:'产品发布 · 顾问晨报、客户全景、规划与回档',access:'production',workType:'product-planning',tags:['顾问工作台','AI Native','产品发布'] };
  try {
    const marker = 'clair-studio-entry-' + entry.id;
    if (localStorage.getItem(marker) === 'cobrand3') return;
    const saved = JSON.parse(localStorage.getItem(key) || '{"groups":[],"reports":[]}');
    if (!Array.isArray(saved.reports)) return;
    const existing = saved.reports.find(item => item.id === entry.id || item.url === entry.url);
    if (existing) {
      if (existing.title === 'Lodestar｜且慢 AI Native 顾问工作台') existing.title = entry.title;
      if (existing.preview?.split('?')[0] === entry.preview.split('?')[0]) existing.preview = entry.preview;
      localStorage.setItem(key, JSON.stringify(saved));
    } else if (!localStorage.getItem(marker)) {
      saved.reports.push(entry);
      localStorage.setItem(key, JSON.stringify(saved));
    }
    localStorage.setItem(marker, 'cobrand3');
  } catch { /* The home page also contains a direct link. */ }
})();