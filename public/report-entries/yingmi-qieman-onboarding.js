(() => {
  const key = 'clair-service-report-workbench-v1';
  const entry = {"id":"yingmi-qieman-onboarding","groupId":"knowledge","title":"盈米且慢 · 新人业务与产品系统指南","url":"https://clairku.github.io/clair-ai-studio/reports/yingmi-qieman-onboarding/","preview":"./previews/yingmi-qieman-onboarding.svg","pinned":false,"position":-35,"createdAt":"2026-12-07T10:12:00+08:00","modifiedAt":"2026-12-07T10:12:00+08:00","source":"盈米三条业务线、且慢服务旅程、产品与系统速查、公开服务目录和新人首周任务。","access":"production","workType":"reporting","tags":["新人指南","且慢","公司业务","产品系统","知识治理"]};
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
