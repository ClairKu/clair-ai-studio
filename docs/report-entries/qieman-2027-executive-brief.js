(() => {
  const key = 'clair-service-report-workbench-v1';
  const entry = {id:'qieman-2027-executive-brief', groupId:'product-planning', title:'2027 年且慢产品规划｜经营汇报', url:'https://clairku.github.io/clair-ai-studio/reports/qieman-2027-executive-brief/', preview:'qieman-2027-product-briefing-2026-11-27.svg', pinned:false, position:-15, createdAt:'2026-11-30T01:00:00Z', modifiedAt:'2026-11-30T01:00:00Z', source:'客户服务、顾问工作台与开放生态的经营目标和年度路线图', access:'production', workType:'product-planning', tags:['且慢','年度规划','经营汇报']};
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