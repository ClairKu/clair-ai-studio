(() => {
  const key = 'clair-service-report-workbench-v1';
  const entry = {"id":"qieman-account-advisory-2","groupId":"product-planning","title":"且慢投顾 2.0 · 账户投顾服务方案","url":"https://clairku.github.io/clair-ai-studio/reports/qieman-account-advisory-2/","preview":"./reports/qieman-account-advisory-2/cover.jpg","pinned":false,"position":-30,"createdAt":"2026-12-03T08:05:00Z","modifiedAt":"2026-12-03T08:05:00Z","source":"教育金账户的目标完成度、方案偏离度与优化建议。可模拟追加资金，并下载可编辑 PPT。","access":"production","workType":"product-planning","tags":["且慢","账户投顾","目标投顾"]};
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