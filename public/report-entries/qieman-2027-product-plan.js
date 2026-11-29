(() => {
  'use strict';
  const entry = {
  "id": "qieman-2027-product-plan",
  "groupId": "product-planning",
  "title": "2027 且慢产品规划（七章整合版）｜把专业服务做成客户关系：三个前台·一套内核·全年四件事",
  "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-2027-product-plan/",
  "preview": "qieman-2027-product-plan.svg",
  "pinned": false,
  "position": -14,
  "createdAt": "2026-11-29T03:30:00.000Z",
  "modifiedAt": "2026-11-29T03:30:00.000Z",
  "source": "依据飞书档案《2027年且慢产品规划》全部图文、画板与附件去重重组的七章完整单页：战略主张、总体架构、共用底座、七条产品线季度路线、AI顾问工作台与高客服务、北极星度量、产品组织与生态位；三个前台共用一套客户与服务内核，所有图表以HTML/CSS/SVG重绘。页面结构、范围、资源、指标与排期均为规划建议，不代表已上线能力。",
  "access": "production",
  "workType": "product-planning",
  "tags": [
    "且慢",
    "2027产品规划",
    "七章整合",
    "产品架构",
    "客户360",
    "财富档案",
    "AI小顾",
    "顾问工作台",
    "AI开放平台",
    "北极星指标",
    "HTML"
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
