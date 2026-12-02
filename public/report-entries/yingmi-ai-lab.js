(() => {
  const key = 'clair-service-report-workbench-v1';
  const entry = {"id":"yingmi-ai-lab","groupId":"ai-platform","title":"盈米 AI 实验室 · 金融应用创作平台","url":"https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-lab/","preview":"./previews/yingmi-ai-lab.jpg","pinned":false,"position":-24,"createdAt":"2026-12-02T03:29:00Z","modifiedAt":"2026-12-02T03:29:00Z","source":"七张真实界面串起基金看板从创建、需求确认到广场复用的过程，结合六个广场作品、MCP 工具与可视化组件介绍产品。","access":"production","workType":"product-demo","tags":["盈米 AI 实验室","应用创作","产品演示","MCP"]};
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
