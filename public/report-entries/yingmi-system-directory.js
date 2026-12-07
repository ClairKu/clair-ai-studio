(() => {
  const key = 'clair-service-report-workbench-v1';
  const entry = {"id":"yingmi-system-directory","groupId":"knowledge","title":"盈米系统目录 · 负责团队与地址","url":"https://clairku.github.io/clair-ai-studio/reports/yingmi-system-directory/","preview":"yingmi-system-directory.svg","pinned":false,"position":-35,"createdAt":"2026-12-07T02:15:00Z","modifiedAt":"2026-12-07T02:15:00Z","source":"按系统查询用途、业务团队、技术维护与访问入口；内部完整清单保留原权限。","access":"production","workType":"governance-review","tags":["本体","知识治理","系统清单","新人指南"]};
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