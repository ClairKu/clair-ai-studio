(() => {
  'use strict';
  const entry = {
  "id": "qieman-2027-executive-product-map-2026-11-29",
  "groupId": "product-planning",
  "title": "2027 年且慢产品规划｜管理层汇报全景图",
  "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-2027-executive-product-map-2026-11-29/",
  "preview": "qieman-2027-executive-product-map-2026-11-29.svg",
  "pinned": false,
  "position": -15,
  "createdAt": "2026-11-29T04:10:00.000Z",
  "modifiedAt": "2026-11-29T04:10:00.000Z",
  "source": "面向管理层的全年产品规划汇报长页：战略主张、三层产品架构、共用客户与服务内核、四条产品线季度打法、全年路线泳道与五层面经营指标。",
  "access": "production",
  "workType": "product-planning",
  "tags": [
    "且慢",
    "产品规划",
    "管理层汇报",
    "AI小顾",
    "顾问工作台",
    "AI开放平台",
    "路线图"
  ]
};
  const storageKey = 'clair-service-report-workbench-v1';
  const seenKey = 'clair-studio-entry-' + entry.id;
  try {
    const current = localStorage.getItem(storageKey);
    const state = current ? JSON.parse(current) : {groups: [], reports: []};
    if (!Array.isArray(state.groups) || !Array.isArray(state.reports)) return;
    const existing = state.reports.find(report => report.id === entry.id || report.url === entry.url);
    if (existing) {
      existing.title = entry.title;
      existing.source = entry.source;
      existing.modifiedAt = entry.modifiedAt;
      existing.preview = entry.preview;
    } else if (!localStorage.getItem(seenKey)) {
      state.reports.push(entry);
    }
    localStorage.setItem(storageKey, JSON.stringify(state));
    localStorage.setItem(seenKey, '1');
  } catch {
    // The workbench navigation also contains the report link.
  }
})();
