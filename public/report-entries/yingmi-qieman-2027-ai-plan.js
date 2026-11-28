(() => {
  'use strict';
  const entry = {
  "id": "yingmi-qieman-2027-ai-plan",
  "groupId": "ai-platform",
  "title": "盈米 AI 生态战略｜2027 年度规划",
  "url": "https://clairku.github.io/clair-ai-studio/reports/yingmi-qieman-2027-ai-plan/",
  "preview": "yingmi-qieman-2027-ai-plan.svg",
  "pinned": false,
  "position": -13,
  "createdAt": "2026-11-28T14:12:02.145Z",
  "modifiedAt": "2026-11-28T14:43:46.000Z",
  "source": "基于 2026 年 AI 目标、实践成果和市场格局，明确 OAP、实验室、超级入口合作与开放生态的年度经营取舍。",
  "access": "production",
  "workType": "product-planning",
  "tags": [
    "AI 规划",
    "年度 OKR",
    "OAP",
    "AI 实验室",
    "超级入口",
    "开放生态",
    "经营复盘"
  ]
};
  const storageKey = 'clair-service-report-workbench-v1';
  const seenKey = 'clair-catalog-entry-' + entry.id;
  try {
    const raw = localStorage.getItem(storageKey);
    const saved = raw ? JSON.parse(raw) : {groups: [], reports: []};
    if (!Array.isArray(saved.groups) || !Array.isArray(saved.reports)) return;
    const record = saved.reports.find(item => item.id === entry.id || item.url === entry.url);
    if (record) {
      let changed = false;
      const oldFields = {"title":"2027 年 AI 规划｜盈米 × 且慢","source":"从 2026 年规划、OKR 和阶段实绩出发，确定客户服务、顾问产能、生态经营及服务生产的年度目标和季度取舍。","tags":["AI 规划","年度 OKR","小顾","顾问工作台","OAP","AI 实验室","经营复盘"]};
      for (const field of ['title', 'source', 'tags']) {
        if (JSON.stringify(record[field]) === JSON.stringify(oldFields[field])) {
          record[field] = entry[field];
          changed = true;
        }
      }
      if (changed) {
        if (record.modifiedAt === "2026-11-28T14:12:02.145Z") record.modifiedAt = entry.modifiedAt;
        localStorage.setItem(storageKey, JSON.stringify(saved));
      }
    } else if (localStorage.getItem(seenKey) !== '1') {
      saved.reports.push(entry);
      localStorage.setItem(storageKey, JSON.stringify(saved));
    }
    localStorage.setItem(seenKey, '1');
  } catch {
    // The link in the home navigation also works without local storage.
  }
})();
