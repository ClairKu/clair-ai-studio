(() => {
  const key = 'clair-service-report-workbench-v1';
  const entry = {"id":"yingmi-ai-lab-brief","groupId":"ai-platform","title":"盈米 AI 实验室 · 两页 PPT","url":"https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-lab/brief/","preview":"./previews/yingmi-ai-lab.jpg","pinned":false,"position":-25,"createdAt":"2026-12-02T10:33:00Z","modifiedAt":"2026-12-02T10:33:00Z","source":"以真实创作界面和三项广场作品展示盈米 AI 实验室，附可编辑 PPT。","access":"production","workType":"product-demo","tags":["盈米 AI 实验室","应用创作","产品演示","MCP"]};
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
