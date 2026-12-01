(() => {
  const key = 'clair-service-report-workbench-v1';
  const entry = {"id":"lodestar-advisor-summit","groupId":"product-planning","title":"Lodestar · 且慢顾问工作台｜投顾大会产品发布","url":"https://clairku.github.io/clair-ai-studio/reports/lodestar-advisor-summit/","preview":"./reports/lodestar-advisor-launch/poster.jpg?v=cobrand3","pinned":false,"position":-20,"createdAt":"2026-12-01T11:15:00Z","modifiedAt":"2026-12-01T11:15:00Z","source":"投顾大会 · 产品发布与两组交互演示","access":"production","workType":"product-planning","tags":["顾问工作台","产品发布","投顾大会"]};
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