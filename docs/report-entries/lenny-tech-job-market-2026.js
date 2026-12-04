(() => {
  const key = 'clair-service-report-workbench-v1';
  const entry = {"id":"lenny-tech-job-market-2026","groupId":"knowledge","title":"Lenny 就业市场核查 · PM、工程、设计与用研","url":"https://clairku.github.io/clair-ai-studio/reports/lenny-tech-job-market-2026/","preview":"./previews/lenny-tech-job-market-2026.svg","pinned":false,"position":-35,"createdAt":"2026-12-04T09:00:00Z","modifiedAt":"2026-12-04T09:00:00Z","source":"9000 多家科技公司的岗位数与美国实际入职、独立调查和中国 AI 产品经理数据对照。","access":"production","workType":"data-analysis","tags":["人才研究","数据分析","产品经理","用户研究"]};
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