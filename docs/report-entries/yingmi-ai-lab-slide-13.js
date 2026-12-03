(() => {
  const key = 'clair-service-report-workbench-v1';
  const entry = {"id":"yingmi-ai-lab-slide-13","groupId":"ai-platform","title":"盈米 AI 实验室 · 金融应用创作演示","url":"https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-lab/slide-13/","preview":"./previews/yingmi-ai-lab.jpg","pinned":false,"position":-29,"createdAt":"2026-12-03T03:30:00Z","modifiedAt":"2026-12-03T03:30:00Z","source":"通过网页动画演示基金看板的创建、预览和修改，展示平台内置的 MCP、Skills 与金融服务组件。","access":"production","workType":"product-demo","tags":["盈米 AI 实验室","应用创作","投顾大会","MCP","Skills"]};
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
