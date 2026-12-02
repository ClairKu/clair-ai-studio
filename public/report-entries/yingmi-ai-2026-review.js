(() => {
  const key = 'clair-service-report-workbench-v1';
  const entry = {"id":"yingmi-ai-2026-review","groupId":"ai-platform","title":"2026 盈米 AI 建设与成效","url":"https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-2026-review/","preview":"./previews/yingmi-ai-2026-review.png","pinned":false,"position":-25,"createdAt":"2026-12-02T09:13:00Z","modifiedAt":"2026-12-02T09:13:00Z","source":"年度回顾涵盖 AI 小顾、千问、开放平台、AI 实验室及投研、内容、合规产线。","access":"production","workType":"reporting","tags":["盈米 AI","年度建设","AI 小顾","开放平台","AI 实验室"]};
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
