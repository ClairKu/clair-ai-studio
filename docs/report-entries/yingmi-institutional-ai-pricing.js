(() => {
  const key = 'clair-service-report-workbench-v1';
  const entry = {"id":"yingmi-institutional-ai-pricing","groupId":"ai-platform","title":"盈米基金 AI 服务报价表（金融机构版）","url":"https://clairku.github.io/clair-ai-studio/reports/yingmi-institutional-ai-pricing/","preview":"./previews/yingmi-institutional-ai-pricing.svg","pinned":false,"position":-33,"createdAt":"2026-12-04T01:58:00Z","modifiedAt":"2026-12-04T01:58:00Z","source":"MCP 与 Skills 机构年包、积分补给包、服务清单及采购预算测算。","access":"production","workType":"reporting","tags":["机构报价","MCP","Skills","盈米开放平台"]};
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
