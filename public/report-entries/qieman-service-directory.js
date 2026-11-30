(() => {
  const key = 'clair-service-report-workbench-v1';
  const entry = {"id":"qieman-service-directory","groupId":"product-planning","title":"且慢 App 与网站 · 服务地址簿","url":"https://clairku.github.io/clair-ai-studio/reports/qieman-service-directory/","pinned":false,"position":-18,"createdAt":"2026-11-30T09:10:00Z","modifiedAt":"2026-11-30T09:10:00Z","source":"服务功能名称与 URL","access":"production","workType":"product-planning","tags":["且慢 App","产品盘点","服务地址"]};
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