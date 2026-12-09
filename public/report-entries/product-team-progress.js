(() => {
  const key = 'clair-service-report-workbench-v1';
  const entry = {"id":"product-team-progress","groupId":"ai-workbench","title":"产品团队 · 项目进展看板","url":"https://clairku.github.io/clair-ai-studio/reports/product-team-progress/","preview":"./previews/product-team-progress.svg","pinned":true,"position":-34,"createdAt":"2026-12-04T03:24:00Z","modifiedAt":"2026-12-04T03:24:00Z","source":"项目进展、近期节点、待决事项及企微核对日期，每日三次更新。","access":"production","workType":"reporting","tags":["产品管理","项目进展","团队协作"]};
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

// Companion annual review in the product team catalog.
(() => {
  const key = 'clair-service-report-workbench-v1';
  const entry = {"id":"product-team-annual-review-2026","groupId":"product-planning","title":"且慢产品团队 · 2026 年度复盘","url":"https://clairku.github.io/clair-ai-studio/reports/product-team-annual-review-2026/","preview":"./previews/product-team-annual-review-2026.svg","pinned":false,"position":-43,"createdAt":"2026-12-09T10:35:00Z","modifiedAt":"2026-12-09T10:35:00Z","source":"复盘交易、顾问作业、AI 开放和设计协作，同时提供授权访问的内部完整版。","access":"production","workType":"reporting","tags":["产品管理","年度复盘","组织能力"]};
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
