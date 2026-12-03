(() => {
  const key = 'clair-service-report-workbench-v1';
  const entry = {"id":"yingmi-ai-metrics","groupId":"ai-platform","title":"且慢 AI 小顾与盈米 AI 开放平台｜运营数据","url":"https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-metrics/","preview":"./previews/yingmi-ai-metrics.svg","pinned":false,"position":-32,"createdAt":"2026-12-03T03:41:00Z","modifiedAt":"2026-12-03T03:41:00Z","source":"且慢 AI 小顾与盈米 AI 开放平台 11 项运营数据，按统计口径与日期核对。","access":"production","workType":"reporting","tags":["运营数据","AI 小顾","开放平台"]};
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
