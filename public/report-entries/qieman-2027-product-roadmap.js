(() => {
  'use strict';
  const entry = {
  "id": "qieman-2027-product-roadmap",
  "groupId": "product-planning",
  "title": "2027 年且慢产品规划｜客户服务体系与产品路线图",
  "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-2027-product-roadmap/",
  "preview": "qieman-2027-product-roadmap.svg",
  "pinned": false,
  "position": -14,
  "createdAt": "2026-11-28T16:42:00Z",
  "modifiedAt": "2026-11-28T17:25:36.158Z",
  "source": "共建客户档案与服务包，升级 App、小顾和顾问工作台，用实验室与开放平台扩大服务覆盖。查看七条产品计划在 Q1、Q2 和下半年的上线安排。",
  "access": "production",
  "workType": "product-planning",
  "tags": [
    "且慢",
    "产品规划",
    "客户360",
    "服务包",
    "小顾4.0",
    "智能运营",
    "顾问工作台",
    "开放平台"
  ]
};
  const storageKey = 'clair-service-report-workbench-v1';
  const seenKey = 'clair-studio-entry-' + entry.id;
  try {
    const current = localStorage.getItem(storageKey);
    const state = current ? JSON.parse(current) : {groups: [], reports: []};
    if (!Array.isArray(state.groups) || !Array.isArray(state.reports)) return;
    const existing = state.reports.find(report => report.id === entry.id || report.url === entry.url);
    if (existing && existing.source === "从 ONE Customer 服务蓝图到 App、小顾、智能运营、高客服务与开放平台，按季度查阅全年交付和跨团队分工。") {
      existing.source = entry.source;
      existing.modifiedAt = entry.modifiedAt;
      localStorage.setItem(storageKey, JSON.stringify(state));
    } else if (!existing && !localStorage.getItem(seenKey)) {
      state.reports.push(entry);
      localStorage.setItem(storageKey, JSON.stringify(state));
    }
    localStorage.setItem(seenKey, '1');
  } catch {
    // The workbench navigation also contains the report link.
  }
})();