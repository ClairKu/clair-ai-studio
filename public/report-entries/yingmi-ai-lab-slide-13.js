(() => {
  const key = 'clair-service-report-workbench-v1';
  const entry = {"id":"yingmi-ai-lab-slide-13","groupId":"ai-platform","title":"盈米 AI 实验室 · 账户诊断工具创作演示","url":"https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-lab/slide-13/","preview":"./reports/yingmi-ai-lab/slide-13/account-diagnosis-overview.webp","pinned":false,"position":-29,"createdAt":"2026-12-03T03:30:00Z","modifiedAt":"2026-12-03T04:00:00Z","source":"用真实创建页、内置金融组件和账户诊断 Pro 的产品界面，展示交易雷达、资产分布、持仓相关性、历史回测与行动清单。","access":"production","workType":"product-demo","tags":["盈米 AI 实验室","应用创作","投顾大会","MCP","Skills"]};
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{"groups":[],"reports":[]}');
    if (!Array.isArray(saved.reports)) return;
    const marker = 'clair-studio-entry-' + entry.id + '-account-real-20261203';
    if (localStorage.getItem(marker)) return;
    const item = saved.reports.find(row => row.id === entry.id || row.url === entry.url);
    if (item) {
      item.title = entry.title;
      item.source = entry.source;
      item.preview = entry.preview;
      item.modifiedAt = entry.modifiedAt;
    } else if (!localStorage.getItem('clair-studio-entry-' + entry.id)) {
      saved.reports.push(entry);
    }
    localStorage.setItem(key, JSON.stringify(saved));
    localStorage.setItem(marker, '1');
  } catch {}
})();
