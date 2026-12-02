(() => {
  const key = 'clair-service-report-workbench-v1';
  const entry = {"id":"yingmi-ai-product-map","groupId":"ai-platform","title":"盈米 AI 投顾产品关系图","url":"https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-product-map/","preview":"./previews/yingmi-ai-product-map.svg","pinned":false,"position":-25,"createdAt":"2026-12-02T10:30:00Z","modifiedAt":"2026-12-02T10:30:00Z","source":"一图展示 Marketplace 的能力复用、实验室的应用创作、开放平台的机构接入，以及 YingWork 对且慢 Lodestar 的支撑关系。","access":"production","workType":"product-planning","tags":["产品关系图","Marketplace","AI 实验室","开放平台","YingWork","Lodestar"]};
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
