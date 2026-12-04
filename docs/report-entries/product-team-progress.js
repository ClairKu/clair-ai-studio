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
