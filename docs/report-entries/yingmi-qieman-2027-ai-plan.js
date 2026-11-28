(() => {
  'use strict';
  const entry = {
  "id": "yingmi-qieman-2027-ai-plan",
  "groupId": "ai-platform",
  "title": "2027 年 AI 规划｜盈米 × 且慢",
  "url": "https://clairku.github.io/clair-ai-studio/reports/yingmi-qieman-2027-ai-plan/",
  "preview": "yingmi-qieman-2027-ai-plan.svg",
  "pinned": false,
  "position": -13,
  "createdAt": "2026-11-28T14:12:02.145Z",
  "modifiedAt": "2026-11-28T14:12:02.145Z",
  "source": "从 2026 年规划、OKR 和阶段实绩出发，确定客户服务、顾问产能、生态经营及服务生产的年度目标和季度取舍。",
  "access": "production",
  "workType": "product-planning",
  "tags": [
    "AI 规划",
    "年度 OKR",
    "小顾",
    "顾问工作台",
    "OAP",
    "AI 实验室",
    "经营复盘"
  ]
};
  const storageKey = 'clair-service-report-workbench-v1';
  const seenKey = 'clair-catalog-entry-' + entry.id;
  try {
    if (localStorage.getItem(seenKey) === '1') return;
    const raw = localStorage.getItem(storageKey);
    const saved = raw ? JSON.parse(raw) : {groups: [], reports: []};
    if (!Array.isArray(saved.groups) || !Array.isArray(saved.reports)) return;
    if (!saved.reports.some(item => item.id === entry.id || item.url === entry.url)) {
      saved.reports.push(entry);
      localStorage.setItem(storageKey, JSON.stringify(saved));
    }
    localStorage.setItem(seenKey, '1');
  } catch {
    // The link in the home navigation also works without local storage.
  }
})();
