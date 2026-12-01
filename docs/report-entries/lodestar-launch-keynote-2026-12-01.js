(() => {
  const key = 'clair-service-report-workbench-v1';
  const entry = {"id":"lodestar-launch-keynote-2026-12-01","groupId":"advisor-workbench","title":"Lodestar｜AI-Native 顾问工作台 · 投顾大会产品发布 Keynote","url":"https://clairku.github.io/clair-ai-studio/reports/lodestar-launch-keynote-2026-12-01/","preview":"./previews/lodestar-launch-keynote-2026-12-01.svg","pinned":false,"position":-21,"createdAt":"2026-12-01T12:05:00Z","modifiedAt":"2026-12-01T12:05:00Z","source":"按最新叙事框架重制的投顾大会产品发布长页：困局/目标/破局、规划报告与有备而来两大场景、能力金字塔、任务闭环与三道防线；星空粒子、A/B 推演、Skill 步骤、对话演示等丰富交互。模拟演示/待复核，非客户实证，不构成投资建议或交易指令。","access":"production","workType":"reporting","tags":["Lodestar","顾问工作台","产品发布","投顾大会","AI-Native","YingWork","Keynote"]};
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
