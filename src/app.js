import reportRegistry from "../catalog/report-registry.json";
import { issueClairSelectEntry } from "./clair-select-access.js";
import { PERSONAL_AREAS, personalLaunchpadMarkup, rememberPersonalVisit } from "./personal-home.js";
import {
  bindTaskCenter,
  taskWorkspaceMarkup,
} from "./task-center.js";
import {
  beginReportEditing,
  bindReportEditor,
  downloadPublishedReport,
  isEditingReport,
  reportEditorMarkup,
  sharePublishedReport,
} from "./report-editor.js";
import { filePresentation } from "./file-types.js";
import { renderRichFile } from "./file-renderers.js";
import {
  normalizeSearchText,
  reportArchiveMatchesQuery,
  reportSearchDetails,
} from "./search.js";
import {
  archiveFilename,
  formatBytes,
  packReportArchive,
} from "./single-file-archive.js";
import {
  mergeReportDispositions,
  normalizedReportUrl as normalizedUrl,
  reportDisposition,
  seedLegacyArchiveDispositions,
  setReportDisposition,
  setReportsDisposition,
} from "./report-dispositions.js";
import {
  applyReportDispositions,
  DISPOSITION_BACKUP_DATABASE_ID,
  DISPOSITION_LEDGER_BACKUP_KEY,
  DISPOSITION_LEDGER_KEY,
  dispositionFingerprint,
  loadDispositionLedger,
  saveDispositionLedger,
} from "./workbench-persistence.js";
import {
  CONTENT_COVER_VARIANT,
  COVER_VARIANT_COUNT,
  COVER_VARIANT_NAMES,
  coverThumbnailDataUri,
  ensureCoverContentProfile,
} from "./cover-thumbnails.js";
import { reorderItemIds } from "./bucket-order.js";
import {
  DEFAULT_FEATURED_REPORT_IDS,
  loadFeaturedReportIds,
  saveFeaturedReportIds,
} from "./featured-selection.js";
import {
  loadReportAccessConfig,
  publishReportAccessSetting,
  reportAccessStatus,
} from "./report-access-settings.js";

const STORAGE_KEY = "clair-service-report-workbench-v1";
const PREVIEW_COVER_KEY = "clair-service-report-preview-cover-v1";
const VIEW_KEY = "clair-service-report-workbench-view";
const TIME_SORT_KEY = "clair-service-report-time-sort-v1";
const BUCKET_ORDER_KEY = "clair-service-report-workbench-bucket-order-v1";
const REPORT_ORDER_KEY = "clair-service-report-workbench-report-order-v1";
const FILE_DATABASE_NAME = "clair-ai-studio-files";
const FILE_STORE_NAME = "files";
const DATA_VERSION = 194;
const SEARCH_INPUT_DEBOUNCE_MS = 160;
const VIEWPORT_RESTORE_SETTLE_MS = 720;
const APPLICATION_UPDATE_CHECK_INTERVAL_MS = 30_000;
const WORKSPACE_ACCESS_SESSION_KEY = "clair-ai-studio-access-v4";
const WORKSPACE_ACCESS_SESSION_VALUE = "verified-2026-10-10-live-state";
const REPORT_ACCESS_SESSION_KEYS = [
  "clair-ai-studio-report-access-v4",
  "clair-ai-studio-report-credential-v1",
  "clair-qianwen-report-unlock-v1",
  "clair-doubao-report-unlock-v1",
  "clair-private-report-key:pm-ecology-2026-11-24",
];
const REPORT_ACCESS_MESSAGE_TYPE = "clair-report-access";
const REPORT_ACCESS_REQUEST_MESSAGE_TYPE = "clair-report-access-request";
const REPORT_ACCESS_REVISION = "v5-2026-10-10-live-state";
const WORKBENCH_EMBED_PARAMETER = "clair-workbench-reader";

const WORK_TYPES = [
  { id: "requirement-review", name: "需求评审" },
  { id: "reporting", name: "汇报材料" },
  { id: "competitive-research", name: "竞品调研" },
  { id: "product-planning", name: "产品规划" },
  { id: "data-analysis", name: "数据分析" },
  { id: "investment-research", name: "投研分析" },
  { id: "governance-review", name: "治理审查" },
  { id: "product-demo", name: "原型 Demo" },
];

const TAG_ORDER = [
  "手动保存",
  "生产",
  "个人",
  "HTML",
  "本体",
  "飞书",
  "调研",
  "产品规划",
  "投顾工作台",
  "养老规划",
  "市场信号",
  "AI 小顾",
  "AI 工作台",
  "AI 开放平台",
  "且慢",
  "OAP",
  "MCP",
  "Skills",
  "投顾服务",
  "投研",
  "数据分析",
  "需求评审",
  "经营汇报",
  "知识治理",
];

const UI_ICONS = {
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>',
  minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"></path></svg>',
  edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4l10.5-10.5a2.8 2.8 0 0 0-4-4L4 16v4Z"></path><path d="m13 7 4 4"></path></svg>',
  archive: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16v13H4z"></path><path d="M3 4h18v3H3zM9 11h6"></path></svg>',
  refreshImage: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.4-5.7"></path><path d="M20 3v4h-4"></path><circle cx="9.6" cy="10" r="1.4"></circle><path d="m6.8 15.6 2.8-2.7 2 1.8 3-3 2.6 2.5"></path></svg>',
  external: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 5h6v6M19 5l-9 9"></path><path d="M17 13v6H5V7h6"></path></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"></rect><path d="M8 10V7a4 4 0 0 1 8 0v3"></path><path d="M12 14v3"></path></svg>',
  unlock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"></rect><path d="M8 10V7a4 4 0 0 1 7.5-2"></path><path d="M12 14v3"></path></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"></path></svg>',
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z"></path></svg>',
  top: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14M12 19V8m0 0-4 4m4-4 4 4"></path></svg>',
  up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 14 5-5 5 5"></path></svg>',
  down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"></path></svg>',
  bottom: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19h14M12 5v11m0 0-4-4m4 4 4-4"></path></svg>',
};

const initialState = {
  version: DATA_VERSION,
  reportDispositions: [],
  groups: [
    {
      id: "advisor-workbench",
      name: "投顾工作台",
      description: "客户 360、顾问副驾、SOP、任务事件与服务闭环",
      accent: "green",
      position: 0,
    },
    {
      id: "pension-planning",
      name: "养老规划",
      description: "养老测算、账户方案、颐养天年、经营与用户分析",
      accent: "amber",
      position: 1,
    },
    {
      id: "market-signals",
      name: "市场信号",
      description: "市场温度、宏观信号、持仓关联与陪伴动作",
      accent: "blue",
      position: 2,
    },
    {
      id: "xiaogu",
      name: "AI 产品与顾问服务",
      description: "AI 小顾、顾问工作台与客户服务闭环",
      accent: "green",
      position: 3,
    },
    {
      id: "ai-workbench",
      name: "AI 生产力与工作台",
      description: "个人与团队工作台、评审工具和 AI 协作",
      accent: "blue",
      position: 4,
    },
    {
      id: "ai-platform",
      name: "AI 开放平台与生态",
      description: "OAP、MCP、Skills、Agents 与生态连接",
      accent: "violet",
      position: 5,
    },
    {
      id: "growth-insights",
      name: "用户增长与数据洞察",
      description: "用户、渠道、转化、经营指标与行为分析",
      accent: "green",
      position: 6,
    },
    {
      id: "product-planning",
      name: "且慢产品与客户体验",
      description: "产品规划、需求评审、体验分析与交互方案",
      accent: "blue",
      position: 7,
    },
    {
      id: "research",
      name: "投研与资产配置",
      description: "基金、策略、组合与资产配置研究",
      accent: "amber",
      position: 8,
    },
    {
      id: "reporting",
      name: "战略经营与项目复盘",
      description: "战略判断、管理汇报、项目进展与阶段复盘",
      accent: "blue",
      position: 9,
    },
    {
      id: "knowledge",
      name: "组织能力与知识治理",
      description: "人才标准、本体、知识资产、合规与质量治理",
      accent: "slate",
      position: 10,
    },
  ],
  reports: [
    {
      "id": "life-okr-20270102",
      "groupId": "ai-workbench",
      "title": "今日人生 OKR｜2027 年第一个周六",
      "url": "https://clairku.github.io/clair-ai-studio/reports/life-okr-20270102/",
      "preview": "life-okr-20270102.svg",
      "pinned": false,
      "position": -85,
      "createdAt": "2027-01-02",
      "modifiedAt": "2027-01-02",
      "source": "过一个下周还想再来一次的周六。可切换 60 分钟和 10 分钟计划，记录一个瞬间，给下周留半小时。",
      "access": "production",
      "workType": "reporting",
      "tags": [
        "个人",
        "人生 OKR",
        "周末",
        "2027",
        "HTML"
      ]
    },
    {
      "id": "yingmi-lab-usage-20261229",
      "internalReportUrl": "https://ontology-dashboard.yingmi-inc.com/r/2aba7018-7cd3-4583-9110-f3c66233b442",
      "internalReportLabel": "本体动态看板 · 需盈米登录",
      "groupId": "ai-platform",
      "title": "盈米 AI 实验室｜应用与使用数据",
      "url": "https://clairku.github.io/clair-ai-studio/reports/yingmi-lab-usage-20261229/",
      "preview": "yingmi-lab-usage-20261229.svg",
      "pinned": false,
      "position": -84,
      "createdAt": "2026-12-29",
      "modifiedAt": "2026-12-29",
      "source": "查看应用发布、创作迭代和使用情况，包含可检索的应用入口。报告正文独立加密。",
      "access": "production",
      "workType": "data-analysis",
      "tags": [
        "盈米AI实验室",
        "创作者",
        "应用清单",
        "使用数据",
        "运营分析"
      ]
    },
    {
      id: "yingmi-ai-lab-2027-plan",
      "groupId": "product-planning",
      "title": "盈米 AI 实验室 · 2027 年度运营方案｜推广 · 创作者计划 · 用户激励 · 生态建设",
      "url": "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-lab-2027-plan/",
      "preview": "yingmi-ai-lab-2027-plan.svg",
      "pinned": false,
      "position": -83,
      "createdAt": "2026-12-28T22:30:00+08:00",
      "modifiedAt": "2026-12-28T22:30:00+08:00",
      "source": "承接《2027 年且慢产品 OKR》AI 开放生态目标：以年度有效服务数为北极星，给出推广、创作者计划、用户激励、生态建设与商化三线的年度目标、季度里程碑、预算框架与 Q1 90 天冲刺清单；除标注 OKR 原文的数值外均为建议值，待 Q1 校准。",
      "access": "production",
      "workType": "product-planning",
      "tags": ["盈米AI实验室", "AI实验室", "2027年度运营", "推广", "创作者计划", "用户激励", "生态建设", "AI开放平台", "OAP", "分阶段落地", "HTML"]
    },
    {
      "id": "xiaogu-usage-20261223",
      "groupId": "xiaogu",
      "title": "AI 小顾｜用户使用分析",
      "url": "https://clairku.github.io/clair-ai-studio/reports/xiaogu-usage-20261223/",
      "pinned": false,
      "position": -65,
      "createdAt": "2026-12-23",
      "modifiedAt": "2026-12-23",
      "source": "完整报告保存在个人文件库，使用本人 ChatGPT 账号查看。",
      "access": "production",
      "workType": "data-analysis",
      "tags": [
        "AI 小顾",
        "用户研究",
        "私有报告"
      ],
      "preview": "xiaogu-usage-20261223.svg"
    },
    {
      "id": "institution-dialogues-2026",
      "groupId": "ai-platform",
      "title": "2026 机构交流盘点",
      "url": "https://clairku.github.io/clair-ai-studio/reports/institution-dialogues-2026/",
      "preview": "institution-dialogues-2026.svg",
      "pinned": false,
      "position": -64,
      "createdAt": "2026-12-23",
      "modifiedAt": "2026-12-23",
      "source": "按机构、交流主题与进度查阅年度记录。内部资料，打开后输入交付消息中的独立口令。",
      "access": "production",
      "workType": "reporting",
      "tags": [
        "年度复盘",
        "机构交流",
        "内部"
      ]
    },
    {
      "id": "markdown-jsx-javascript-mdx",
      "groupId": "ai-platform",
      "title": "看懂页面背后的四个词｜Markdown · JSX · JavaScript · MDX",
      "url": "https://clairku.github.io/clair-ai-studio/reports/markdown-jsx-javascript-mdx/",
      "preview": "markdown-jsx-javascript-mdx.svg",
      "pinned": false,
      "position": -62,
      "createdAt": "2026-12-23",
      "modifiedAt": "2026-12-23",
      "source": "用可点击示例区分 Markdown 内容、JavaScript 逻辑、JSX 界面和 MDX 文档，理解写法、运行方式与组合关系。",
      "access": "production",
      "workType": "competitive-research",
      "tags": [
        "前端入门",
        "Markdown",
        "JSX",
        "JavaScript",
        "MDX",
        "交互文档"
      ]
    },
    {
      "id": "intelligent-ui-a2ui",
      "groupId": "ai-platform",
      "title": "Intelligent UI × A2UI｜原理、边界与金融产品实践",
      "url": "https://clairku.github.io/clair-ai-studio/reports/intelligent-ui-a2ui/",
      "preview": "intelligent-ui-a2ui.svg",
      "pinned": false,
      "position": -61,
      "createdAt": "2026-12-23",
      "modifiedAt": "2026-12-23",
      "source": "一手资料核验、概念与协议分工、交互消息演示，以及金融产品的采用边界与实践建议。",
      "access": "production",
      "workType": "competitive-research",
      "tags": [
        "Intelligent UI",
        "A2UI",
        "生成式界面",
        "金融 AI",
        "Agent"
      ]
    },
    {
      id: "yingwork-vs-workbuddy-vpc",
      groupId: "ai-platform",
      title: "YINGWORK × WorkBuddy VPC｜机构选型与差异",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingwork-vs-workbuddy-vpc/",
      preview: "yingwork-vs-workbuddy-vpc.svg",
      pinned: false,
      position: -60,
      createdAt: "2026-12-23T08:34:08.181Z",
      modifiedAt: "2026-12-23T08:34:08.181Z",
      source: "对照公开资料，辨析 VPC 部署、金融场景能力、投顾业务交付与机构选型；附差异矩阵、决策指引和沟通话术。",
      access: "production",
      workType: "competitive-research",
      tags: ["YINGWORK","WorkBuddy","VPC","金融 AI","机构选型"],
    },
    {
      id: "yingmi-mcp-nav-fields",
      groupId: "ai-platform",
      title: "盈米 MCP｜基金净值字段核查",
      url: "https://chatgpt.com/library?file_id=libfile_fde3_f-4a6a57b84fcc8191beae58b69e4414b1_53fe03be9fa08191800413876a437a2d&account_id=personal",
      preview: "yingmi-mcp-nav-fields.svg",
      pinned: false,
      position: -53,
      createdAt: "2026-12-22T14:40:28+08:00",
      modifiedAt: "2026-12-22T14:40:28+08:00",
      source: "公募基金净值字段、样例与验收清单。按本人账号权限打开。",
      access: "account",
      workType: "requirement-review",
      tags: [
        "MCP",
        "盈米 AI 开放平台",
        "基金净值",
        "接口验收"
      ]
    },
    {
      id: "yingmi-mcp-skills-integration",
      groupId: "ai-platform",
      title: "盈米 MCP 与 Skills｜机构接入四问",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-mcp-skills-integration/",
      preview: "yingmi-mcp-skills-integration.svg",
      pinned: false,
      position: -52,
      createdAt: "2026-12-22T06:29:55.403Z",
      modifiedAt: "2026-12-22T06:29:55.403Z",
      source: "市场解读的信息来源、顾问客户洞察与持仓数据、私募产品研究、组合偏离与投委会观点。含逐题复制和偏离计算示例。",
      access: "production",
      workType: "reporting",
      tags: [
        "MCP",
        "Skills",
        "机构服务",
        "投委会",
        "私募",
        "资产配置",
        "客户洞察",
        "信息源",
        "合规"
      ]
    },
    {
      id: "yingmi-2027-three-lines-plan",
      groupId: "product-planning",
      title: "2027 三线产品规划｜顾问工作台 · 小顾 · 盈米 AI 开放平台：一个内核，三个界面",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-2027-three-lines-plan/",
      preview: "yingmi-2027-three-lines-plan.svg",
      pinned: false,
      position: -44,
      createdAt: "2026-12-13T10:10:00Z",
      modifiedAt: "2026-12-13T10:10:00Z",
      source: "以 2026-12-11 的产品项目进展为事实基线（核对日 12-13），对顾问工作台 Lodestar、AI 小顾、盈米 AI 开放平台三条线做 2027 年度规划：一个客户主线内核（同一份客户事实、同一套服务包、同一套权限与回执）+ 顾问／客户／生态三个界面；九场关键战役每线三场并各附验收指标；Q1 接通—Q2 试点—Q3 放大—Q4 结算的季度路线与四道闸门；客户结果／业务增长／组织效率／风险护栏四层指标；客户事实、交易办理、合规披露、渠道、财务结算、人与组织六类外部依赖；七项需在上半年拍板的决策与五条合规红线。事实标注证据日期，指标为目标方向与管理口径建议，非承诺值。",
      access: "production",
      workType: "product-planning",
      tags: [
        "2027产品规划",
        "顾问工作台",
        "Lodestar",
        "AI小顾",
        "盈米AI开放平台",
        "OAP",
        "一个内核三个界面",
        "季度路线图",
        "指标体系",
        "战略规划"
      ]
    },
    {
      id: "a2ui-field-guide",
      groupId: "ai-platform",
      title: "A2UI 动图图解与盈米落地方案",
      url: "https://clairku.github.io/clair-ai-studio/reports/a2ui-field-guide/",
      preview: "a2ui-field-guide.svg",
      pinned: false,
      position: -37,
      createdAt: "2026-12-08T08:16:00Z",
      modifiedAt: "2026-12-08T08:16:00Z",
      source: "16 秒读懂 A2UI，试用账户诊断卡，查看 Lodestar 四周试点方案。",
      access: "production",
      workType: "product-planning",
      tags: [
        "A2UI",
        "生成式界面",
        "账户诊断",
        "Lodestar",
        "AI 小顾"
      ]
    },
    {
      id: "product-hiring-market-2026",
      groupId: "knowledge",
      title: "全球产品岗、AI 产品岗与 FDE 招聘研究",
      url: "https://clairku.github.io/clair-ai-studio/reports/product-hiring-market-2026/",
      preview: "product-hiring-market-2026.svg",
      pinned: false,
      position: -36,
      createdAt: "2026-12-08T07:15:00Z",
      modifiedAt: "2026-12-08T07:15:00Z",
      source: "人才市场研究 · 跨行业与金融",
      access: "production",
      workType: "data-analysis",
      tags: [
        "产品管理",
        "招聘与薪酬",
        "金融科技",
        "FDE"
      ]
    },
    {
      id: "product-team-progress",
      groupId: "ai-workbench",
      title: "产品团队 · 项目进展看板",
      url: "https://clairku.github.io/clair-ai-studio/reports/product-team-progress/",
      preview: "product-team-progress.svg",
      pinned: true,
      position: -34,
      createdAt: "2026-12-04T03:24:00Z",
      modifiedAt: "2026-12-04T03:24:00Z",
      source: "项目进展、近期节点、待决事项及企微核对日期，每日三次更新。",
      access: "production",
      workType: "reporting",
      tags: [
        "产品管理",
        "项目进展",
        "团队协作"
      ]
    },
    {
      id: "yingmi-institutional-ai-pricing",
      groupId: "ai-platform",
      title: "盈米基金 AI 服务报价表（金融机构版）",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-institutional-ai-pricing/",
      preview: "yingmi-institutional-ai-pricing.svg",
      pinned: false,
      position: -33,
      createdAt: "2026-12-04T01:58:00Z",
      modifiedAt: "2026-12-04T01:58:00Z",
      source: "MCP 与 Skills 机构年包、积分补给包、服务清单及采购预算测算。",
      access: "production",
      workType: "reporting",
      tags: [
        "机构报价",
        "MCP",
        "Skills",
        "盈米开放平台"
      ]
    },
    {
      id: "qieman-account-advisory-2",
      groupId: "product-planning",
      title: "且慢投顾 2.0 · 账户投顾服务方案",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-account-advisory-2/",
      preview: "qieman-account-advisory-2.jpg",
      pinned: false,
      position: -30,
      createdAt: "2026-12-03T08:05:00Z",
      modifiedAt: "2026-12-03T08:05:00Z",
      source: "教育金账户的目标完成度、方案偏离度与优化建议。可模拟追加资金，并下载可编辑 PPT。",
      access: "production",
      workType: "product-planning",
      tags: [
        "且慢",
        "账户投顾",
        "目标投顾"
      ]
    },
    {
      id: "product-team-annual-review-2026",
      groupId: "product-planning",
      title: "且慢产品团队 · 2026 年度复盘",
      url: "https://clairku.github.io/clair-ai-studio/reports/product-team-annual-review-2026/",
      preview: "product-team-annual-review-2026.svg",
      pinned: false,
      position: -43,
      createdAt: "2026-12-09T10:35:00Z",
      modifiedAt: "2026-12-09T10:35:00Z",
      source: "复盘交易、顾问作业、AI 开放和设计协作，同时提供授权访问的内部完整版。",
      access: "production",
      workType: "reporting",
      tags: [
        "产品管理",
        "年度复盘",
        "组织能力"
      ]
    },
    {
      id: "global-ai-product-design-atlas",
      groupId: "ai-platform",
      title: "全球金融与通用 AI 产品官网视觉盘点",
      url: "https://clairku.github.io/clair-ai-studio/reports/global-ai-product-design-atlas/",
      preview: "global-ai-product-design-atlas.svg",
      pinned: false,
      position: -39,
      createdAt: "2026-12-07T10:36:00Z",
      modifiedAt: "2026-12-08T06:59:00Z",
      source: "58 个品牌 · 66 份产品档案 · 196 张证据原图 · 45 张完整长图，含 14 家新增海外案例。",
      access: "production",
      workType: "competitive-research",
      tags: [
        "AI 产品",
        "金融服务",
        "官网视觉研究"
      ]
    },
    {
      id: "yingmi-ai-website-upgrade",
      groupId: "ai-platform",
      title: "盈米 AI 官网升级描述文档",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-website-upgrade/",
      preview: "yingmi-ai-website-upgrade.svg",
      pinned: false,
      position: -38,
      createdAt: "2026-12-07T09:00:00.000Z",
      source: "官网升级范围、四类访客路径、首页文案与分期验收",
      access: "production",
      workType: "product-planning",
      tags: [
        "盈米 AI",
        "官网",
        "产品规划"
      ]
    },
    {
      id: "advisory-exit-review",
      groupId: "product-planning",
      title: "投顾解约方案 · 三项确认",
      url: "https://chatgpt.com/library?file_id=libfile_fde3_f-37f6c0ed497481919020bdcdb43685c7_53fe03be9fa08191800413876a437a2d&account_id=personal",
      preview: "advisory-exit-review.svg",
      pinned: false,
      position: -45,
      createdAt: "2026-12-14T14:32:00Z",
      modifiedAt: "2026-12-14T14:32:00Z",
      source: "产品方案讨论稿，含路径对照、交互示例和群内确认稿。按原件账号权限打开。",
      access: "account",
      workType: "requirement-review",
      tags: [
        "投顾服务",
        "产品评审"
      ]
    },
    {
      id: "yingmi-ai-lab",
      "groupId": "ai-platform",
      "title": "盈米 AI 实验室 · 金融应用创作平台",
      "url": "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-lab/",
      "preview": "yingmi-ai-lab.jpg",
      "pinned": false,
      "position": -24,
      "createdAt": "2026-12-02T03:29:00Z",
      "modifiedAt": "2026-12-02T03:29:00Z",
      "source": "七张真实界面串起基金看板从创建、需求确认到广场复用的过程，结合六个广场作品、MCP 工具与可视化组件介绍产品。",
      "access": "production",
      "workType": "product-demo",
      "tags": [
        "盈米 AI 实验室",
        "应用创作",
        "产品演示",
        "MCP"
      ]
    },
    {
      id: "lodestar-launch-keynote-2026-12-01",
      "groupId": "advisor-workbench",
      "title": "Lodestar｜AI-Native 顾问工作台 · 投顾大会产品发布 Keynote",
      "url": "https://clairku.github.io/clair-ai-studio/reports/lodestar-launch-keynote-2026-12-01/",
      "preview": "lodestar-launch-keynote-2026-12-01.svg",
      "pinned": false,
      "position": -15,
      "createdAt": "2026-12-01T12:05:00.000Z",
      "modifiedAt": "2026-12-01T12:05:00.000Z",
      "source": "按飞书《且慢顾问工作台介绍材料·叙事框架》重制的投顾大会产品发布长页，参考管理层汇报全景图视觉基线，单文件自包含、原生 JS 无外部图片：星空粒子首屏与八角北极星、滚动进度与章节导航；01 困局（时间/能力/质量三矛盾）、02 目标（提效/提质/顾问成长三柱）、03 破局（AI 管客户与任务、顾问管判断与信任，驱动/执行/引导三类主动能力）；场景一规划报告智能生成（七环节人机分工时间轴、财务规划 Skill 五步 stepper、一句话与定时事件两种发起、对话式口述修订演示窗）；场景二有备而来（主动引导/抓住重点/事件触发三能力、大额赎回客户 A 与 B 上下文推演 A/B 交互与置信度环、客户 360 雷达、定时与事件双巡检、含结论依据话术与置信度的服务包）；三层能力金字塔、任务中心四状态与自进化闭环；三道防线与不变边界。页面全部界面与数字均为模拟演示、待复核，非客户实证，不构成投资建议或交易指令。",
      "access": "production",
      "workType": "reporting",
      "tags": [
        "Lodestar",
        "且慢",
        "顾问工作台",
        "投顾大会",
        "产品发布",
        "AI-Native",
        "YingWork",
        "财务规划Skill",
        "客户360",
        "三道防线",
        "人机协同",
        "Keynote",
        "HTML"
      ]
    },
    {
      id: "yingmi-ai-product-evolution-2026-11-30",
      "groupId": "ai-platform",
      "title": "盈米且慢 AI 产品能力演进历程｜从且慢 App、AI 小顾到开放平台、AI 实验室与顾问工作台",
      "url": "https://clairku.github.io/clair-ai-studio/apps/yingmi-ai-product-evolution-2026-11-30/",
      "preview": "yingmi-ai-product-evolution-2026-11-30.jpg",
      "pinned": false,
      "createdAt": "2026-11-30T15:40:00+08:00",
      "source": "产品架构演进动画（HTML 自动播放，同目录附高清 GIF 与 4K MP4）：从且慢 App 起点，到 App 内孵化 AI 小顾、壮大为可独立访问的 Agent；系列 AI 投顾能力沉淀至 Yingmi AI Market 与 YingWork 统一底座；部分能力对外形成盈米 AI 开放平台；盈米 AI 实验室规模化生产工具/服务/应用，分发至且慢 App、AI 小顾与对外 AI 应用集市；顾问线共用同源专业能力与客户，结合 YingWork 长成顾问工作台。橙色标识对外服务，蓝紫标识内部沉淀能力，金色标识流量入口。",
      "access": "production",
      "workType": "product-demo",
      "tags": ["且慢", "AI小顾", "AI开放平台", "AI实验室", "YingWork", "AI Market", "顾问工作台", "产品演进", "动画", "HTML"],
    },
    {
      id: "qieman-2027-product-team-okr",
      "groupId": "product-planning",
      "title": "2027 且慢产品团队 OKR｜把专业服务做成客户关系",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-2027-product-team-okr/",
      "preview": "qieman-2027-product-team-okr.svg",
      "pinned": true,
      "position": -15,
      "createdAt": "2026-12-18T09:45:00+08:00",
      "modifiedAt": "2026-12-18T09:45:00+08:00",
      "source": "年度 OKR 评审稿：围绕有效服务客户关系设置 5 个目标、20 个关键结果，覆盖 App 与 AI 小顾、AI 顾问工作台、OAP 与 AI 实验室、客户与服务共用底座、AI 原生组织效能；附四季度里程碑、指标口径和 Q1 基线校准清单。除原规划沿用的里程碑外，数值均为建议承诺值，须由业务、数据、财务与合规共同确认。",
      "access": "production",
      "workType": "product-planning",
      "tags": ["且慢", "2027", "年度OKR", "产品规划", "客户关系", "AI小顾", "顾问工作台", "OAP", "AI实验室", "客户360", "财富档案", "组织效能", "HTML"]
    },
    {
      id: "qieman-2027-product-plan",
      "groupId": "product-planning",
      "title": "2027 且慢产品规划（七章整合版）｜把专业服务做成客户关系：三个前台·一套内核·全年四件事",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-2027-product-plan/",
      "preview": "qieman-2027-product-plan.svg",
      "pinned": false,
      "position": -14,
      "createdAt": "2026-11-29T03:30:00.000Z",
      "modifiedAt": "2026-11-29T03:30:00.000Z",
      "source": "依据飞书档案《2027年且慢产品规划》全部图文、画板与附件（产品规划、产品思考、财富档案提案、L3方案与VIP部门2027规划）去重重组：将重复出现的架构图、客户360、路线图、工作台、指标与产品转型内容整合为单一叙事，共七章——01战略主张（三重价值与六项战略选择）、02总体架构（五层产品关系、读懂判断交付进化闭环、3+1服务条线、六层业务架构与产品落位）、03共用底座（客户财富档案与客户服务包两大件、七业务域×五加工层矩阵、五层同心圆、共用边界与三条PILOT、季度节奏）、04七条产品线全年Q1-Q4路线（且慢App、AI小顾4.0、智能运营L3、盈米AI实验室、AI开放平台OAP）、05 AI顾问工作台与高客服务专项（三大目标、AI驱动/辅助/完成三层级、六模块、六环节责任链、九项标准作业、管户分层双轨、派单与顾问成长AI、线上与带资入组两主线）、06北极星度量（四维问题与五层结果指标）、07产品组织与生态位（转型六维、新生产模式、价值链、智能系统经营者定位、任务单元、不可替代性金字塔、AI业务架构师五件事、四个转变）；所有图表以HTML/CSS/SVG重绘。页面结构、范围、资源、指标与排期均为规划建议，已有材料中的方案不视为已上线能力。",
      "access": "production",
      "workType": "product-planning",
      "tags": [
        "且慢",
        "2027产品规划",
        "年度规划",
        "七章整合",
        "产品架构",
        "客户360",
        "财富档案",
        "客户服务包",
        "AI小顾",
        "顾问工作台",
        "高客服务",
        "AI开放平台",
        "智能运营L3",
        "北极星指标",
        "AI业务架构师",
        "HTML"
      ]
    },
    {
      id: "yingmi-qieman-2027-ai-plan",
      "groupId": "ai-platform",
      "title": "2027 盈米 AI 规划｜交易、实验室与开放平台",
      "url": "https://clairku.github.io/clair-ai-studio/reports/yingmi-qieman-2027-ai-plan/",
      "preview": "yingmi-qieman-2027-ai-plan.svg",
      "pinned": false,
      "position": -13,
      "createdAt": "2026-11-28T14:12:02.145Z",
      "modifiedAt": "2026-11-28T16:06:36.375Z",
      "source": "年度经营答卷与产品路线图，覆盖 AI 交易、实验室内容、开放平台经营能力与合作入口。",
      "access": "production",
      "workType": "product-planning",
      "tags": [
        "AI 规划",
        "年度 OKR",
        "AI 交易",
        "AI 实验室",
        "OAP",
        "超级入口",
        "经营复盘"
      ]
    },
    {
      id: "qieman-customer-360-service-plan",
      "groupId": "product-planning",
      "title": "客户 360 与连续服务｜且慢产品规划",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-customer-360-service-plan/",
      "preview": "qieman-customer-360-service-plan.svg",
      "pinned": false,
      "position": -12,
      "createdAt": "2026-11-28T08:52:23Z",
      "modifiedAt": "2026-11-28T08:52:23Z",
      "source": "动态同心圆呈现七类客户数据、五个使用层级。沿客户 360、财富档案、服务包与服务记录，查看连续服务的价值、产品设计和建设范围。",
      "access": "production",
      "workType": "product-planning",
      "tags": [
        "且慢",
        "客户360",
        "财富档案",
        "客户服务包",
        "顾问工作台",
        "产品规划",
        "数据治理"
      ]
    },
    {
      id: "qieman-lodestar-service-story",
      "groupId": "advisor-workbench",
      "title": "会谈之后，电话之前｜且慢顾问工作台 Lodestar",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-lodestar-service-story/",
      "preview": "qieman-lodestar-service-story.png",
      "pinned": false,
      "position": -11,
      "createdAt": "2026-11-28T07:01:26Z",
      "modifiedAt": "2026-11-28T07:40:22Z",
      "source": "从业务背景与提效、提质、个性化、顾问成长四项目标，说明智能助手、客户 360、任务中心的产品型态。以财务规划和赎回跟进展示服务过程，附有效服务覆盖率、备稿工时和质检等预期效果衡量口径。",
      "access": "production",
      "workType": "reporting",
      "tags": [
        "且慢",
        "投顾工作台",
        "Lodestar",
        "财务规划",
        "客户经营",
        "Skill",
        "汇报材料",
        "HTML"
      ]
    },
    {
      id: "qieman-lodestar-advisor-workbench",
      "groupId": "advisor-workbench",
      "title": "Lodestar｜且慢顾问工作台",
      "url": "https://chatgpt.com/space/page_5e49db8dde6c8191b5770cda62c38a5b",
      "preview": "qieman-lodestar-advisor-workbench.png",
      "pinned": false,
      "position": -10,
      "createdAt": "2026-11-27T10:01:34Z",
      "source": "依据宣发稿与场景档案梳理的单文件 HTML，含财务规划与赎回意向跟进两个产品演示。完整文件按所属账号权限打开。",
      "access": "account",
      "workType": "reporting",
      "tags": [
        "且慢",
        "投顾工作台",
        "Lodestar",
        "财务规划",
        "客户经营",
        "Skill",
        "汇报材料",
        "HTML"
      ],
      "modifiedAt": "2026-11-27T10:53:36.644089Z",
      "relatedLinks": [
        {
          "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-lodestar-advisor-workbench/archive/",
          "label": "档案版工作台入口"
        },
        {
          "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-lodestar-advisor-workbench/",
          "label": "原工作台演示"
        }
      ]
    },
    {
      id: "mcp-strategy-detail-review",
      "groupId": "ai-platform",
      "title": "盈米 MCP 策略详情页｜改版样稿",
      "url": "https://clairku.github.io/clair-ai-studio/reports/mcp-strategy-detail-review/",
      "preview": "mcp-strategy-detail-review.svg",
      "pinned": false,
      "position": -1,
      "createdAt": "2026-11-27T08:48:33Z",
      "source": "GetStrategyDetails 详情页改版。用“我要稳稳的幸福”演示策略资料、输入参数和来源，附替换文案、上线次序与验收口径。",
      "access": "production",
      "workType": "product-demo",
      "tags": [
        "AI 开放平台",
        "MCP",
        "策略详情",
        "GetStrategyDetails",
        "交互设计",
        "原型 Demo",
        "HTML"
      ]
    },
    {
      id: "qieman-advisor-workbench-roadmap-2026-11-27",
      "groupId": "advisor-workbench",
      "title": "且慢投顾工作台 · 产品路线图",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-advisor-workbench-roadmap-2026-11-27/",
      "preview": "qieman-advisor-workbench-roadmap-2026-11-27.svg",
      "pinned": false,
      "position": -9,
      "createdAt": "2026-11-26T22:04:00.000Z",
      "source": "按顾问日常作业、客户服务与经营、AI 与专业工具、平台与配置梳理三期模块，附一期交付时间轴和任务明细。",
      "access": "production",
      "workType": "product-planning",
      "tags": [
        "且慢",
        "投顾工作台",
        "产品路线图",
        "项目排期",
        "AI 助手",
        "产品规划"
      ]
    },
    {
      id: "qieman-2027-ten-figures-2026-11-27",
      "groupId": "product-planning",
      "title": "且慢 2027 产品规划 · 十张战略框架图",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-2027-ten-figures-2026-11-27/",
      "preview": "qieman-2027-ten-figures-2026-11-27.svg",
      "pinned": false,
      "position": -8,
      "createdAt": "2026-11-26T17:29:00.000Z",
      "source": "从战略全景和投入优先级，展开客户端、顾问端、AI 开放生态及服务生产方式，用年度经营口径和三线四季路线图排定交付。",
      "access": "production",
      "workType": "product-planning",
      "tags": [
        "且慢",
        "产品规划",
        "AI 小顾",
        "顾问工作台",
        "AI 开放平台",
        "投顾服务",
        "HTML"
      ]
    },
    {
      id: "qieman-advisory-service-framework-2026-11-26",
      "groupId": "product-planning",
      "title": "且慢如何规模化交付持续投顾服务｜2027 产品战略框架",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-advisory-service-framework-2026-11-26/",
      "preview": "qieman-advisory-service-framework-2026-11-26.svg",
      "pinned": false,
      "position": -7,
      "createdAt": "2026-11-26T16:06:08.185Z",
      "source": "按客户服务和专业方法复用两条闭环，梳理小顾升级、App、顾问工作台、实验室与开放平台之间的分工。用教育金和账户月报说明 L3 项目的验证范围与投入顺序。",
      "access": "production",
      "workType": "product-planning",
      "tags": [
        "产品规划",
        "持续投顾服务",
        "AI 小顾",
        "顾问工作台",
        "盈米 AI 实验室",
        "AI 开放平台",
        "L3",
        "HTML"
      ]
    },
    {
      id: "xiaogu-l3-service-diagrams-2026-11-26",
      "groupId": "xiaogu",
      "title": "AI 小顾 L3 主动服务｜业务闭环、教育金规划与账户月报",
      "url": "https://clairku.github.io/clair-ai-studio/reports/xiaogu-l3-service-diagrams-2026-11-26/",
      "preview": "xiaogu-l3-service-diagrams-2026-11-26.svg",
      "pinned": false,
      "position": -6,
      "createdAt": "2026-11-26T15:32:00.000Z",
      "source": "按 11.11 产品方案、项目申报表与交互原型重绘。含主动介入与停止规则、千问教育金规划的跨端续接、月报解读后的首页变化，以及 3 张高清 PNG 导出。",
      "access": "production",
      "workType": "reporting",
      "tags": [
        "AI 小顾",
        "L3",
        "主动服务",
        "千问",
        "教育金",
        "账户月报",
        "汇报材料",
        "HTML"
      ]
    },
    {
      id: "qieman-2027-product-plan-2026-11-26",
      "groupId": "product-planning",
      "title": "2027 且慢产品规划｜高客与顾问服务 · AI 生态",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-2027-product-plan-2026-11-26/",
      "preview": "qieman-2027-product-plan-2026-11-26.svg",
      "pinned": false,
      "position": -6,
      "createdAt": "2026-11-26T15:21:00Z",
      "modifiedAt": "2026-11-26T15:21:00Z",
      "source": "年度产品规划。正文在浏览器中使用专属阅读链接打开，支持按产品线与季度查阅。",
      "access": "production",
      "workType": "product-planning",
      "tags": [
        "产品规划",
        "且慢",
        "经营汇报",
        "加密报告",
        "HTML"
      ]
    },
    {
      id: "qas-advisor-workbench-90s-film-script-2026-11-25",
      groupId: "advisor-workbench",
      title: "且慢顾问工作台 QAS｜90秒产品短片《把时间还给客户》分镜脚本（五幕13镜 · 旁白稿 · 录屏清单 · 视觉合规规范）",
      url: "https://clairku.github.io/clair-ai-studio/reports/qas-advisor-workbench-90s-film-script-2026-11-25/",
      preview: "qas-advisor-workbench-90s-film-script-2026-11-25.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-25T16:50:00+08:00",
      source: "依据飞书文档《且慢顾问工作台 Demo 内容》重组为 90 秒短片拍摄脚本：五幕结构（痛点共鸣 22s / 产品登场 13s / 新客承接 22s / 老客跟进 22s / 升华收束 11s）共 13 个分镜，每镜含时间码、画面类型、屏幕大字、旁白与音效；完整旁白约 420 字可一键复制；附包装动画与 QAS 脱敏录屏素材清单、浅蓝云视觉包装规范与全程合规条要求，配 4 张 AI 关键帧概念图；页面内产品界面均为示意线框，客户与数据均为虚拟演示",
      access: "production",
      workType: "product-demo",
      tags: ["且慢", "投顾工作台", "QAS", "短片脚本", "分镜", "旁白", "产品Demo", "AI-Native", "新客承接", "老客跟进", "客户360", "合规", "HTML", "生产"],
    },
    {
      id: "vip-advisor-two-scenarios-2026-11-25",
      groupId: "advisor-workbench",
      title: "VIP 顾问工作台｜规划交付与主动服务两大场景",
      url: "https://clairku.github.io/clair-ai-studio/reports/vip-advisor-two-scenarios-2026-11-25/",
      preview: "vip-advisor-two-scenarios-2026-11-25.svg",
      pinned: false,
      position: -5,
      createdAt: "2026-11-25T08:45:07.165848Z",
      modifiedAt: "2026-11-25T08:45:07.165848Z",
      source: "基于已归档 VIP 流程蓝图与顾问报告培训资料，设计目标变化后的规划交付、事件驱动的主动服务两条作业链；含现状断点、工作台自动化步骤、顾问决定点、交互演示、存量系统映射与试点指标。客户、金额及效果目标为演示或设计假设，生产接入待验收。",
      access: "production",
      workType: "product-planning",
      tags: [
        "VIP",
        "顾问工作台",
        "财务规划",
        "主动服务",
        "SOP",
        "服务闭环",
        "交互演示",
        "HTML"
      ]
    },
    {
      id: "global-tamp-business-model-landscape-2026-11-25",
      "groupId": "advisor-workbench",
      "title": "海外 TAMP 全景分析｜商业模式、费率机制与竞争格局（平行研究）",
      "url": "https://clairku.github.io/clair-ai-studio/reports/global-tamp-business-model-landscape-2026-11-25/",
      "preview": "global-tamp-business-model-landscape-2026-11-25.svg",
      "pinned": false,
      "position": -4,
      "createdAt": "2026-11-25T06:40:50Z",
      "modifiedAt": "2026-11-25T06:40:50Z",
      "source": "公开资料研究｜美国 TAMP 五阵营格局、外包模式与费率经济学、并购时间线、六大趋势与国内启示；与同主题 26 平台全景研究互为补充。",
      "access": "production",
      "workType": "competitive-research",
      "tags": [
        "调研",
        "投顾工作台",
        "TAMP",
        "商业模式",
        "HTML"
      ]
    },
    {
      id: "presentation-archive-2026-11-25",
      "groupId": "reporting",
      "title": "近年汇报与原始档案｜2020—2026",
      "url": "https://clairku.github.io/clair-ai-studio/reports/presentation-archive-2026-11-25/",
      "preview": "presentation-archive-2026-11-25.svg",
      "pinned": false,
      "position": -3,
      "createdAt": "2026-11-25T03:30:00Z",
      "modifiedAt": "2026-11-26T03:46:06.380953Z",
      "source": "107份文件已按年份与用途集中归档，99项汇报、109个文件版本，441条已定位资料与7条待补线索。原件直接下载、归档路径、版本关系与CSV导出已更新至2026.11.26；2份特殊旧格式保留原入口。",
      "access": "production",
      "workType": "reporting",
      "tags": [
        "汇报材料",
        "原始档案",
        "述职",
        "PPT",
        "年度复盘",
        "HTML"
      ]
    },
    {
      id: "global-tamp-advisor-workspace-2026-11-25",
      "groupId": "advisor-workbench",
      "title": "海外 TAMP 与顾问工作台｜26 个平台全景研究",
      "url": "https://clairku.github.io/clair-ai-studio/reports/global-tamp-advisor-workspace-2026-11-25/",
      "preview": "global-tamp-advisor-workspace-2026-11-25.svg",
      "pinned": false,
      "position": -2,
      "createdAt": "2026-11-25T02:49:28Z",
      "modifiedAt": "2026-11-25T02:49:28Z",
      "source": "公开资料研究｜26 个代表平台、54 份官方资料；定位、价值主张、产品特点、商业模式、AI 与且慢启发。",
      "access": "production",
      "workType": "competitive-research",
      "tags": [
        "调研",
        "投顾工作台",
        "TAMP",
        "AI",
        "HTML"
      ]
    },
    {
      id: "investment-planning-agent-prd-2026-11-25",
      "groupId": "advisor-workbench",
      "title": "投资规划 Agent · 产品需求精读版",
      "url": "https://chatgpt.com/library?file_id=libfile_fde3_f-d007424a3e088191b8740f5c5863a553_53fe03be9fa08191800413876a437a2d&account_id=personal",
      "preview": "investment-planning-agent-prd-2026-11-25.svg",
      "pinned": false,
      "position": -1,
      "createdAt": "2026-11-25T01:25:47.186Z",
      "modifiedAt": "2026-11-25T01:25:47.186Z",
      "source": "原页面的独立 HTML 副本，保留全文、图表、截图与目录导航；按原件账号权限打开。",
      "access": "account",
      "workType": "requirement-review",
      "tags": [
        "投资规划",
        "Agent",
        "产品需求",
        "HTML"
      ]
    },
    {
      id: "recent-reports-2026-11-24",
      "groupId": "reporting",
      "title": "最近报告汇总｜11月17—24日 · 35项材料",
      "url": "https://clairku.github.io/clair-ai-studio/reports/recent-reports-2026-11-24/",
      "preview": "recent-reports-2026-11-24.svg",
      "pinned": false,
      "position": 0,
      "createdAt": "2026-11-24T10:21:42.916Z",
      "modifiedAt": "2026-11-24T10:21:42.916Z",
      "source": "35份报告全部提供完整HTML阅读，22份原件已转成独立网页；10份配套材料同时提供HTML。保留现有较新版本、分类与私密访问。",
      "access": "production",
      "workType": "reporting",
      "tags": [
        "近期报告",
        "年度规划",
        "产品转型",
        "复盘",
        "AI",
        "汇总"
      ]
    },
    {
      id: "pm-ecology-2026-11-24",
      "groupId": "product-planning",
      "title": "产品经理，下一站｜AI生态位与且慢转型",
      "url": "https://clairku.github.io/clair-ai-studio/reports/pm-ecology-2026-11-24/",
      "preview": "pm-ecology-2026-11-24.svg",
      "pinned": false,
      "position": 1,
      "createdAt": "2026-11-24T08:29:42.413969+00:00",
      "modifiedAt": "2026-11-24T08:29:42.413969+00:00",
      "source": "完整报告：15个章节、23条来源，含生态位、且慢转型、90天计划与管理层汇报稿。独立加密阅读；研究截至2026.11.24，2026.11.25发布。",
      "access": "production",
      "workType": "reporting",
      "tags": [
        "且慢产品与客户体验",
        "产品转型",
        "完整报告",
        "近期报告",
        "HTML"
      ]
    },
    {
      id: "qieman-2027-product-strategy-2026-11-23",
      "groupId": "product-planning",
      "title": "且慢2027产品规划｜客户、顾问、AI与增长",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-2027-product-strategy-2026-11-23/",
      "preview": "qieman-2027-product-strategy-2026-11-23.svg",
      "pinned": false,
      "position": 2,
      "createdAt": "2026-11-23T10:12:04.328993+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "客户端、顾问端、AI与增长的年度规划原稿。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "product-planning",
      "tags": [
        "且慢产品与客户体验",
        "独立 HTML",
        "2027"
      ]
    },
    {
      id: "qieman-2027-advisory-ai-plan-2026-11-23",
      "groupId": "product-planning",
      "title": "2027投顾业务与AI产品｜可视化规划",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-2027-advisory-ai-plan-2026-11-23/",
      "preview": "qieman-2027-advisory-ai-plan-2026-11-23.svg",
      "pinned": false,
      "position": 3,
      "createdAt": "2026-11-23T06:39:32.979220+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "投顾业务与AI产品形态的可视化规划原稿。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "product-planning",
      "tags": [
        "且慢产品与客户体验",
        "独立 HTML",
        "2027"
      ]
    },
    {
      id: "qieman-wealth-dossier-proposal-2026-11-23",
      "groupId": "product-planning",
      "title": "且慢财富档案｜年终礼物与持续服务提案",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-wealth-dossier-proposal-2026-11-23/",
      "preview": "qieman-wealth-dossier-proposal-2026-11-23.svg",
      "pinned": false,
      "position": 4,
      "createdAt": "2026-11-23T07:46:19.832658+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "个人财富档案、年终交付与持续服务产品提案。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "product-planning",
      "tags": [
        "且慢产品与客户体验",
        "独立 HTML",
        "近期报告"
      ]
    },
    {
      id: "qieman-2026-code-investment-review-2026-11-23",
      "groupId": "reporting",
      "title": "2026项目与代码投入复盘",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-2026-code-investment-review-2026-11-23/",
      "preview": "qieman-2026-code-investment-review-2026-11-23.svg",
      "pinned": false,
      "position": 5,
      "createdAt": "2026-11-23T06:34:12.911388+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "年度项目与代码投入的内部复盘原稿。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "data-analysis",
      "tags": [
        "战略经营与项目复盘",
        "独立 HTML",
        "近期报告"
      ]
    },
    {
      id: "qieman-2026-product-review-2026-11-23",
      "groupId": "reporting",
      "title": "2026产品投入与变化复盘",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-2026-product-review-2026-11-23/",
      "preview": "qieman-2026-product-review-2026-11-23.svg",
      "pinned": false,
      "position": 6,
      "createdAt": "2026-11-23T06:06:18.564970+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "年度产品投入、变化与调整方案的内部复盘原稿。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "reporting",
      "tags": [
        "战略经营与项目复盘",
        "独立 HTML",
        "近期报告"
      ]
    },
    {
      id: "qieman-2026-review-2027-development-2026-11-23",
      "groupId": "reporting",
      "title": "产品团队2026复盘与2027发展报告",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-2026-review-2027-development-2026-11-23/",
      "preview": "qieman-2026-review-2027-development-2026-11-23.svg",
      "pinned": false,
      "position": 7,
      "createdAt": "2026-11-23T05:34:06.997640+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "年度复盘、AI发展与组织建设的管理汇报材料。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "reporting",
      "tags": [
        "战略经营与项目复盘",
        "独立 HTML",
        "2027"
      ]
    },
    {
      id: "qieman-2027-product-execution-plan-2026-11-23",
      "groupId": "product-planning",
      "title": "产品团队2027规划与执行方案",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-2027-product-execution-plan-2026-11-23/",
      "preview": "qieman-2027-product-execution-plan-2026-11-23.svg",
      "pinned": false,
      "position": 8,
      "createdAt": "2026-11-23T04:48:38.236860+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "产品规划、团队效率、执行机制与客户体验方案。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "product-planning",
      "tags": [
        "且慢产品与客户体验",
        "独立 HTML",
        "2027"
      ]
    },
    {
      id: "clair-2027-product-team-plan-2026-11-20",
      "groupId": "reporting",
      "title": "Clair｜2027产品团队工作计划",
      "url": "https://clairku.github.io/clair-ai-studio/reports/clair-2027-product-team-plan-2026-11-20/",
      "preview": "clair-2027-product-team-plan-2026-11-20.svg",
      "pinned": false,
      "position": 9,
      "createdAt": "2026-11-20T10:18:23.313425+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "Clair的产品团队年度计划原稿。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "product-planning",
      "tags": [
        "战略经营与项目复盘",
        "独立 HTML",
        "2027"
      ]
    },
    {
      id: "qieman-team-capability-memo-2026-11-20",
      "groupId": "knowledge",
      "title": "2027产品团队组织能力改善备忘",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-team-capability-memo-2026-11-20/",
      "preview": "qieman-team-capability-memo-2026-11-20.svg",
      "pinned": false,
      "position": 10,
      "createdAt": "2026-11-20T09:54:26.616854+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "组织责任、关键岗位备份、培养与改善备忘文稿。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "reporting",
      "tags": [
        "组织能力与知识治理",
        "独立 HTML",
        "2027"
      ]
    },
    {
      id: "qieman-2027-team-work-plan-2026-11-20",
      "groupId": "product-planning",
      "title": "且慢产品团队2027年工作计划｜11月20日版",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-2027-team-work-plan-2026-11-20/",
      "preview": "qieman-2027-team-work-plan-2026-11-20.svg",
      "pinned": false,
      "position": 11,
      "createdAt": "2026-11-20T09:54:25.020615+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "11月20日年度计划讨论版，供不同版本对照。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "product-planning",
      "tags": [
        "且慢产品与客户体验",
        "独立 HTML",
        "2027"
      ]
    },
    {
      id: "yingmi-ai-capability-standalone-2026-11-20",
      "groupId": "ai-platform",
      "title": "盈米AI能力清单｜独立快照版",
      "url": "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-capability-standalone-2026-11-20/",
      "preview": "yingmi-ai-capability-standalone-2026-11-20.svg",
      "pinned": false,
      "position": 12,
      "createdAt": "2026-11-20T07:47:56.390764+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "独立HTML能力目录快照，与持续维护的在线目录并存。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "product-demo",
      "tags": [
        "AI 开放平台与生态",
        "独立 HTML",
        "近期报告"
      ]
    },
    {
      id: "dong-dezhi-investment-notes-2026-11-19",
      "groupId": "research",
      "title": "董德志投资交易笔记｜可视化阅读",
      "url": "https://clairku.github.io/clair-ai-studio/reports/dong-dezhi-investment-notes-2026-11-19/",
      "preview": "dong-dezhi-investment-notes-2026-11-19.svg",
      "pinned": false,
      "position": 13,
      "createdAt": "2026-11-19T07:41:15.644573+00:00",
      "modifiedAt": "2026-11-19T07:41:15.644573+00:00",
      "source": "投资交易笔记的可视化原创导读与交互阅读；原稿不含原书全文。 公开资料研究在线版，保留原稿时点与证据边界。",
      "access": "production",
      "workType": "investment-research",
      "tags": [
        "投研与资产配置",
        "HTML",
        "近期报告"
      ]
    },
    {
      id: "r9aihub-product-review-2026-11-19",
      "groupId": "ai-workbench",
      "title": "R9 AI Hub｜产品研究与功能测评",
      "url": "https://clairku.github.io/clair-ai-studio/reports/r9aihub-product-review-2026-11-19/",
      "preview": "r9aihub-product-review-2026-11-19.svg",
      "pinned": false,
      "position": 14,
      "createdAt": "2026-11-19T06:59:36.357636+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "R9产品研究、功能测评与证据索引原稿。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "competitive-research",
      "tags": [
        "AI 生产力与工作台",
        "独立 HTML",
        "近期报告"
      ]
    },
    {
      id: "recent-task-closeout-snapshot-2026-11-19",
      "groupId": "reporting",
      "title": "近期任务收尾清单｜11月19日历史快照",
      "url": "https://clairku.github.io/clair-ai-studio/reports/recent-task-closeout-snapshot-2026-11-19/",
      "preview": "recent-task-closeout-snapshot-2026-11-19.svg",
      "pinned": false,
      "position": 15,
      "createdAt": "2026-11-19T05:39:27.067244+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "11月19日任务状态历史快照。发布连接已于11月24日恢复，其余状态未在本轮重查。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "reporting",
      "tags": [
        "战略经营与项目复盘",
        "独立 HTML",
        "近期报告"
      ]
    },
    {
      id: "yingmi-ai-build-report-2026-11-19",
      "groupId": "ai-platform",
      "title": "盈米AI建设报告｜规模、深度与业务落地",
      "url": "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-build-report-2026-11-19/",
      "preview": "yingmi-ai-build-report-2026-11-19.svg",
      "pinned": false,
      "position": 16,
      "createdAt": "2026-11-19T03:12:14.434417+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "盈米AI建设、业务应用与证据索引的完整报告。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "reporting",
      "tags": [
        "AI 开放平台与生态",
        "独立 HTML",
        "近期报告"
      ]
    },
    {
      id: "advisor-qualifications-exams-2026-11-19",
      "groupId": "advisor-workbench",
      "title": "财富顾问证照与考试全景梳理",
      "url": "https://clairku.github.io/clair-ai-studio/reports/advisor-qualifications-exams-2026-11-19/",
      "preview": "advisor-qualifications-exams-2026-11-19.svg",
      "pinned": false,
      "position": 17,
      "createdAt": "2026-11-19T01:43:53.205237+00:00",
      "modifiedAt": "2026-11-19T01:59:15.332992+00:00",
      "source": "财富顾问考试、证照、岗位适用性与取证路径研究。 公开资料研究在线版，保留原稿时点与证据边界。",
      "access": "production",
      "workType": "investment-research",
      "tags": [
        "投顾工作台",
        "HTML",
        "近期报告"
      ]
    },
    {
      id: "qwen-app-deep-research-2026-11-18",
      "groupId": "ai-platform",
      "title": "千问App产品深度剖析与五份外部分析",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qwen-app-deep-research-2026-11-18/",
      "preview": "qwen-app-deep-research-2026-11-18.svg",
      "pinned": false,
      "position": 18,
      "createdAt": "2026-11-18T01:39:38.924549+00:00",
      "modifiedAt": "2026-11-18T01:39:38.924549+00:00",
      "source": "千问App定位、产品路线、生态与外部分析精读。 公开资料研究在线版，保留原稿时点与证据边界。",
      "access": "production",
      "workType": "competitive-research",
      "tags": [
        "AI 开放平台与生态",
        "HTML",
        "近期报告"
      ]
    },
    {
      id: "huatai-ai-research-2026-11-17",
      "groupId": "ai-platform",
      "title": "华泰证券AI能力全景调研",
      "url": "https://clairku.github.io/clair-ai-studio/reports/huatai-ai-research-2026-11-17/",
      "preview": "huatai-ai-research-2026-11-17.svg",
      "pinned": false,
      "position": 19,
      "createdAt": "2026-11-17T09:05:36.427068+00:00",
      "modifiedAt": "2026-11-17T09:05:36.427068+00:00",
      "source": "华泰证券AI能力、产品与开放生态研究。 公开资料研究在线版，保留原稿时点与证据边界。",
      "access": "production",
      "workType": "competitive-research",
      "tags": [
        "AI 开放平台与生态",
        "HTML",
        "近期报告"
      ]
    },
    {
      id: "strategy-dossier-2026-11-24",
      "groupId": "research",
      "title": "策略全档案｜模型持仓与全部调仓",
      "url": "https://clairku.github.io/clair-ai-studio/reports/strategy-dossier-2026-11-24/",
      "preview": "strategy-dossier-2026-11-24.svg",
      "pinned": false,
      "position": 20,
      "createdAt": "2026-11-24T05:29:46.590866+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "策略模型持仓、全部调仓与换手率口径的完整档案。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "investment-research",
      "tags": [
        "投研与资产配置",
        "独立 HTML",
        "近期报告"
      ]
    },
    {
      id: "strategy-api-history-audit-2026-11-18",
      "groupId": "ai-platform",
      "title": "策略接口上线与渠道隔离溯源",
      "url": "https://clairku.github.io/clair-ai-studio/reports/strategy-api-history-audit-2026-11-18/",
      "preview": "strategy-api-history-audit-2026-11-18.svg",
      "pinned": false,
      "position": 21,
      "createdAt": "2026-11-18T02:16:08.191904+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "策略接口上线、渠道隔离、变更过程与原始证据索引。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "governance-review",
      "tags": [
        "AI 开放平台与生态",
        "独立 HTML",
        "近期报告"
      ]
    },
    {
      id: "qwen-first-investor-personas-2026-11-18",
      "groupId": "growth-insights",
      "title": "千问新投用户三大画像｜深蓝汇报单页",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qwen-first-investor-personas-2026-11-18/",
      "preview": "qwen-first-investor-personas-2026-11-18.svg",
      "pinned": false,
      "position": 22,
      "createdAt": "2026-11-18T06:41:44.569742+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "千问新投用户画像与转化分析的深蓝汇报单页。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "data-analysis",
      "tags": [
        "用户增长与数据洞察",
        "独立 HTML",
        "近期报告"
      ]
    },
    {
      id: "qieman-xiaogu-qwen-a2a-deck-2026-11-18",
      "groupId": "xiaogu",
      "title": "且慢AI小顾与千问A2A合作｜深蓝版PPT",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-xiaogu-qwen-a2a-deck-2026-11-18/",
      "preview": "qieman-xiaogu-qwen-a2a-deck-2026-11-18.svg",
      "pinned": false,
      "position": 23,
      "createdAt": "2026-11-18T05:55:14.143638+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "且慢AI小顾、能力输出与千问A2A合作的演示原稿。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "reporting",
      "tags": [
        "AI 产品与顾问服务",
        "独立 HTML",
        "近期报告"
      ]
    },
    {
      id: "oap-strategy-groups-audit-2026-11-18",
      "groupId": "ai-platform",
      "title": "OAP策略分组授权核查｜网页重制版",
      "url": "https://clairku.github.io/clair-ai-studio/reports/oap-strategy-groups-audit-2026-11-18/",
      "preview": "oap-strategy-groups-audit-2026-11-18.svg",
      "pinned": false,
      "position": 24,
      "createdAt": "2026-11-18T01:44:38.386852+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "OAP策略分组授权配置核查的网页重制稿。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "governance-review",
      "tags": [
        "AI 开放平台与生态",
        "独立 HTML",
        "近期报告"
      ]
    },
    {
      id: "qwen-cooperation-six-questions-2026-11-18",
      "groupId": "growth-insights",
      "title": "千问合作六问｜生产核查答复",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qwen-cooperation-six-questions-2026-11-18/",
      "preview": "qwen-cooperation-six-questions-2026-11-18.svg",
      "pinned": false,
      "position": 25,
      "createdAt": "2026-11-18T01:24:12.047874+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "千问合作六问的生产核查答复原稿。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "data-analysis",
      "tags": [
        "用户增长与数据洞察",
        "独立 HTML",
        "近期报告"
      ]
    },
    {
      id: "private-fund-single-page-series-2026-11-17",
      "groupId": "advisor-workbench",
      "title": "私募产品一页通｜财务规划同版系列",
      "url": "https://clairku.github.io/clair-ai-studio/reports/private-fund-single-page-series-2026-11-17/",
      "preview": "private-fund-single-page-series-2026-11-17.svg",
      "pinned": false,
      "position": 26,
      "createdAt": "2026-11-17T11:32:32.634058+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "财务规划同版私募产品一页通，附PDF系列与设计总览。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "product-demo",
      "tags": [
        "投顾工作台",
        "独立 HTML",
        "近期报告"
      ]
    },
    {
      id: "private-fund-product-pages-2026-11-17",
      "groupId": "advisor-workbench",
      "title": "私募产品页面｜九页主页面与完整信息",
      "url": "https://clairku.github.io/clair-ai-studio/reports/private-fund-product-pages-2026-11-17/",
      "preview": "private-fund-product-pages-2026-11-17.svg",
      "pinned": false,
      "position": 27,
      "createdAt": "2026-11-17T11:14:13.059596+00:00",
      "modifiedAt": "2026-11-25T03:00:00Z",
      "source": "私募产品交互预览，附九页主页面、完整信息及原稿对照。 完整独立HTML，保留私密访问。",
      "access": "production",
      "workType": "product-demo",
      "tags": [
        "投顾工作台",
        "独立 HTML",
        "近期报告"
      ]
    },
    {
      id: "pm-ai-transformation-2026-11-24",
      "groupId": "product-planning",
      "title": "AI时代产品团队的战略价值｜前沿研究与转型招聘策略",
      "url": "https://clairku.github.io/clair-ai-studio/reports/pm-ai-transformation-2026-11-24/",
      "preview": "pm-ai-transformation-2026-11-24.svg",
      "pinned": false,
      "position": 0,
      "createdAt": "2026-11-24T15:56:30+08:00",
      "modifiedAt": "2026-11-24T15:56:30+08:00",
      "source": "19项公开资料、15个前沿方向、15组带口径数据；含六项稀缺责任、盈米且慢三条主线、90天路径、分阶段招聘提案、投入演算及12页汇报提纲。观点、统计与建议区分，预览为文字封面。",
      "access": "production",
      "workType": "reporting",
      "tags": [
        "产品规划",
        "经营汇报",
        "AI",
        "产品经理",
        "组织能力",
        "招聘",
        "且慢",
        "HTML"
      ]
    },
    {
      id: "private-wealth-memory-2026-11-24",
      "groupId": "product-planning",
      "title": "且慢财富记忆｜真实账户私密版",
      "url": "https://clairku.github.io/clair-ai-studio/reports/private-wealth-memory-2026-11-24/",
      "preview": "private-wealth-memory-2026-11-24.svg",
      "pinned": false,
      "position": 0,
      "createdAt": "2026-11-24T12:00:00+08:00",
      "modifiedAt": "2026-11-24T12:00:00+08:00",
      "source": "真实账户的私人阶段稿：动态时间轴、三段已核对记忆、财富摘要和一封私人来信。正文独立加密；目录与预览不含客户信息，凭专属访问钥匙打开。完整流水与历史估值尚待补齐。",
      "access": "production",
      "workType": "product-planning",
      "tags": [
        "且慢",
        "财富档案",
        "财富记忆",
        "客户体验",
        "私人来信",
        "HTML"
      ]
    },
    {
      id: "qieman-companionship-wealth-memory-2026-11-23",
      "groupId": "product-planning",
      "title": "且慢陪伴写作｜一封信、财富档案与财富记忆",
      "url": "https://clairku.github.io/clair-ai-studio/reports/qieman-companionship-wealth-memory-2026-11-23/",
      "preview": "qieman-companionship-wealth-memory-2026-11-23.svg",
      "pinned": false,
      "position": 0,
      "createdAt": "2026-11-23T18:30:00+08:00",
      "source": "公开署名作品与可见读者回应研究；提炼林杰才、Iris、E大、郭志强与且慢团队的方法，附三组虚构客户的信、档案、记忆及可复用Skill。真实客户批量交付尚未接入。预览为文字封面。",
      "access": "production",
      "workType": "product-planning",
      "tags": [
        "且慢",
        "财富档案",
        "财富记忆",
        "陪伴",
        "客户体验",
        "Skills",
        "内容写作",
        "产品规划",
        "HTML"
      ]
    },
    {
      id: "r9-site-study-2026-11-19",
      "groupId": "ai-workbench",
      "title": "R9 AI Hub｜全站研读与交互复刻",
      "url": "https://r9-study-clair.clairku.chatgpt.site",
      "preview": "r9-site-study-2026-11-19.svg",
      "pinned": false,
      "position": 0,
      "createdAt": "2026-11-19",
      "modifiedAt": "2026-11-19",
      "source": "已归档130个主要功能区、126个接口契约、120项技能及全部360个仓库文件；含可搜索研究报告、原站前端复刻及83条正常HTTP响应。原始后台、模型密钥与独立智能体未取得，快照与实时服务明确区分。仅本人可访问。",
      "access": "production",
      "workType": "competitive-research",
      "tags": [
        "R9 AI Hub",
        "竞品研究",
        "投顾工作台",
        "Skills",
        "Agents",
        "数据接口",
        "前端复刻",
        "产品设计"
      ]
    },
    {
      id: "r9-full-results-2026-11-19",
      "groupId": "advisor-workbench",
      "title": "R9 AI Hub｜全站结果复刻",
      "url": "https://clairku.github.io/clair-ai-studio/reports/r9-full-results-2026-11-19/",
      "preview": "r9-full-results-2026-11-19.svg",
      "pinned": false,
      "position": 0,
      "createdAt": "2026-11-19",
      "modifiedAt": "2026-11-19",
      "source": "130个主模块、4个独立页面与146组成功数据请求。保留原站页面、图表、明细和任务图；打开模块即载入已保存示例。本地虚构客户示例、独立口令限制、接口超时与报错分别标注。",
      "access": "production",
      "workType": "product-demo",
      "tags": [
        "R9",
        "全站复刻",
        "投资顾问",
        "产品研究",
        "数据快照",
        "基金分析",
        "示例",
        "HTML"
      ]
    },
    {
      id: "product-team-pulse-2026-11-19",
      groupId: "ai-workbench",
      title: "产品团队管理 · PULSE",
      url: "https://clair-product-team.clairku.chatgpt.site",
      preview: "product-team-pulse-2026-11-19.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-19",
      modifiedAt: "2026-11-19",
      source: "每周填报、成员进展、项目状态、里程碑、风险问题与 BU 周报汇总。正式团队数据云端保存；示例空间与正式空间分离。当前为负责人私有应用，成员加入需登记登录邮箱并授予访问权限。线上部署已完成，自动浏览器验收受到访问拦截限制。",
      access: "production",
      workType: "product-demo",
      tags: ["产品团队","团队工作台","每周进展","项目管理","里程碑","风险跟进","BU周报","云端协作"],
    },
    {
      id: "yingmi-token-usage-2026-11-19",
      groupId: "ai-platform",
      title: "盈米 Token 用量｜多维交互报告",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-token-usage-2026-11-19/",
      preview: "yingmi-token-usage-2026-11-19.png",
      pinned: false,
      position: 0,
      createdAt: "2026-11-19",
      modifiedAt: "2026-11-19",
      source: "2026-11-19发布；数据核查于2026-11-18。支持场景、BU、调用平台、模型与云端/本地筛选，日周月、图形切换、明细、导入去重、归属映射和导出。近三年为查询范围，当前仅核实7日逐日总量及独立30日应用汇总；历史回填与自动同步尚未接通。",
      access: "production",
      workType: "data-analysis",
      tags: [
        "盈米AI",
        "Token",
        "用量统计",
        "BU",
        "场景分析",
        "调用平台",
        "模型",
        "云端与本地",
        "交互报告",
        "数据分析",
        "HTML"
      ]
    },
    {
      id: "qieman-money-planner-2026-11-19",
      groupId: "advisor-workbench",
      title: "且慢资金安排｜可计算、可保存的服务应用",
      url: "https://clairku.github.io/clair-ai-studio/apps/qieman-money-planner-2026-11-19/",
      preview: "qieman-money-planner-2026-11-19.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-19",
      modifiedAt: "2026-11-19",
      source: "可用手工录入服务：备用金与用款分隔、六类资产自填情景、教育养老目标年金测算、投资人/顾问双版、保存与重开、报告和备份导出。12项算法校验通过，本地浏览器验证计算、保存及重开。数据保存在本设备，未接账户、行情、交易或CRM。",
      access: "production",
      workType: "product-demo",
      tags: [
        "且慢",
        "可用应用",
        "资金安排",
        "目标规划",
        "理财顾问",
        "投资人",
        "HTML"
      ]
    },
    {
      id: "yingmi-qieman-casebook-2026-11-19",
      groupId: "advisor-workbench",
      title: "盈米×且慢案例库｜3个经典、5个优先应用",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-qieman-casebook-2026-11-19/",
      preview: "yingmi-qieman-casebook-2026-11-19.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-19",
      modifiedAt: "2026-11-19",
      source: "2026-11-19策划与资料复核。8类场景、16个投资人与顾问版本；3个经典主故事、5类优先应用。可按角色、场景/应用/工作台和平台切换，查看标准题设、复制演示指令、核对交付物与验收标准。优先级为产品判断；四平台适配为方案，非本轮上线或运行成效。",
      access: "production",
      workType: "product-planning",
      tags: [
        "且慢",
        "投顾工作台",
        "案例库",
        "投资人",
        "理财顾问",
        "豆包工作",
        "千问办公",
        "且慢实验室",
        "产品规划",
        "HTML"
      ]
    },
    {
      id: "qieman-strategy-catalog-2026-11-19",
      groupId: "research",
      title: "且慢策略清单与公开持仓｜248只策略",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-strategy-catalog-2026-11-19/",
      preview: "qieman-strategy-catalog-2026-11-19.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-19",
      modifiedAt: "2026-11-19",
      source: "2026-11-19复核；持仓快照2026-11-18。官网搜索发现248个唯一策略代码，主货架28只，241只公开单基金明细，230只比例完整；4,472条基金行＋1条现金行。可搜索、筛选、展开持仓、追溯来源并导出CSV。搜索可见范围不等于当前上架可售全集。",
      access: "production",
      workType: "investment-research",
      tags: ["且慢","策略清单","公开持仓","基金研究","官网搜索","248只","HTML"],
    },
    {
      id: "qieman-strategy-risk-2026-11-19",
      groupId: "research",
      title: "且慢策略风控复核｜集中度与换手",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-strategy-risk-2026-11-19/",
      preview: "qieman-strategy-risk-2026-11-19.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-19",
      modifiedAt: "2026-11-19",
      source: "2026-11-19复核；持仓快照2026-11-18。230只配置完整，20只触发非货币Top1/Top3观察线，5只主题基金配置超过50%。天马进取互联网基金配置按完整名称补正为88.16%。二八轮动近12个月模型单边幅度和129.57%，G2为61.22%；模型幅度不等于实际成交换手，观察线不代表监管或公司现行限额。",
      access: "production",
      workType: "investment-research",
      tags: ["且慢","风险复核","集中度","换手率","主题配置","再平衡","HTML"],
    },
    {
      id: "qieman-strategy-conformance-2026-11-19",
      groupId: "research",
      title: "且慢策略一致性核查｜持仓、调仓与投顾要求",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-strategy-conformance-2026-11-19/",
      preview: "qieman-strategy-conformance-2026-11-19.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-19",
      modifiedAt: "2026-11-19",
      source: "2026-11-19复核；持仓快照2026-11-18。确认1处公开协议交叉引用缺项，列出G2变更授权、点睛投资范围2项取证任务。31项超过20%的公开基金仓位均有货币或指数属性证据；不能直接定为违规。逐策略生效说明书0/248，现行内部制度与客户执行台账未取得；0项已证实策略违规代表尚未证实，不代表全部通过。",
      access: "production",
      workType: "governance-review",
      tags: ["且慢","一致性核查","策略说明书","投顾要求","合规","待取证","HTML"],
    },
    {
      id: "holdings-report-advisor-training-2026-11-12",
      groupId: "advisor-workbench",
      title: "持仓分析报告 · 顾问使用培训文档",
      url: "https://clairku.github.io/clair-ai-studio/reports/holdings-report-advisor-training-2026-11-12/",
      preview: "holdings-report-advisor-training-2026-11-12.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-12T14:00:00+08:00",
      source: "面向且慢投资顾问的持仓分析报告使用培训：一次性配好慧客通 skill，之后发一句话即可为客户生成持仓复盘报告；覆盖改结论、导出 PDF、常见问题排查与四个 Agent 工具差别。yingmi work 自带 skill 可跳过安装章。",
      access: "production",
      workType: "reporting",
      tags: ["投顾工作台", "持仓分析", "培训指南", "慧客通", "HTML", "生产"],
    },
    {
      id: "pension-y-a-fund-comparison-2026-11-12",
      groupId: "pension-planning",
      title: "且慢养老基金 Y/A 份额业绩与风险对比",
      url: "https://clairku.github.io/clair-ai-studio/reports/pension-y-a-fund-comparison-2026-11-12/",
      preview: "pension-y-a-fund-comparison-2026-11-12.png",
      pinned: false,
      position: 0,
      createdAt: "2026-11-12T09:50:00+08:00",
      modifiedAt: "2026-11-12T10:51:06+08:00",
      source: "且慢养老专区25只线上推荐Y份额＋本次补充2只Y份额，合计27只Y及27只关联A，共54份额；新增仅为本报告补充，未更改线上推荐。国寿安保稳荣混合Y/A（029393/004279）、富达任远保守养老目标一年持有混合(FOF)Y/A（027153/025325）。分类、风险、来源、份额均支持多选及交叉筛选；默认27只Y，可查看TDF/TRF、同风险、线上25只、本次补充、Y/A对应和首页6只。统一比较收益、年化波动率、最大回撤与修复，提供净值、回撤、风险收益图及CSV/Excel下载；保留净值时点、份额成立时间和区间不足提示，历史业绩不代表未来表现。",
      access: "production",
      workType: "investment-research",
      tags: ["养老", "个人养老金", "Y份额", "A份额", "基金研究", "多选筛选", "TDF", "TRF", "风险等级", "最大回撤", "本次补充", "HTML", "生产"],
    },
    {
      id: "yingmi-108-tool-prompts-2026-11-11",
      "groupId": "ai-platform",
      "title": "盈米108项能力 · 324问与实际验收",
      "url": "https://clairku.github.io/clair-ai-studio/reports/yingmi-108-tool-prompts-2026-11-11/",
      "preview": "yingmi-108-tool-prompts-2026-11-11.svg",
      "pinned": false,
      "position": 0,
      "createdAt": "2026-11-11T18:25:00+08:00",
      "source": "固定108项能力、324个完整场景提问，按工具整理输入输出、参数准备与模拟素材；逐题保留原题结果、修订复测及每周历史。最新实际测试日期与计数以报告为准，MCP、本地Skill、云端执行与平台原生验收分别标注。含官网与竞品案例参考，支持搜索、复制和离线查看。",
      "access": "production",
      workType: "product-demo",
      "tags": [
        "盈米AI",
        "108工具",
        "324问",
        "MCP",
        "Skills",
        "Agent",
        "豆包工作",
        "WorkBuddy",
        "千问办公",
        "引导提问",
        "场景案例",
        "模拟素材",
        "参数",
        "Excel",
        "HTML"
      ]
    },
    {
      id: "advisor-console-demo-2026-11-11",
      groupId: "advisor-workbench",
      title: "且慢顾问工作台｜机会雷达与物料检查演示",
      url: "https://clairku.github.io/clair-ai-studio/reports/advisor-console-demo-2026-11-11/",
      preview: "advisor-console-demo-2026-11-11.jpg",
      pinned: false,
      createdAt: "2026-11-11T17:45:00+08:00",
      source: "advisor-console 静态交互演示｜7 张机会卡覆盖策略状态、周期披露、客户行为、营销日历；支持筛选、行动剧本、复制任务指令、演示草稿编辑、红线词与风险提示初筛、人工演示复核及 TXT 导出。全部策略/公告/行为数据为虚构样本，未接真实监控、skill 执行或正式审批；不发送、不发布对客内容。",
      access: "production",
      workType: "product-demo",
      tags: ["且慢", "顾问工作台", "运营陪伴", "机会雷达", "合规初筛", "交互演示", "模拟数据"],
    },
    {
      id: "financial-advisor-100-questions-2026-11-11",
      "groupId": "ai-platform",
      "title": "金融投顾场景100个经典提问｜现有能力与服务交付",
      "url": "https://clairku.github.io/clair-ai-studio/reports/financial-advisor-100-questions-2026-11-11/",
      "preview": "financial-advisor-100-questions-2026-11-11.svg",
      "pinned": false,
      "position": 0,
      "createdAt": "2026-11-11T17:30:00+08:00",
      "source": "基于盈米与且慢现有公开能力及场景流程整理：10类场景各10问，12题优先演示。每题含需要准备的资料、对应能力与预期交付，支持搜索、分类、复制和CSV导出。全部为合成问题情境，不代表真实客户案例或逐题运行验收。涵盖家庭规划、教育养老、持仓穿透、基金及私募研究、策略比较、资产配置、定投、回撤、新高卖出、交易到账及顾问沟通。",
      "access": "production",
      workType: "product-demo",
      "tags": [
        "投顾场景",
        "经典100问",
        "盈米AI",
        "且慢",
        "客户提问",
        "能力映射",
        "顾问培训",
        "案例演示",
        "基金研究",
        "资产配置",
        "持有陪伴",
        "HTML",
        "生产"
      ]
    },
    {
      id: "rebalance-threshold-replay-2026-11-11",
      groupId: "product-planning",
      title: "定制方案偏离阈值逐日回放｜策略与账户平均中位数",
      url: "https://clairku.github.io/clair-ai-studio/reports/rebalance-threshold-replay-2026-11-11/",
      internalReportUrl: "https://ontology-dashboard.yingmi-inc.com/r/f7d026cb-ecd5-4959-a856-813fab64621b",
      internalReportLabel: "企业逐日回放 · 需盈米登录 · 待平台审核",
      preview: "rebalance-threshold-replay-2026-11-11.svg",
      source: "独立逐日回放看板：4%/5%/5.5%/6%并排，策略与账户分别展示平均、中位数及年度逐方案明细；标准持仓、实际历史执行与真实期初持仓受控实验分开标记。上一版汇总看板保留；内部结果与边界以企业看板为准。",
      createdAt: "2026-11-11T14:59:54+08:00",
      access: "production",
      workType: "data-analysis",
      tags: [
        "定制方案",
        "偏离阈值",
        "逐日回放",
        "平均中位数",
        "方案策略",
        "客户账户",
        "年度分析",
        "再平衡",
        "独立看板",
        "企业登录"
      ],
      pinned: false,
      position: 0
    },
    {
      id: "rebalance-threshold-decision-2026-11-11",
      groupId: "product-planning",
      title: "定制方案调仓频次与偏离阈值决策",
      url: "https://clairku.github.io/clair-ai-studio/reports/rebalance-threshold-decision-2026-11-11/",
      internalReportUrl: "https://ontology-dashboard.yingmi-inc.com/r/2b04c0d1-860c-47ed-9cd8-7533af6dd3b6",
      internalReportLabel: "企业看板 · 需盈米登录 · 尚待平台审核",
      preview: "rebalance-threshold-decision-2026-11-11.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-11T12:07:27+08:00",
      source: "年度模型调仓、CA实际执行与候选阈值静态筛选分层观察；真实统计与范围以盈米企业看板为准。企业报告正在核验，尚待平台审核；未完成路径回放验证。",
      access: "production",
      workType: "data-analysis",
      tags: [
        "定制方案",
        "调仓频次",
        "偏离阈值",
        "再平衡",
        "年度分析",
        "静态筛选",
        "模型调仓",
        "账户执行",
        "决策看板",
        "企业登录"
      ]
    },
    {
      id: "pension-fixed-income-plus-copy-classification-2026-11-10",
      groupId: "pension-planning",
      title: "固收＋文案与养老基金分类依据",
      url: "https://clairku.github.io/clair-ai-studio/reports/pension-fixed-income-plus-copy-classification-2026-11-10/",
      preview: "pension-fixed-income-plus-copy-classification-2026-11-10.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-10T17:00:00+08:00",
      source: "按养老产品页面撰写固收＋介绍；核验政策原文、天天基金、招商银行、嘉实、汇添富及养老理财先例，区分法定类别、投资策略与平台分组，提供互斥归类和上线规则。",
      access: "production",
      workType: "product-planning",
      tags: [
        "个人养老金",
        "固收+",
        "文案",
        "产品分类",
        "政策依据",
        "HTML"
      ]
    },
    {
      id: "pension-y-catalog-qieman-2026-11-10",
      groupId: "pension-planning",
      title: "个人养老金Y份额名录与且慢可售覆盖",
      url: "https://clairku.github.io/clair-ai-studio/reports/pension-y-catalog-qieman-2026-11-10/",
      preview: "pension-y-catalog-qieman-2026-11-10.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-10T15:40:16+08:00",
      source: "证监会截至2026年9月30日的349只个人养老金基金名录，结合2026年11月10日逐份额核验的且慢公开交易接口。区分Y份额属性、投资策略、可申购及未代销，单列26只新纳入固收加与4只到期转型FOF。普通含权固收加采用明确业务口径，不等于所有低权益养老目标基金。",
      access: "production",
      workType: "data-analysis",
      tags: [
        "个人养老金",
        "Y份额",
        "且慢",
        "固收+",
        "基金名录",
        "代销覆盖",
        "数据分析",
        "HTML"
      ]
    },
    {
      id: "yingmi-ai-capability-catalog-2026-11-10",
      groupId: "ai-platform",
      title: "盈米AI能力清单｜MCP、Skills与Agent",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-capability-catalog-2026-11-10/",
      preview: "yingmi-ai-capability-catalog-2026-11-10.jpg",
      pinned: false,
      position: 0,
      modifiedAt: "2026-11-27T10:39:23+08:00",
      createdAt: "2026-11-10T12:23:52+08:00",
      source: "收录 110 项 AI 能力，含 92 个 MCP、12 个 Skills 和 6 个 Agent。新增个人持仓分析、私募研究，可按 8 类业务、44 个子类检索并导出 Excel。",
      access: "production",
      workType: "ai-research",
      tags: [
        "盈米AI",
        "开放能力",
        "MCP",
        "Skills",
        "Agent",
        "业务场景",
        "接口清单",
        "HTML"
      ]
    },
    {
      id: "qiming-h2-product-review-2026-11-09",
      groupId: "reporting",
      title: "启明下半年产品进展分析",
      url: "https://clairku.github.io/clair-ai-studio/reports/qiming-h2-product-review-2026-11-09/",
      preview: "qiming-h2-product-review-2026-11-09.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-09T18:13:24+08:00",
      source: "内部研究报告；正文和来源以密文保存，在当前浏览器本地解密。专用解锁码单独提供。公开目录仅保留题名、日期和加密说明。",
      access: "production",
      workType: "reporting",
      tags: ["启明", "产品复盘", "2026下半年", "加密报告", "HTML"],
    },
    {
      id: "finance-101-20261109",
      groupId: "research",
      title: "钱的脾气，亲手试一试｜10个给小白的金融知识点",
      url: "https://clairku.github.io/clair-ai-studio/reports/finance-101-20261109/",
      preview: "finance-101-20261109.png",
      pinned: false,
      position: 0,
      createdAt: "2026-11-09T17:00:00+08:00",
      source: "原创投资者教育页面：用10个可操作的图解认识固收+、收益与风险、净值、利率、分散和流动性。交互数字均为教学假设，不代表产品历史业绩或收益预测。",
      access: "production",
      workType: "investment-research",
      tags: [
        "投资者教育",
        "固收+",
        "交互科普",
        "金融基础",
        "HTML"
      ]
    },
    {
      id: "yingmi-ai-partner-kit-2026-11-09",
      groupId: "ai-platform",
      title: "盈米 AI 能力与合作全景｜产品蓝图、客群方案与商务母版",
      url: "https://clairku.github.io/yingmi-ai-partner-kit/",
      relatedLinks: [{ label: "最新融合完整效果", url: "https://clairku.github.io/yingmi-ai-partner-kit/directions/k.html" }, { label: "I / J 聚焦方案对照", url: "https://clairku.github.io/yingmi-ai-partner-kit/directions/focus.html" }],
      preview: "yingmi-ai-partner-kit-2026-11-09.jpg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-09T14:50:00+08:00",
      source: "面向老板、外部C端业务条线、AI产品与科技平台、金融机构及顾问团队商户的长期商务母版。含总体产品蓝图、11项产品入口、18类客群方案表、13个带图场景、公开合作生态、竞品定位、商业模式、百炼公开价格、上手与合作指引。支持演示、筛选、用量估算、合作简报和表单维护导出；公开证据、模拟图与方案建议分别标注，内部项目和单客报价仅本地保留。",
      access: "production",
      workType: "reporting",
      tags: ["盈米", "且慢", "AI能力体系", "产品蓝图", "产品全景", "商务合作", "客群方案", "合作模式", "价格", "MCP", "Skills", "Agents", "金融机构", "顾问团队", "C端", "竞品对比", "可维护母版", "聚焦交互", "模块舞台", "角色导航", "融合完整稿", "能力引擎", "客群引导"],
    },
    {
      id: "qiqi-wechat-stickers-2026-11-08",
      groupId: "ai-workbench",
      title: "奇奇有话说｜微信静态＋动画表情包",
      url: "https://clairku.github.io/clair-ai-studio/reports/qiqi-wechat-stickers-2026-11-08/",
      preview: "qiqi-wechat-stickers-2026-11-08.png",
      pinned: false,
      position: 0,
      createdAt: "2026-11-08T19:30:00+08:00",
      source: "从最终定稿的奇奇婚礼圆贴延展为16个高频聊天表情，并新增16个语义化循环动画。静态版已修正哈哈哈尖牙和摸鱼中多余后脚；动画版保持无牙、四肢正确，并按点头、鞠躬、弹跳、来讯、呼吸等语义分别设计动作。公开页提供两套预览和已校验投稿包。微信商店正式上架仍需账号持有人完成实名认证、版权声明、重名校验与平台人工审核。",
      access: "production",
      workType: "ai-production",
      tags: ["奇奇", "微信表情", "表情包", "角色设计", "贴纸", "动态表情", "静态表情", "GIF", "AI 图像", "生产物料"],
    },
    {
      id: "qieman-advisor-studio-2026-11-08",
      groupId: "advisor-workbench",
      title: "且慢顾问工作台｜Qieman Advisor Studio",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-advisor-studio-2026-11-08/",
      preview: "qieman-advisor-studio-2026-11-08.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-08T19:00:00+08:00",
      source: "基于YingWork产品介绍、AI-Native投顾工作台V1.6/V2.0方案、V1.7概念原型、客户经营与投后报告工作流申报、V1.2体验评审及2026Q4财富管理AI竞品研究，形成可公开的目标态产品介绍。重点说明混合态产品型态、动态客户状态、Service Case、端到端Agent工作流、顾问责任边界与业务价值；概念原型和计划不等同于生产上线，未采用未经基线验证的提效数字。",
      access: "production",
      workType: "product-planning",
      tags: ["且慢", "投顾工作台", "Qieman Advisor Studio", "YingWork", "AI Native", "Agent", "Service Case", "顾问服务", "产品规划", "HTML"],
    },
    {
      id: "yingmi-platform-content-analysis-2026-11-06",
      groupId: "knowledge",
      title: "盈米科技平台与内容部：商业化逻辑与经营分析",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-platform-content-analysis-2026-11-06/",
      preview: "yingmi-platform-content-analysis-2026-11-06.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-06T13:33:56+08:00",
      source: "修订为TPC商业化经营视角：分析能力产品化、商务与交付协同、内容与客户经营，以及收入、回款和可复制交付的评价框架。公开页仅含公开产品背景与通用经营分析，未披露内部OKR、人员、客户项目、报价或未公开进度；明确更正此前分析范围。",
      access: "production",
      workType: "reporting",
      tags: ["盈米", "TPC", "科技平台与内容部", "科技商业化", "能力产品化", "商务交付", "内容经营", "客户经营", "修订版", "公开资料分析", "HTML"],
    },
    {
      id: "mcp-market-pricing-materials-2026-11-05",
      groupId: "ai-platform",
      title: "MCP 市场报价与历史材料汇总｜最新公开价与比较口径",
      url: "https://clairku.github.io/clair-ai-studio/reports/mcp-market-pricing-materials-2026-11-05/",
      preview: "mcp-market-pricing-materials-2026-11-05.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-05T12:46:29+08:00",
      source: "2026-11-05检索历史报价与对比材料，并核验iFinD、聚源、今日投资、Wind、Tushare等官方来源。完整原件本地交付；工作台仅发布公开资料、历史公开研究入口及计价口径。保留机构新商务报价未取得、终端/API/MCP授权不可混用等边界。",
      access: "production",
      workType: "reporting",
      tags: [
        "MCP",
        "报价",
        "定价",
        "市场对比",
        "iFinD",
        "聚源",
        "金融数据",
        "资料库",
        "HTML",
        "生产"
      ]
    },
    {
      id: "qieman-pension-111-guide-2026-11-05",
      groupId: "pension-planning",
      title: "且慢养老1+1+1｜账户、产品与规划说明",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-pension-111-guide-2026-11-05/",
      preview: "qieman-pension-111-guide-2026-11-05.svg",
      pinned: false,
      createdAt: "2026-11-05T11:44:42+08:00",
      source: "基于公开材料说明且慢养老1+1+1历史框架、三类账户与产品职责、养老规划及陪伴流程；同时标明2026年1+1公开口径与当前在售/入口尚需核验的边界。",
      access: "production",
      workType: "reporting",
      tags: ["且慢", "养老规划", "养老1+1+1", "账户体系", "产品匹配", "服务说明", "HTML", "生产"],
    },
    {
      id: "yingmi-doubao-advisor-cases-2026-11-05",
      groupId: "ai-platform",
      title: "盈米 × 豆包工作｜四大顾问场景与六个案例",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-doubao-advisor-cases-2026-11-05/",
      preview: "yingmi-doubao-advisor-cases-2026-11-05.png",
      pinned: false,
      position: 0,
      createdAt: "2026-11-05T11:45:53+08:00",
      source: "四类顾问场景、六个模拟体验任务；展示实际输入、图文输出及仍需复核的事项。",
      access: "production",
      workType: "product-demo",
      tags: ["盈米","豆包工作","理财顾问","案例","提示词","实测","HTML"],
    },
    {
      id: "qieman-pension-ai-materials-2026-11-05",
      groupId: "pension-planning",
      title: "且慢养老与 AI 养老投顾｜服务、推品、账户及公开材料汇编",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-pension-ai-materials-2026-11-05/",
      preview: "qieman-pension-ai-materials-2026-11-05.svg",
      pinned: false,
      createdAt: "2026-11-05T10:30:00+08:00",
      source: "公开来源核验至2026-11-05｜养老服务、需求理解、产品匹配与账户体系；分别标注2022账户发布框架、2026公开业务口径和通用AI家庭规划演示，附来源、日期及适用边界。",
      access: "production",
      workType: "reporting",
      tags: ["且慢", "养老规划", "AI 小顾", "客户理解", "个性化匹配", "公开资料", "HTML", "生产"],
    },
    {
      id: "yingmi-doubao-six-scenarios-2026-11-05",
      groupId: "ai-platform",
      title: "盈米 × 豆包工作｜六大顾问场景提示词与实测结果",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-doubao-six-scenarios-2026-11-05/",
      preview: "yingmi-doubao-six-scenarios-2026-11-05.jpg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-05T02:04:37+08:00",
      source: "六类顾问日常任务的提示词、实际调用结果与复核记录；逐项标注完成状态、数据日期与缺失项。",
      access: "production",
      workType: "product-demo",
      tags: ["盈米", "豆包工作", "盈米插件", "MCP", "Skills", "理财顾问", "六大场景", "提示词", "实测", "HTML"],
    },
    {
      id: "doubao-yingmi-holdings-communication-2026-11-05",
      groupId: "ai-platform",
      title: "豆包工作 × 盈米｜客户持仓诊断与沟通材料生成",
      url: "https://clairku.github.io/clair-ai-studio/reports/doubao-yingmi-holdings-communication-2026-11-05/",
      preview: "doubao-yingmi-holdings-communication-2026-11-05.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-05T00:00:00+08:00",
      source: "产品场景设计：六步流程、三档数据完整度、四类沟通材料、连接器与Skill分工及首版验收。合成示例；非插件上线或客户诊断结果。",
      access: "production",
      workType: "product-planning",
      tags: [
        "豆包工作",
        "盈米插件",
        "持仓诊断",
        "投顾沟通",
        "连接器",
        "Skills",
        "产品规划",
        "HTML"
      ]
    },
    {
      id: "yingmi-mcp-usage-evidence-2026-11-04",
      groupId: "growth-insights",
      title: "盈米自有MCP｜累计、近月与峰月调用证据",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-mcp-usage-evidence-2026-11-04/",
      preview: "yingmi-mcp-usage-evidence-2026-11-04.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-04T17:00:00+08:00",
      source: "生产只读日志与源码核验：MCP/API成功调用、已记录请求、内部外部保守归属，分列小顾与其他自有服务并排除已证重复链路。非全部公司服务完整审计。",
      access: "production",
      workType: "data-analysis",
      tags: ["盈米MCP", "小顾MCP", "公司自有MCP", "调用量", "内部外部", "峰值月", "豆包工作", "案例申报", "数据证据", "HTML"],
    },
    {
      id: "qieman-independent-blueprint-designs-2026-11-04",
      groupId: "advisor-workbench",
      title: "且慢蓝图｜Claude与Kimi四张独立原稿",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-independent-blueprint-designs-2026-11-04/",
      preview: "qieman-independent-blueprint-designs-2026-11-04.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-04T15:01:43+08:00",
      source: "用户指定Claude与Kimi各自独立创作两张且慢总产品蓝图。现已收到Claude两稿与Kimi Work两稿，保留四张原始SVG、设计说明、来源披露及高清PNG，供直接比较。",
      access: "production",
      workType: "product-planning",
      tags: ["且慢", "蓝图", "Kimi", "独立原稿", "方案对比", "Lodestar", "AI小顾4.0", "L3", "共同内核", "服务接续", "SVG", "PNG", "Claude", "四稿对比"],
    },
    {
      id: "qieman-product-master-blueprint-2026-11-04",
      groupId: "advisor-workbench",
      title: "且慢总产品蓝图｜宣导一页版",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-product-master-blueprint-2026-11-04/",
      preview: "qieman-product-master-blueprint-2026-11-04.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-04T11:30:00+08:00",
      source: "一页收敛客户价值、产品定位、四项共用能力与L3/Lodestar/小顾4.0升级关系。流程、对象、AI供给和建设路线作为默认收起的附图；附一分钟讲解稿、可编辑SVG及6400px PNG。目标规划，非全部已上线能力。",
      access: "production",
      workType: "product-planning",
      tags: ["且慢", "总产品蓝图", "宣导一页版", "客户价值", "产品定位", "共用能力", "L3", "Lodestar", "AI小顾4.0", "YINGWORK", "慧客通", "SCRM", "升级主线", "SVG", "PNG"],
    },
    {
      id: "qieman-product-blueprint-industry-2026-11-04",
      groupId: "advisor-workbench",
      title: "且慢产品蓝图｜行业研究与六张附图",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-product-blueprint-industry-2026-11-04/",
      preview: "qieman-product-blueprint-industry-2026-11-04.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-04T10:00:00+08:00",
      source: "行业原件研究与六张详细视图，作为宣导主图的附图和设计依据；主宣导入口更新为总产品蓝图一页版。",
      access: "production",
      workType: "product-planning",
      tags: ["且慢", "行业研究", "产品蓝图", "Lodestar", "AI小顾4.0", "L3", "YINGWORK", "慧客通", "SCRM", "客户台账", "服务包", "AI底座", "共建", "六图", "SVG", "PNG"],
    },
    {
      id: "yingmi-ontology-model-audit-2026-11-04",
      groupId: "knowledge",
      title: "盈米本体的真实增量：轻量业务模型、运行方式与证据边界",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-ontology-model-audit-2026-11-04/",
      preview: "yingmi-ontology-model-audit-2026-11-04.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-04T10:46:55+08:00",
      source: "当前只读取证确认已有版本化、文档化的轻量共享业务模型，并有沿概念、关系与配方阅读复用的采用路径；运行核心仍是 Agent 自主编排。强制语义层、独立应用同版本采用及公平量化增量未证实。",
      access: "production",
      workType: "governance-review",
      tags: ["盈米本体", "业务建模", "知识治理", "Agent", "证据核查"],
    },
    {
      id: "ai-commercialization-candidate-review-2026-11-04",
      groupId: "knowledge",
      title: "AI 商业化运营｜产品化与盈利能力评估（匿名版）",
      url: "https://clairku.github.io/clair-ai-studio/reports/ai-commercialization-candidate-review-2026-11-04/",
      preview: "ai-commercialization-candidate-review-2026-11-04.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-04T00:00:00+08:00",
      source: "匿名岗位能力评估：区分商业产品化、盈利验证与增长运营，提供证据矩阵、面试追问和统一实操题。仅依据简历自述形成面试假设，不代表经历已核验或录用结论；可识别履历及完整评估保留本地。",
      access: "production",
      workType: "reporting",
      tags: ["AI商业化", "产品化", "盈利能力", "招聘", "能力评估", "匿名", "面试验证", "HTML"],
    },
    {
      id: "qieman-product-relationship-map-2026-11-04",
      groupId: "advisor-workbench",
      title: "且慢总产品关系图｜宣导主图与附图",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-product-relationship-map-2026-11-04/",
      preview: "qieman-product-relationship-map-2026-11-04-master.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-04T00:00:00+08:00",
      source: "原关系图入口收敛为一张宣导总产品蓝图：客户价值、角色产品、共用能力及L3到Lodestar/小顾4.0的资产供给关系；详细流程与技术供给收为附图。",
      access: "production",
      workType: "product-planning",
      tags: ["且慢", "总关系图", "宣导", "Lodestar", "AI小顾4.0", "YINGWORK", "慧客通", "SCRM", "L3", "共用能力", "AI基座", "平台供给", "已有升级新建共建", "SVG", "PNG"],
    },
    {
      id: "qieman-business-product-blueprint-2026-11-03",
      groupId: "advisor-workbench",
      title: "且慢业务重塑｜详细规划与工作包",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-business-product-blueprint-2026-11-03/",
      preview: "qieman-business-product-blueprint-2026-11-03-master.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-03T14:00:00+08:00",
      source: "总产品蓝图的详细规划附录；主宣导请看一页总产品蓝图。保留能力供给、共建分工、工作包和验收等详细内容。",
      access: "production",
      workType: "product-planning",
      tags: ["且慢", "Lodestar", "AI小顾4.0", "YINGWORK", "慧客通", "SCRM", "L3", "总产品蓝图", "客户台账", "服务包", "AI底座", "平台供给", "共建分工", "规划讨论稿", "HTML"],
    },
    {
      id: "oap-key-oauth-summary-2026-11-02",
      groupId: "growth-insights",
      title: "OAP｜API Key 与 OAuth 累计申请、调用及月活",
      url: "https://clairku.github.io/clair-ai-studio/reports/oap-key-oauth-summary-2026-11-02/",
      preview: "oap-key-oauth-summary-2026-11-02.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-11-02T00:00:00+08:00",
      source: "生产只读聚合核验：分列 API Key 与 OAuth 的累计申请用户、累计调用及近30日活跃，按同一账户标识合并去重，并明确 OAuth 历史采集覆盖。",
      access: "production",
      workType: "data-analysis",
      tags: ["OAP", "API Key", "OAuth", "申请用户", "调用次数", "月活", "去重", "数据分析", "HTML", "生产"],
    },
    {
      id: "private-fund-mcp-guide-2026-10-30",
      groupId: "ai-platform",
      title: "私募数据 MCP 一页通｜能力与接入验证",
      url: "https://clairku.github.io/clair-ai-studio/reports/private-fund-mcp-guide-2026-10-30/",
      preview: "private-fund-mcp-guide-2026-10-30.png",
      pinned: false,
      position: 0,
      createdAt: "2026-10-30T15:21:41+08:00",
      source: "2026-10-30 Codex 接入核验：已取得六个私募工具的真实参数说明；当前 Vesta 与 STARGATE 可见工具列表均未暴露私募工具，实际调用返回工具不存在，文档路由返回404。五个案例为按真实参数设计的待执行场景，0/5业务案例跑通，无真实私募查询结果。",
      access: "production",
      workType: "governance-review",
      tags: ["STARGATE", "私募", "MCP", "Codex", "接入验证", "参数说明", "待执行场景", "HTML", "生产"],
    },
    {
      id: "stargate-operations-dashboard-2026-10-30",
      groupId: "growth-insights",
      title: "STARGATE｜开放平台运营动态报告",
      url: "https://clairku.github.io/clair-ai-studio/reports/stargate-operations-dashboard-2026-10-30/",
      preview: "stargate-operations-dashboard-2026-10-30.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-10-30T00:00:00+08:00",
      source: "依据 QMRD-47383 扩展开放平台看板，提供指标口径、趋势、平台与复用分析，并连接盈米本体动态刷新。",
      access: "production",
      workType: "data-analysis",
      tags: ["STARGATE", "OAP", "运营看板", "动态报告", "数据分析", "本体", "HTML", "生产"],
    },
    {
      id: "kimi-yingmi-financial-research-2026-10-30",
      groupId: "ai-platform",
      title: "Kimi 为什么还要盈米｜具体合作切口与谈法",
      url: "https://clairku.github.io/clair-ai-studio/reports/kimi-yingmi-financial-research-2026-10-30/",
      preview: "kimi-yingmi-financial-research-2026-10-30.png",
      pinned: false,
      position: 0,
      createdAt: "2026-10-30T14:20:00+08:00",
      source: "V2具体合作判断：普通基金比较降为兼容演示，主推金融产物业务内容检查与获准机构项目；列明现成接口、待适配部分、六个未运行合成样例、十日对照与十五分钟谈法，纠正中信建投样本披露。无既成合作或成效承诺。",
      access: "production",
      workType: "reporting",
      tags: ["Kimi", "月之暗面", "盈米基金", "金融AI", "MCP", "合作研究", "HTML", "生产"],
    },
    {
      id: "qieman-ai-xiaogu-intro-2026-10-30",
      groupId: "xiaogu",
      title: "且慢 AI 小顾｜产品介绍页",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-ai-xiaogu-intro-2026-10-30/",
      preview: "qieman-ai-xiaogu-intro-2026-10-30.png",
      pinned: false,
      position: 0,
      createdAt: "2026-10-30T11:18:05+08:00",
      source: "六项能力特点＋三个六条消息的完整案例＋资金规划、账户诊断、月度复盘三张可放大下载效果图；另含注明2.0版本的官方真实界面与动态演示。依据公开资料整理，所有自编案例与效果图为设计示意，不接入真实账户，不构成个性化投资建议。",
      updatedAt: "2026-10-30",
      access: "production",
      workType: "product-planning",
      tags: ["AI 小顾", "且慢", "产品介绍", "M1 Advisor", "长期记忆", "主动服务", "HTML", "生产"],
    },
    {
      id: "yingmi-tamp-content-study-2026-10-30",
      groupId: "research",
      title: "盈米TAMP投顾助手研究：公开样本与投资理念",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-tamp-content-study-2026-10-30/",
      preview: "yingmi-tamp-content-study-2026-10-30.png",
      pinned: false,
      position: 0,
      createdAt: "2026-10-30T10:33:13+08:00",
      source: "公开样本，非公众号全量；41篇相关正文、质量与选题分析、10条投资理念，阅读互动/转化未核实。目标号文章归属尚未确认，不将相关机构文章当作该公众号全集。",
      access: "production",
      workType: "investment-research",
      tags: ["盈米TAMP", "公众号", "公开样本", "内容质量", "选题", "投资理念", "HTML", "生产"],
    },
    {
      id: "fund-risk-score-rules-2026-10-30",
      groupId: "ai-platform",
      title: "基金风险分与100只权益样本",
      url: "https://clairku.github.io/clair-ai-studio/reports/fund-risk-score-rules-2026-10-30/",
      preview: "fund-risk-score-rules-2026-10-30-sample100.png",
      pinned: false,
      position: 0,
      createdAt: "2026-10-30T10:00:00+08:00",
      source: "固定100只权益倾向样本聚合：四层各25，100/100有效，评分日2026-09-30、查询2026-10-30｜60只>100、7只>200；逐只分数均值不是等权组合风险，目的性且偏大规模/ETF联接选样不代表全市场；公开仅含聚合分布、四层统计、CSV与方法，内部/个体资料留私有，冻结原字节未独立核验。",
      access: "production",
      workType: "governance-review",
      tags: ["基金风险", "100只样本", "权益倾向", "晨星", "MCP", "聚合分布", "统计口径", "公开方法", "HTML", "生产"],
      updatedAt: "2026-10-30",
    },
    {
      id: "sidi-yingmi-deep-research-2026-10-29",
      groupId: "ai-platform",
      title: "思迪 × 盈米｜能力边界、合作证据与增量价值",
      url: "https://clairku.github.io/clair-ai-studio/reports/sidi-yingmi-deep-research-2026-10-29/",
      preview: "sidi-yingmi-deep-research-2026-10-29.png",
      pinned: false,
      position: 0,
      createdAt: "2026-10-29T19:09:10+08:00",
      source: "2026-10-29公开来源深度调研｜核验思迪主体、资本与机构交付证据，区分公司产品主张、双方合作未知项和研究判断；对照盈米既有能力，提出可验证的系统接入、组件采购与试点方案。",
      access: "production",
      workType: "reporting",
      tags: ["思迪信息", "Thinkive", "盈米基金", "AI", "机构系统", "合作研究", "增量价值", "HTML", "生产"],
    },
    {
      id: "candidate-evaluator-2026-10-29",
      groupId: "ai-workbench",
      title: "Clair Select｜招聘工作台",
      url: "https://clair-select.pages.dev/",
      preview: "candidate-evaluator-2026-10-29.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-10-29T15:50:00+08:00",
      source: "独立云端招聘工作台：查看完整履历原件、面试评价与历史，随时上传并在线保存新履历。新材料分析状态据实显示。",
      access: "production",
      workType: "product-demo",
      tags: ["招聘", "候选人评价", "面试复盘", "AI", "加密报告", "HTML"],
    },
    {
      id: "ai-tools-yingmi-links-2026-10-28",
      groupId: "ai-workbench",
      title: "AI工具与盈米能力入口表｜详情直达与弹窗核验",
      url: "https://clairku.github.io/clair-ai-studio/reports/ai-tools-yingmi-links-2026-10-28/",
      preview: "ai-tools-yingmi-links-2026-10-28.png",
      pinned: false,
      position: 0,
      createdAt: "2026-10-28",
      source: "2026-10-29实开验证修订：保留原报告入口，按URL直接呈现详情或弹窗验收，另列广场、搜索、登录遮挡、错页与待验证结果；千问旧候选经用户登录实测详情失败，撤下推荐并保留记录；支持逐地址复制。只有可见证据确认的目标才标为直达成功，未完成验证与权限限制如实保留；不包含凭证、个人账号内容或本机私密路径。",
      access: "production",
      workType: "governance-review",
      tags: ["盈米基金", "AI工具", "MCP", "Skills", "Agent", "深度链接", "网页版", "广场", "搜索", "实开验证", "一键复制", "HTML", "生产"],
      updatedAt: "2026-10-29",
    },
    {
      id: "ai-wealth-interaction-deep-dive-2026-10-22",
      groupId: "xiaogu",
      title: "Origin、PortfolioPilot、蚂小财交互深研｜小顾落地方案与原型",
      url: "https://clairku.github.io/clair-ai-studio/reports/ai-wealth-interaction-deep-dive-2026-10-22/",
      preview: "ai-wealth-interaction-deep-dive-2026-10-22.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-10-22T14:15:00+08:00",
      source: "2026-10-22研究、2026-10-28恢复发布：45条公开来源、实际播放的PortfolioPilot示例账户录屏、Origin静态操作图及蚂小财历史界面研究；逐步拆入口、参数、草稿、纠错与任务状态。附小顾现况差距、P0/P1实施方案、可点击示意原型与30条待执行验收用例。未登录真实账户，Origin视频未成功播放，蚂小财新版完整生命周期待补证。",
      access: "production",
      workType: "reporting",
      tags: ["AI小顾", "Origin", "PortfolioPilot", "蚂小财", "交互研究", "任务状态", "可点击原型", "验收用例", "HTML", "生产"],
    },
    {
      id: "yingmi-ai-asset-atlas-2026-10-28",
      groupId: "ai-platform",
      title: "盈米 AI 资产图谱｜69项历史MCP、更新证据与治理清单",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-asset-atlas-2026-10-28/",
      preview: "yingmi-ai-asset-atlas-2026-10-28.png",
      pinned: false,
      position: 0,
      createdAt: "2026-10-28T16:00:00+08:00",
      source: "汇总8/3完整69项MCP历史目录、8/11工具审计、10月公开进展及15个分发接入面；支持搜索、分类、来源追溯与CSV导出。飞书原表当前记录与修改时间尚未读取，不能据此确认原表最新；官网目录、后台资产池与渠道入口分别计数。仅整理已公开的非敏感汇总。",
      access: "production",
      workType: "governance-review",
      tags: ["盈米", "OAP", "资产治理", "MCP", "Skills", "Agent", "工具目录", "证据", "HTML", "生产"],
    },
    {
      id: "yingmi-ccs-capability-audit-2026-10-28",
      groupId: "knowledge",
      title: "盈米CCS｜能力审计与升级路线",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-ccs-capability-audit-2026-10-28/",
      preview: "yingmi-ccs-capability-audit-2026-10-28.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-10-28T16:16:50+08:00",
      source: "内部能力基线、证据口径、独立官方行业参照与验证路线；指定文章的逐项对比仍待正文证据。正文独立加密。",
      access: "production",
      workType: "governance-review",
      tags: ["盈米", "CCS", "CSS", "合规审查", "能力审计", "规则", "多模态", "待补文章对比", "HTML", "生产"],
    },
    {
      id: "composer-predictions-deep-dive-2026-10-28",
      groupId: "ai-workbench",
      title: "ChatGPT追问引导｜Composer Predictions 设计与实现深挖",
      url: "https://clairku.github.io/clair-ai-studio/reports/composer-predictions-deep-dive-2026-10-28/",
      preview: "composer-predictions-deep-dive-2026-10-28.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-10-28T15:29:42+08:00",
      source: "2026-10-28官方资料与本机版本静态核验：解析输入框预测下一条用户指令的产品逻辑、触发与失效、上下文、接受草稿及可复用实现；区分官方事实、静态实现证据、推断和自建方案。附交互演示与来源。",
      access: "production",
      workType: "competitive-research",
      tags: ["ChatGPT", "Codex", "Composer Predictions", "追问引导", "交互设计", "AI产品", "实现方案", "调研", "HTML", "生产"],
    },
    {
      id: "feidi-yingmi-cooperation-value-2026-10-28",
      groupId: "ai-platform",
      title: "飞笛 × 盈米｜合作事实与独特价值",
      url: "https://clairku.github.io/clair-ai-studio/reports/feidi-yingmi-cooperation-value-2026-10-28/",
      preview: "feidi-yingmi-cooperation-value-2026-10-28.png",
      pinned: false,
      position: 0,
      createdAt: "2026-10-28T14:58:24+08:00",
      source: "2026-10-28公开来源核验｜区分历史产品使用、AI共创身份、联合活动与资本生态线索；分析飞笛对盈米已有投顾与AI能力的增量、重叠、可替代性及待验证收益。未发布内部资料或明细。",
      access: "production",
      workType: "reporting",
      tags: ["飞笛科技", "盈米基金", "AI", "财经数据", "客户经营", "合作研究", "独特价值", "HTML", "生产"],
    },
    {
      id: "yingmi-ai-capabilities-two-templates-2026-10-28",
      groupId: "ai-platform",
      title: "盈米 AI 能力全景｜光场 × 锋面 · 第二轮设计",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-capabilities-design-v2-2026-10-28/",
      preview: "yingmi-ai-capabilities-design-v2-2026-10-28.png",
      pinned: false,
      position: 0,
      createdAt: "2026-10-28T15:00:00+08:00",
      source: "第二轮全新视觉：光场品牌发布版采用亮白、钴蓝与定制立体概念主视觉；锋面编辑设计版采用橙红黑白、大字平面构成与章节节奏。保留12类场景、8项产品平台、5层底座、7条流程、数据口径和人工职责。OAP截至2026-10-01、小顾截至2026-09-01；展示修订不代表数据更新。对比页提供完整下载包与上一轮入口。",
      access: "production",
      workType: "reporting",
      tags: ["盈米基金", "AI能力体系", "第二轮设计", "光场", "锋面", "品牌发布", "编辑设计", "机构合作", "MCP", "Skills", "Agents", "HTML", "生产"],
    },
    {
      id: "wecom-ai-research-2026-10-28",
      groupId: "ai-workbench",
      title: "AI读取企微信息与文档：14条路线实查",
      url: "https://clairku.github.io/clair-ai-studio/reports/wecom-ai-research-2026-10-28/",
      preview: "wecom-ai-research-2026-10-28.png",
      pinned: false,
      position: 0,
      createdAt: "2026-10-28T12:00:00+08:00",
      source: "2026-10-28公开资料实查：比较官方CLI/MCP、智能机器人、会话内容存档、数据与智能专区、文档/微盘API、工作流及本地检索等14条路线；区分可读范围、授权条件、历史覆盖与证据等级，附原始来源。未接入或导出企业内部消息和文档。",
      access: "production",
      workType: "reporting",
      tags: ["企业微信", "企微", "AI", "MCP", "CLI", "文档检索", "会话存档", "知识库", "调研", "HTML", "生产"],
    },
    {
      id: "yingmi-ai-capabilities-2026-10-27",
      groupId: "ai-platform",
      title: "盈米基金 AI 能力全景｜全场景对外介绍 · 2026年10月",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-capabilities-2026-10-27/",
      preview: "yingmi-ai-capabilities-2026-10-27.png",
      pinned: true,
      createdAt: "2026-10-27T11:00:00+08:00",
      source: "结合用户提供的两份盈米AI实践原稿及13项公开来源重构｜12个客户、业务、工程与生态场景；5层共享技术底座；8项产品与平台；7条流程示意；组织协作与治理｜OAP公开数据截至10月1日，小顾截至9月1日｜已区分公开产品、企业内建实践与可共建场景，未公开原稿、内部链接和明细",
      access: "production",
      workType: "reporting",
      tags: ["盈米基金", "全场景", "AI能力体系", "技术底座", "客户服务", "投研", "内容运营", "服务质检", "合规", "AI研发", "运行治理", "组织协作", "MCP", "Skills", "Agents", "对外介绍", "HTML", "生产"],
    },
    {
      id: "hiring-review-2026-10-27",
      groupId: "knowledge",
      title: "招聘复盘与候选人履历意见",
      url: "https://clairku.github.io/clair-ai-studio/reports/hiring-review-2026-10-27/",
      preview: "hiring-review-2026-10-27.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-10-27T10:56:00+08:00",
      source: "两个岗位已确认。逐人履历初筛、面试追问与当前进展待核事项。正文独立加密，需专用口令查看。",
      access: "production",
      workType: "reporting",
      tags: ["招聘复盘", "履历评估", "面试建议", "加密报告", "HTML"],
    },
    {
      id: "ai-strategy-cockpit-2026-10-27",
      groupId: "ai-platform",
      title: "AI 业务增长驾驶舱",
      url: "https://clairku.github.io/clair-ai-studio/reports/ai-strategy-cockpit-2026-10-27/",
      preview: "ai-strategy-cockpit-2026-10-27.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-10-27T09:54:54+08:00",
      source: "以业务数据和上线以来的用户增长为核心的交互驾驶舱。整合 OAP、千问、豆包三源聚合快照，支持日周月趋势、关键阶段与里程碑聚焦、事件维护、用户数据编辑及汇报编排。真实聚合快照与示意模块分别标识；正文使用既有共享访问凭证加密，未公开受限数据明文。",
      access: "production",
      workType: "product-planning",
      tags: ["AI 战略", "AI 平台", "驾驶舱", "产品规划", "项目进展", "事件维护", "整体时间表", "汇报编排", "用户成效", "能力体系", "生态合作", "交互原型", "演示数据", "HTML", "业务数据", "用户增长", "上线以来", "关键里程碑", "真实聚合快照", "密文保护"]
    },
    {
      id: "oap-oauth-dashboard-2026-10-26",
      groupId: "growth-insights",
      title: "OAP用户全景｜含OAuth",
      url: "https://clairku.github.io/clair-ai-studio/reports/oap-oauth-dashboard-2026-10-26/",
      preview: "oap-oauth-dashboard-2026-10-26.png",
      pinned: false,
      position: 0,
      createdAt: "2026-10-26T14:30:00+08:00",
      source: "2026-10-26 14:30 生产只读聚合快照｜Key绑定去重用户与外部且慢交互OAuth授权覆盖合并去重，展示OAuth累计与当前有效、交集及补充覆盖｜保留已记录Key使用与活跃并明确OAuth日志缺口，合并使用指标待补齐；授权不等同实际调用｜含趋势、原图逐项对照、统计说明和聚合导出；不含用户级记录、内部地址、身份标识或查询语句",
      access: "production",
      workType: "data-analysis",
      tags: ["OAP", "OAuth", "API Key", "用户覆盖", "用户去重", "活跃用户", "数据看板", "统计口径", "公开聚合", "HTML", "生产"],
    },
    {
      id: "xiaogu-personal-agent-framework-2026-10-23",
      groupId: "xiaogu",
      title: "AI 小顾 Personal Agent｜统一用户服务包与动态运营框架",
      url: "https://clairku.github.io/clair-ai-studio/reports/xiaogu-personal-agent-framework-2026-10-23/",
      preview: "xiaogu-personal-agent-framework-2026-10-23.png",
      pinned: false,
      createdAt: "2026-10-23T17:52:47+08:00",
      source: "产品框架与联合落地建议｜统一每用户运营服务包、日增量与实时核实、触发洞察、动态编排、服务资产、千问新客跨端接续、AI与真人共享进度、市场运营分工、八周试点与增量转化实验｜16章图文HTML，含三种服务包视角、四条场景及可填写导出的共创清单｜所有样例为虚构，接口、资源与效果待确认，不代表产品已经上线",
      access: "production",
      workType: "product-planning",
      tags: ["AI 小顾", "Personal Agent", "用户运营", "服务包", "动态编排", "千问", "新客转化", "市场运营", "产品规划", "HTML", "生产"],
    },
    {
      id: "qieman-retirement-recommendation-audit-2026-10-23",
      groupId: "pension-planning",
      title: "且慢养老专区｜当前产品推荐表与上架规则",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-retirement-recommendation-audit-2026-10-23/",
      preview: "qieman-retirement-recommendation-audit-2026-10-23.png",
      pinned: true,
      position: 0,
      createdAt: "2026-10-23T15:00:00+08:00",
      source: "2026-10-23公开页面、已部署前端代码与公开响应交叉核对｜首页6只、税优严选25个Y份额、去重推荐39个份额代码、全部个养318条｜覆盖59个基金推荐位及投顾保险；可筛选HTML、CSV与Excel下载｜按页面注明展示、排序、分类与上架验收边界",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "养老专区", "个人养老金", "产品推荐", "基金上架", "推荐规则", "份额代码", "Excel", "HTML", "生产"],
    },
    {
      id: "yingmi-ai-open-platform-feishu-2026-10-22",
      groupId: "ai-platform",
      title: "盈米AI开放平台｜黑金演示版",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-open-platform-feishu-2026-10-22/",
      preview: "yingmi-ai-open-platform-feishu-2026-10-22.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-10-22T23:51:36+08:00",
      updatedAt: "2026-10-28T16:57:08+08:00",
      source: "原文正文已补齐，公开原图已补入；敏感演示仅本地离线包",
      description: "原文正文已补齐，公开原图已补入；敏感演示仅本地离线包",
      access: "production",
      workType: "reporting",
      tags: [
        "盈米",
        "AI开放平台",
        "飞书内容排版",
        "黑金演示版",
        "原文补齐",
        "原图补入",
        "生态合作",
        "MCP",
        "Skills",
        "Agents",
        "HTML"
      ]
    },
    {
      id: "yingmi-ai-open-platform-intro-2026-10-22",
      groupId: "ai-platform",
      title: "盈米 AI 开放平台｜产品、能力与合作介绍",
      url: "https://clairku.github.io/yingmi-ai-open-platform/",
      preview: "yingmi-ai-open-platform-intro-2026-10-22.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-10-22T15:30:00+08:00",
      source: "数据截至2026-10-21：调用21,393,278次、接入申请15,753个、金融机构710家。完整MCP、Skills、Agents三层能力；按平台生态、个人应用、办公应用、终端入口呈现合作及对接进展，展示专业与大众两类客群、主要调用方、平台及千问增长走势、千问旗舰智能体示例与重点合作成效。",
      access: "production",
      workType: "product-planning",
      tags: [
        "AI 开放平台",
        "盈米",
        "OAP",
        "MCP",
        "Skills",
        "对外介绍",
        "生态合作",
        "服务合作",
        "产品介绍",
        "HTML",
        "生产",
        "Agents",
        "三层能力",
        "功能清单",
        "平台分类",
        "接入模式",
        "合作案例",
        "平台生态",
        "个人应用",
        "办公应用",
        "终端入口",
        "专业用户",
        "大众用户",
        "持续服务",
        "增长走势",
        "旗舰智能体",
        "客群"
      ]
    },
    {
      id: "vip-advisor-report-project-audit-2026-10-22",
      groupId: "advisor-workbench",
      title: "顾问报告工具｜项目全景、版本与使用审计",
      url: "https://clairku.github.io/clair-ai-studio/reports/vip-advisor-report-project-audit-2026-10-22/",
      preview: "vip-advisor-report-project-audit-2026-10-22.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-10-22T15:00:00+08:00",
      source: "原始系统核查：自写只读SQL核对发布审计、业务入口、系统职位部门及市场版本，采样截至10/22 15:20。SCRM直接VIP账号17个、取数129次，非成品；29正式父包中6包有内容、23包逐版列补数责任。独立单笔投资规划10发布版/9组内容，项目归属与使用未知；横竖不分摊，中央空表不当零使用。",
      access: "production",
      workType: "reporting",
      tags: [
        "VIP顾问",
        "报告工具",
        "项目全景",
        "版本履历",
        "使用统计",
        "匿名汇总",
        "YINGWORK",
        "HTML",
        "生产"
      ]
    },
    {
      id: "ai-wealth-products-2026-10-22",
      groupId: "xiaogu",
      title: "AI财富管理与基金投顾｜从问答到持续财务任务",
      url: "https://clairku.github.io/clair-ai-studio/reports/ai-wealth-products-2026-10-22/",
      preview: "ai-wealth-products-2026-10-22.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-10-22T13:30:00+08:00",
      source: "2026-10-22官方公开资料独立研究：Origin、PortfolioPilot、Range、Composer、Cleo、蚂小财、小顾，另含4个成熟服务与账户管理对照。按真实任务、数据、成果、执行权限和持续跟进比较；提供统一案例与30天试验。公开资料研究，未登录实测，不作质量或收益排名。",
      access: "production",
      workType: "reporting",
      tags: ["AI财富管理", "基金投顾", "产品研究", "Origin", "PortfolioPilot", "蚂小财", "AI小顾", "持续服务", "HTML", "生产"],
    },
    {
      id: "fund-execution-revenue-sharing-2026-10-22",
      groupId: "reporting",
      title: "基金公司投顾 × 基金销售执行｜实际费率与分成测算",
      url: "https://clairku.github.io/clair-ai-studio/reports/fund-execution-revenue-sharing-2026-10-22/",
      preview: "fund-execution-revenue-sharing-2026-10-22.png",
      pinned: false,
      position: 0,
      createdAt: "2026-10-22T12:00:00+08:00",
      source: "公开费率与建议假设：核验2026基金费率，区分投资者费率、渠道收入及成本；附交易执行定价、超额收益分配公式和可调测算器。非盈米实际成本、合同报价或已确认应付分成。",
      access: "production",
      workType: "reporting",
      tags: ["基金销售", "基金投顾", "商务定价", "费率", "分成", "测算器", "HTML", "生产"],
    },
    {
      id: "yingmi-oap-customer-strategy-2026-10-22",
      groupId: "ai-platform",
      title: "盈米 OAP 与各类合作｜目标客群与经营关系",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-oap-customer-strategy-2026-10-22/",
      preview: "yingmi-oap-customer-strategy-2026-10-22.png",
      pinned: false,
      position: 0,
      createdAt: "2026-10-22T11:36:00+08:00",
      source: "基于公开证据梳理盈米 OAP 与各类合作的目标客群和经营关系；明确核心家庭客群、机构采购、合作分工及 90 天验证建议。使用者画像、优先级和资源配置为策略判断，不含内部经营数据。",
      access: "production",
      workType: "reporting",
      tags: ["盈米", "OAP", "生态合作", "目标客群", "家庭服务", "机构采购", "增长策略", "HTML", "生产"],
    },
    {
      id: "financial-internet-marketing-disclosures-2026-10-22",
      groupId: "growth-insights",
      title: "金融机构营销清单｜88家·AI与互联网平台反查",
      url: "https://clairku.github.io/clair-ai-studio/reports/financial-internet-marketing-disclosures-2026-10-22/",
      preview: "financial-internet-marketing-disclosures-2026-10-22.png",
      pinned: false,
      position: 0,
      createdAt: "2026-10-22T11:32:45+08:00",
      source: "截至2026-10-22，对88家完整官方营销及合作渠道清单核查17组名称：百度18家、腾讯32家、微信40家；中金财富合作渠道具名豆包，广发列通义云启与春田知韵主体。千问、Kimi、小微等未在本样本清单具名命中。另列盈米、兴业接入千问、百炼MCP、华兴内部部署等官方披露。逐项保留产品/主体层级、业务范围、日期依据、官方出处及CSV；且慢与盈米专项继续保留。",
      access: "production",
      workType: "reporting",
      tags: ["金融机构", "第三方互联网平台", "网络营销", "官方清单", "基金", "证券", "期货", "银行", "盈米", "且慢", "渠道", "合规", "HTML", "生产"],
    },
    {
      id: "yingmi-internet-ai-business-panorama-2026-10-22",
      groupId: "ai-platform",
      title: "盈米 OAP 与 AI 生态合作｜合作模式与平台上架全景",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-internet-ai-business-panorama-2026-10-22/",
      preview: "yingmi-internet-ai-business-panorama-2026-10-22.png",
      pinned: false,
      position: 0,
      createdAt: "2026-10-22T10:00:00+08:00",
      source: "聚焦三条AI生态路径，逐平台列明合作模式、上架状态与使用入口；百炼普通MCP与OneKey分层呈现，补充自上线以来可识别用量及日志留存边界。仅展示接口、身份、账户和实例等非金额指标；页面、附带数据及导出均已移除金额。",
      access: "production",
      workType: "reporting",
      tags: ["盈米", "OAP", "AI 生态", "千问", "豆包", "WorkBuddy", "百度", "百炼", "OneKey", "MCP", "Skills", "平台上架", "HTML", "生产"],
    },
    {
      id: "aiwatch-l3-application-2026-10-21",
      groupId: "ai-workbench",
      title: "AIWatch｜AI能力巡检与异常分派｜L3项目申报·可编辑",
      url: "https://clairku.github.io/clair-ai-studio/reports/aiwatch-l3-application-2026-10-21/",
      preview: "aiwatch-l3-application-2026-10-21.png",
      pinned: false,
      position: 0,
      createdAt: "2026-10-21T13:45:00+08:00",
      source: "2026-10-21最新优化申报表。直接编辑、只读查看、独立浏览器暂存、插入图片、保存完整HTML、打印PDF；附三份快捷切换。当前为申报目标与待核实事项，非已验收L3项目。",
      access: "production",
      workType: "reporting",
      tags: [
        "L3",
        "项目申报",
        "aiwatch",
        "可编辑",
        "HTML",
        "生产"
      ]
    },
    {
      id: "uiheal-l3-application-2026-10-21",
      groupId: "ai-workbench",
      title: "UIHeal｜界面验收与缺陷修复｜L3项目申报·可编辑",
      url: "https://clairku.github.io/clair-ai-studio/reports/uiheal-l3-application-2026-10-21/",
      preview: "uiheal-l3-application-2026-10-21.png",
      pinned: false,
      position: 1,
      createdAt: "2026-10-21T13:45:00+08:00",
      source: "2026-10-21最新优化申报表。直接编辑、只读查看、独立浏览器暂存、插入图片、保存完整HTML、打印PDF；附三份快捷切换。当前为申报目标与待核实事项，非已验收L3项目。",
      access: "production",
      workType: "reporting",
      tags: [
        "L3",
        "项目申报",
        "uiheal",
        "可编辑",
        "HTML",
        "生产"
      ]
    },
    {
      id: "advisorflow-l3-application-2026-10-21",
      groupId: "advisor-workbench",
      title: "AdvisorFlow｜客户经营任务自动生成与入库｜L3项目申报·可编辑",
      url: "https://clairku.github.io/clair-ai-studio/reports/advisorflow-l3-application-2026-10-21/",
      preview: "advisorflow-l3-application-2026-10-21.png",
      pinned: false,
      position: 2,
      createdAt: "2026-10-21T13:45:00+08:00",
      source: "2026-10-21最新优化申报表。直接编辑、只读查看、独立浏览器暂存、插入图片、保存完整HTML、打印PDF；附三份快捷切换。当前为申报目标与待核实事项，非已验收L3项目。",
      access: "production",
      workType: "reporting",
      tags: [
        "L3",
        "项目申报",
        "advisorflow",
        "可编辑",
        "HTML",
        "生产"
      ]
    },
    {
      id: "qieman-wechat-business-ai-trading-2026-10-21",
      groupId: "growth-insights",
      title: "且慢微信小程序｜年度经营、交易能力与AI接入分析",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-wechat-business-ai-trading-2026-10-21/",
      preview: "qieman-wechat-business-ai-trading-2026-10-21.png",
      pinned: false,
      position: 0,
      createdAt: "2026-10-21T10:00:00+08:00",
      source: "2026年1月1日至10月20日生产聚合＋正式上传标签核验＋21项公开一手来源｜小程序月活/日活/复访与交易归因缺口；原生＋H5交易路径、支付与沙箱核验；建设发版、7Skill/21客户端API、19实际调用接口；AI原始4643次、剔明确测试4361次，净技术成功率95.8%，落地98.1%来自开发者工具；基金行业案例、现行监管与微信要求。仅聚合，不含个人明细。",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "微信小程序", "微信AI", "小微", "经营数据", "交易转化", "H5", "原生", "金融沙箱", "建设发版", "Skill", "生产调用", "监管规范", "HTML", "生产"],
    },
    {
      id: "qiming-results-audit-2026-10-21",
      groupId: "research",
      title: "启明系列｜97组实盘条件配对、调仓多赚多少与452次胜率",
      url: "https://clairku.github.io/clair-ai-studio/reports/qiming-results-audit-2026-10-21/",
      preview: "qiming-results-audit-2026-10-21.png",
      pinned: true,
      createdAt: "2026-10-21T10:50:00+08:00",
      source: "第三阶段：817身份×策略固定窗口，123实盘候选；112组逐日资金账与实扣TA通过，97组条件配对、26组支持正向增量。实际费用、分红、20日记账与19/16日可见净值对齐；区间相对免投顾费冻结政策，保留全累计计提扣罚和舍入条件。同合同全口径净贡献、全客群受益率和个人alpha仍待认证。",
      access: "production",
      workType: "investment-research",
      tags: ["启明睿", "启明星", "策略审计", "调仓", "主理人", "客户现金流", "最终收益差", "费用核账", "科学论证", "HTML", "逐次胜率", "授权详版", "聚合数据"],
    },
    {
      id: "product-design-ai-workflow-maturity-2026-10-21",
      groupId: "product-planning",
      title: "产品与设计团队 AI 应用现况｜工作流与 L1—L4 分层",
      url: "https://clairku.github.io/clair-ai-studio/reports/product-design-ai-workflow-maturity-2026-10-21/",
      preview: "product-design-ai-workflow-maturity-2026-10-21.svg",
      pinned: true,
      createdAt: "2026-10-21T10:30:00+08:00",
      source: "基于团队已收集汇报，统整八段工作、十四类现状流程与八项L3候选，区分现状、探索与建议。",
      access: "production",
      workType: "product-planning",
      tags: ["AI应用", "产品设计", "工作流", "L1", "L2", "L3", "L4", "现况", "HTML"],
    },
    {
      id: "qieman-feedback-resolution-l3-2026-10-20",
      groupId: "product-planning",
      title: "用户反馈逐条核查｜384条采纳、生产覆盖与处置建议",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-feedback-resolution-l3-2026-10-20/",
      preview: "qieman-feedback-resolution-l3-2026-10-20.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-10-20T20:00:00+08:00",
      source: "2026-10-21本体逐条核查：384条记录，独立判断采纳、生产覆盖、可行性与业务合理性；按证据层级筛选，列明适用范围、即时处置、产品优化与核验缺口。公开脱敏版，内部证据与来源另存；未替业务执行变更。",
      access: "production",
      workType: "data-analysis",
      tags: [
        "且慢",
        "用户反馈",
        "需求治理",
        "客户服务",
        "L3",
        "异常分流",
        "产品规划",
        "数据分析",
        "HTML"
      ]
    },
    {
      id: "l3-application-portfolio-2026-10-20",
      groupId: "advisor-workbench",
      title: "AI申报总表｜14项逐项优化、现况与闭环流程",
      url: "https://clairku.github.io/clair-ai-studio/reports/l3-application-portfolio-2026-10-20/",
      preview: "l3-application-portfolio-2026-10-20.png",
      pinned: true,
      position: 0,
      createdAt: "2026-10-20T19:30:00+08:00",
      source: "统一产品设计8项、顾问服务4项和小顾转化2项候选，逐项补齐现况与拟建流程、异常分流、资源依赖、实践路径和验收。14份独立HTML关联总表，支持搜索筛选与CSV导出；明确区分材料状态、运行未知与评级待验证。本入口为脱敏方案，不含内部宣讲原文、原始客户反馈、人员资料或实测收益声明。",
      access: "production",
      workType: "project-proposal",
      tags: ["AI", "L3", "L4", "申报总表", "项目提报", "业务流程", "现况", "顾问工作台", "小顾", "产品设计", "HTML"],
    },
    {
      id: "product-design-l3-eight-proposals-2026-10-20",
      groupId: "product-planning",
      title: "产品设计团队 L3 拟申报材料｜六份团队方向与两份补充案例",
      url: "https://clairku.github.io/clair-ai-studio/reports/product-design-l3-eight-proposals-2026-10-20/",
      preview: "product-design-l3-eight-proposals-2026-10-20.svg",
      pinned: true,
      createdAt: "2026-10-20T19:00:00+08:00",
      source: "八份飞书在线材料导航，包含六份团队方向与两份补充案例；完整背景、可行性与实践路径在飞书内查阅。",
      access: "production",
      workType: "product-planning",
      tags: ["L3", "项目申报", "产品设计", "飞书", "可行性", "实践路径", "HTML"],
    },
    {
      id: "qieman-advisor-l3-project-proposals-2026-10-20",
      groupId: "product-planning",
      title: "且慢顾问工作台｜L3 项目提报：12个场景与4份建议书",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-advisor-l3-project-proposals-2026-10-20/",
      preview: "qieman-advisor-l3-project-proposals-2026-10-20.png",
      pinned: true,
      position: 0,
      createdAt: "2026-10-20T19:00:00+08:00",
      source: "聚焦且慢顾问的承接、KYC、诊断、规划、实施、陪伴与复盘流程，筛选12个L3候选场景；提供关键事件服务闭环、新客首服、账户定期检视、服务工单4份可下载提报建议书，含L3准入、主项目作业流程、数据接口、人工权限、资源预算、90天阶段门、验收分母与对照试点。全部目标与资源为待评审的规划假设，不含真实客户或内部明细。",
      access: "production",
      workType: "product-planning",
      tags: ["且慢", "顾问工作台", "L3", "项目提报", "客户服务", "业务流程", "关键事件", "账户检视", "新客承接", "服务工单", "HTML"],
    },
    {
      id: "qianwen-xiaogu-l3-l4-conversion-2026-10-20",
      groupId: "xiaogu",
      title: "千问 × 且慢小顾转化方案｜资金安排 L3 · 攒钱目标 L4",
      url: "https://clairku.github.io/clair-ai-studio/reports/qianwen-xiaogu-l3-l4-conversion-2026-10-20/",
      preview: "qianwen-xiaogu-l3-l4-conversion-2026-10-20.png",
      pinned: false,
      position: 0,
      createdAt: "2026-10-20T18:00:00+08:00",
      source: "用户转化产品评审方案；重点展开资金安排L3与攒钱目标L4，包含具体用户对话、12个可切换页面示意、投入缺口测算、跨端续接、转化分群与对照实验、资源分工、验收门槛和实施计划。所有用户与金额为虚构设计示例，数值门槛为建议；不代表已上线能力或正式立项。",
      access: "production",
      workType: "product-planning",
      tags: ["千问", "且慢", "AI 小顾", "L3", "L4", "用户转化", "资金安排", "攒钱目标", "产品规划", "交互原型", "HTML"],
    },
    {
      id: "qieman-private-client-services-2026-10-20",
      groupId: "product-planning",
      title: "且慢高客服务｜把财富安排妥当，把时间留给生活",
      url: "https://clairku.github.io/qieman-private-client-services/",
      preview: "qieman-private-client-services-2026-10-20.png",
      pinned: false,
      position: 0,
      createdAt: "2026-10-20T19:00:00+08:00",
      source: "基于盈米官网与新华财经公开资料整理的对外服务介绍：专属顾问、家庭财务规划、资产配置、四笔钱、四个家庭沟通场景、服务流程及同路人权益。原创山水插画，支持手机阅读、场景切换、打印与独立 HTML 下载；历史权益标注时点，具体资格、费用和主体以正式披露为准。非机构官方发布页。",
      access: "production",
      workType: "reporting",
      tags: ["且慢", "高客服务", "专属顾问", "家庭财务规划", "资产配置", "同路人", "对外介绍", "HTML"],
    },
    {
      id: "yingmi-oap-dashboard-templates-2026-10-18",
      groupId: "ai-platform",
      title: "盈米 AI 开放平台看板｜三套模板：CEO 总览、生态推进、成果与投入",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-oap-dashboard-templates-2026-10-18/",
      preview: "yingmi-oap-dashboard-templates-2026-10-18.png",
      pinned: true,
      position: 0,
      createdAt: "2026-10-18T12:00:00+08:00",
      source: "依据管理看板设计需求制作的三套可切换交互模板；全部数字、平台状态与计划均为演示。含日/月走势、日期筛选、平台档案、合作阶段、里程碑、待决策、商业模式探索与资源投入。可本地更新进展、附截图、导入指标 JSON、导出/恢复备份与打印；尚未连接生产数据或企业共享后台。",
      access: "production",
      workType: "product-demo",
      tags: ["盈米AI开放平台", "OAP", "CEO汇报", "生态合作", "项目进展", "资源投入", "商业模式", "交互原型", "演示数据", "HTML"],
    },
    {
      id: "workbuddy-capability-inventory-2026-10-16",
      groupId: "ai-platform",
      title: "WorkBuddy 能力全景清单｜连接器·技能·专家·专家团",
      url: "https://clairku.github.io/clair-ai-studio/reports/workbuddy-capability-inventory-2026-10-16/",
      preview: "workbuddy-capability-inventory-2026-10-16.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-10-16T17:05:40+08:00",
      source: "2026-10-16｜官方市场全量分页与详情核查｜45,169 条能力、1,228 个已核实机构｜机构/能力类型/场景筛选、全文检索、专家团成员、市场使用安装计数、CSV导出",
      access: "production",
      workType: "competitive-research",
      tags: [
        "WorkBuddy",
        "连接器",
        "技能",
        "专家",
        "专家团",
        "机构",
        "场景",
        "市场清单",
        "MCP",
        "Skills",
        "Agent",
        "盈米",
        "生态",
        "HTML",
        "生产"
      ]
    },
    {
      id: "e-da-longwin-follow-analysis-2026-10-16",
      groupId: "growth-insights",
      title: "E大近期发车与跟车经营｜150份 · S定投",
      url: "https://clairku.github.io/clair-ai-studio/reports/e-da-longwin-follow-analysis-2026-10-16/",
      preview: "e-da-longwin-follow-analysis-2026-10-16.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-10-16T17:24:46+08:00",
      source: "2026-10-16 核验｜长赢发车记录、跟车人数与金额分析｜生产汇总与策略页面交叉核对，明确确认/申报、买卖方向、去重与数据缺项",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "E大", "长赢", "发车", "跟车人数", "交易金额", "数据分析", "HTML", "生产"],
    },
    {
      id: "yingmi-baixiaosheng-product-panorama-2026-10-16",
      groupId: "xiaogu",
      title: "财经百晓生产品全景｜功能、数据、模式、权益与证据边界",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-baixiaosheng-product-panorama-2026-10-16/",
      preview: "yingmi-baixiaosheng-product-panorama-2026-10-16.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-10-16T15:00:00+08:00",
      source: "基于盈米本体检索、实际入口与官方隐私政策核对，覆盖产品定位、功能模块、数据能力、账号权益、典型流程与待核实事项；已上线、实现存在、文档声明与未知分别标记。",
      access: "production",
      workType: "product-planning",
      tags: [
        "财经百晓生",
        "Finnexus",
        "盈米图书馆",
        "金融AI",
        "产品全景",
        "本体",
        "HTML",
        "生产"
      ]
    },
    {
      id: "baixiaosheng-demo-2026-08-20",
      groupId: "ai-platform",
      title: "财经百晓生｜完整交互演示 · 外发交流版",
      url: "https://clairku.github.io/clair-ai-studio/reports/baixiaosheng-demo-2026-08-20/",
      preview: "baixiaosheng-demo-2026-08-20.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-10-16T15:30:00+08:00",
      source: "用户提供 2026-08-20 外发包｜95张图片、四场景评测、产品界面、技术架构、166条员工记录与Skills、八步问答链路｜原材料评测截至2026-08-12，非最新状态核验",
      access: "production",
      workType: "product-demo",
      tags: ["财经百晓生", "财经丹青手", "数字员工", "Skills", "Agent", "投研", "产品演示", "HTML", "生产"],
    },
    {
      id: "bytedance-group-map-2026-10-16",
      groupId: "ai-platform",
      title: "字节跳动集团全景｜抖音·火山·方舟·豆包·飞书·扣子·手机与关键人",
      url: "https://clairku.github.io/clair-ai-studio/reports/bytedance-group-map-2026-10-16/",
      preview: "bytedance-group-map-2026-10-16.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-10-16T13:30:00+08:00",
      source: "截至2026-10-16｜集团名称与法人、七块业务地图、AI四层关系、十个产品对照、十二个调整节点、三十位关键人员｜36项官方/媒体证据，旧任职和未披露汇报线明确标注",
      access: "production",
      workType: "competitive-research",
      tags: [
        "字节跳动",
        "抖音集团",
        "豆包",
        "豆包工作",
        "飞书",
        "火山引擎",
        "方舟",
        "扣子",
        "Seed",
        "组织架构",
        "负责人",
        "手机",
        "调研",
        "HTML",
        "生产"
      ]
    },
    {
      id: "ai-office-platform-financial-ecosystem-2026-10-14",
      groupId: "ai-platform",
      title: "AI办公平台与金融生态全景｜千问·豆包·WorkBuddy·DuMate·Comate",
      url: "https://clairku.github.io/clair-ai-studio/reports/ai-office-platform-financial-ecosystem-2026-10-14/",
      preview: "ai-office-platform-financial-ecosystem-2026-10-14.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-10-14T16:00:00+08:00",
      source: "2026-10-14｜六个核心产品、国内补充与海外参照｜官方文档、QuestMobile原始研究及四个客户端市场核验｜金融能力矩阵、用户口径、盈米合作证据、90天行动与资源验收",
      access: "production",
      workType: "competitive-research",
      tags: [
        "AI办公",
        "千问办公",
        "豆包工作",
        "WorkBuddy",
        "DuMate",
        "Comate",
        "MCP",
        "Skills",
        "Agent",
        "盈米",
        "生态合作",
        "调研",
        "HTML",
        "生产"
      ]
    },
    {
      id: "nasdaq-butler-version-growth-audit-2026-10-14",
      groupId: "growth-insights",
      title: "纳指管家｜版本迭代、使用与入金核验",
      url: "https://clairku.github.io/clair-ai-studio/reports/nasdaq-butler-version-growth-audit-2026-10-14/",
      preview: "nasdaq-butler-version-growth-audit-2026-10-14.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-10-14T18:00:00+08:00",
      source: "内部周报、业务更新与Jira交叉核验｜6月底—10月迭代节点，12周使用与下单趋势｜累计成功金额625.6万为报表口径，非净入金或AUM｜新客口径冲突、留存缺口及可执行建议",
      access: "production",
      workType: "data-analysis",
      tags: [
            "纳指管家",
            "配置服务",
            "版本迭代",
            "入金",
            "转化漏斗",
            "AUM",
            "数据分析",
            "HTML",
            "生产"
      ]
    },
    {
      id: "baidu-xiaogu-fund-operations-2026-10-13",
      groupId: "growth-insights",
      title: "百度 × 小顾基金｜服务与渠道全周期运营核验",
      url: "https://clairku.github.io/clair-ai-studio/reports/baidu-xiaogu-fund-operations-2026-10-13/",
      preview: "baidu-xiaogu-fund-operations-2026-10-13.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-10-13T15:00:00+08:00",
      source: "本体生产聚合结果与原始运营周报交叉核验｜正式上线窗口2022-06-14至2026-10-12；渠道全生命周期另列，资产至2026-10-09｜APP与百度小程序无法分端，包含正式上线前记录｜注册、开户、首投、申赎、保有、年度月度趋势与19个历史快照｜活跃、留存、收入和分润边界明确｜仅聚合数据",
      access: "production",
      workType: "data-analysis",
      tags: [
        "百度",
        "小顾基金",
        "渠道合作",
        "运营数据",
        "上线以来",
        "本体",
        "数据分析",
        "HTML",
        "生产"
      ]
    },
    {
      id: "ai-xiaogu-product-handbook-2026-10-13",
      groupId: "xiaogu",
      title: "AI 小顾产品总文档｜26章 · 50项需求 · 35种卡片 · 24项验收",
      url: "https://clairku.github.io/clair-ai-studio/reports/ai-xiaogu-product-handbook-2026-10-13/",
      preview: "ai-xiaogu-product-handbook-2026-10-13.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-10-13T11:00:00.000+08:00",
      source: "整合核心PRD、原始产品资料与既有生产审计｜26章产品总文档、50项需求、35种服务卡片、24项待执行验收用例、29项来源索引｜覆盖定位、用户场景、入口、复杂任务、小顾成果、帮你看、记忆画像、账户规划、人工接力、系统数据契约、权限、异常、指标和落地优先级｜原文规则、历史证据、建议与待确认分层｜运行资料截至2026-10-12；本次未重跑生产取数与功能验收｜图文HTML、全文检索、卡片筛选、打印与下载｜生产",
      access: "production",
      workType: "product-planning",
      tags: ["AI 小顾", "且慢", "产品文档", "PRD", "小顾3.0", "长期记忆", "CCDP", "定时任务", "复杂任务", "服务卡片", "人工接力", "验收", "HTML", "生产"],
    },
    {
      id: "xiaogu-dialogue-four-dimensions-since-launch-2026-10-13",
      groupId: "xiaogu",
      title: "小顾使用与对话 · 全历史整合版",
      url: "https://clairku.github.io/clair-ai-studio/reports/xiaogu-dialogue-four-dimensions-since-launch-2026-10-13/",
      preview: "xiaogu-dialogue-four-dimensions-since-launch-2026-10-13.png",
      pinned: false,
      position: 0,
      createdAt: "2026-10-13T11:00:00+08:00",
      source: "盈米本体旧版源码与生产神策追溯 × 2.0/3.0生产聚合 × 原报告口径审计｜2024年起访问PV、DAU/MAU、独立访客、输入用户与提问事件拆分、跨版本账户去重；2024/2025/今年与自定义日期、按日/月、CSV下载｜前端访问/发送尝试与后端记录分源整合；保留App/千问、Token、任务与失败率；不以日UV相加替代去重人数，不把前端触发和后端消息重复累加；仅聚合值",
      access: "production",
      workType: "data-analysis",
      tags: [
        "AI 小顾",
        "且慢",
        "旧版本",
        "访问",
        "用户数",
        "提问",
        "1.0",
        "2.0",
        "3.0",
        "千问",
        "对话走势",
        "上线以来",
        "数据口径",
        "定时任务",
        "四维度",
        "数据分析",
        "HTML",
        "生产"
      ]
    },
    {
      id: "xiaogu-usage-trends-2024",
      groupId: "xiaogu",
      title: "AI 小顾 1.0 → 3.0 · 用户使用趋势图",
      url: "https://clairku.github.io/clair-ai-studio/reports/xiaogu-usage-trends-2024/",
      preview: "xiaogu-usage-trends-2024.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-10-12T13:50:00+08:00",
      source: "2024年以来日/月交互走势图，日活DAU/月活MAU、访问量、提问（含用户触发）、累计用户、累计提问、新增与累计定时任务七项指标可自由勾选。支持上线以来、今年以来、近X月/年与指定期间，图外固定区显示数值；实际数量/趋势对比、缩放、CSV和图片下载。版本节点、埋点异常和可观测边界均标注。数据截至 2026-10-11。",
      access: "production",
      workType: "data-analysis",
      tags: [
        "AI 小顾",
        "且慢",
        "1.0",
        "2.0",
        "3.0",
        "用户使用",
        "日月趋势",
        "访问用户",
        "访问量",
        "提问次数",
        "定时任务",
        "数据分析",
        "HTML",
        "生产"
      ]
    },
    {
      id: "xiaogu-since-launch-usage-question-dashboard-2026-10-10",
      groupId: "xiaogu",
      title: "AI 小顾上线以来使用与提问走势分析",
      url: "https://clairku.github.io/clair-ai-studio/reports/xiaogu-since-launch-usage-question-dashboard-2026-10-10/",
      preview: "xiaogu-since-launch-usage-question-dashboard-2026-10-10.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-10-10T19:00:00+08:00",
      source: "神策 qiemanproduction 2024 年 1 月至 2026 年 10 月 10 日连续聚合 × 小顾后端 2026 年 5 月 19 日起会话/消息/回复状态生产聚合 × v1/v2/v3 前端埋点源码复核｜旧规则提醒小顾与 AI 对话产品严格断开；LLM 灰度首日 2024-01-23，input 自 2024-02-04｜上线以来跨年独立去重进入 460,281 人、主动输入 107,815 人 / 644,219 次｜2025-02 为活动峰值，2025-07 至 09 为平台高位；2025-04 PV 断点不用于趋势｜2026 后端可观测期 29,343 位提问用户、47,859 个主动会话、167,429 条主动问题｜10 月同窗提问较 9 月同期 +198.3%，其中千问 +638.7%、非千问 -36.0%｜73.7% 用户只在 1 天使用，Top 1% 贡献 32.6% 问题，消息级回复失败率 4.17%｜主题、路线、入口诱导、复用深度、质量护栏、90 天行动与 D-001 至 D-018 数据索引｜神策与后端不相加；定时任务单列；10 月为部分月；公开版仅含脱敏聚合",
      access: "production",
      workType: "data-analysis",
      tags: ["AI 小顾", "且慢", "上线以来", "使用分析", "提问分析", "用户复用", "千问", "渠道结构", "主题分析", "服务质量", "经营看板", "神策", "生产数据", "数据分析", "HTML", "生产"],
    },
    {
      id: "gpt-finance-capability-landscape-2026-10-10",
      groupId: "ai-platform",
      title: "GPT 在金融与财务场景的功能现况｜2026 深度分析",
      url: "https://clairku.github.io/clair-ai-studio/reports/gpt-finance-capability-landscape-2026-10-10/",
      preview: "gpt-finance-capability-landscape-2026-10-10.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-10-10T17:35:00+08:00",
      source: "OpenAI 2026 年 ChatGPT for Financial Services、ChatGPT for Excel/Sheets、Responses API、Structured Outputs、Tools、Evals、企业隐私与 Morgan Stanley / Balyasny / BNY 生产案例 × Bank of England / FCA、EBA、FSB、PCAOB、FINRA、欧盟 AI Act 与中国《金融产品网络营销管理办法》《个人信息保护法》《人工智能生成合成内容标识办法》等一手监管材料｜从金融服务与企业财务双视角拆解 GPT 七层能力栈、10 类场景成熟度、金融与财务深度用例、规模化案例、失败模式、六条红线、目标架构与 90 天三试点路线｜核心判断：GPT 已是高水平金融知识与流程副驾驶，但生产可靠性来自可信数据、确定性计算、工具权限、人工责任与持续评测；对适当性、授信、会计政策、审计结论、重大估值和交易执行保留人类最终决定｜资料截至 2026-10-10，厂商基准、监管调查与本报告推断分层呈现",
      access: "production",
      workType: "reporting",
      tags: ["GPT", "金融AI", "财务AI", "ChatGPT for Financial Services", "ChatGPT for Excel", "投研", "FP&A", "财务分析", "会计", "审计", "风险合规", "Agent", "企业AI", "90天路线", "HTML", "生产"],
    },
    {
      id: "personal-agent-yingmi-executive-strategy-2026-10-10",
      groupId: "reporting",
      title: "Personal Agent 变局下的盈米应对｜高管会前决策材料",
      url: "https://clairku.github.io/clair-ai-studio/reports/personal-agent-yingmi-executive-strategy-2026-10-10/",
      preview: "personal-agent-yingmi-executive-strategy-2026-10-10.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-10-10T15:20:00+08:00",
      source: "2026-10-08 Personal Agent 专项高管会议通知 × OpenAI / Google / Alibaba / 豆包 / Tencent / Huawei 官方能力资料 × MCP / A2A / Agentic Commerce / Visa / Mastercard 协议与支付实践 × 2026-09-30 生效的《金融产品网络营销管理办法》 × 盈米 AI、OAP / MCP / Skills、AI 小顾、且慢 BU 与顾问工作台内部能力沉淀｜在两份 Personal Agent 市场全景研究之上，进一步转化为盈米可拍板的战略：不争通用入口，以且慢个人财富智能体 + 盈米可信金融能力层双线推进，共用个人金融上下文与责任底座，设置身份授权、适当性合规、关键确认、证据回退四道闸；给出重点场景、L0-L4 自治边界、90 天攻坚、经营与风险指标及六项会议决议建议｜公开安全版已移除会议号、地点、人员安排和未公开经营数据",
      access: "production",
      workType: "reporting",
      tags: ["Personal Agent", "盈米", "且慢", "AI 小顾", "OAP", "MCP", "A2A", "金融合规", "L3", "战略决策", "90天行动", "高管会议", "HTML", "生产"],
    },
    {
      id: "san-junipero-creator-footprint-2026-10-10",
      groupId: "knowledge",
      title: "San_Junipero 作品全集与《黑镜》思想谱系｜74 部逐片导览",
      url: "https://clairku.github.io/clair-ai-studio/reports/san-junipero-creator-footprint-2026-10-10/",
      preview: "san-junipero-creator-footprint-2026-10-10.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-10-10T14:30:00+08:00",
      source: "公开来源深度研究：逐片核验 B站 San_Junipero（UID 1228413958）74 部可解析视频、8 个合集与作者动态，并交叉检索公开平台；身份风险边界：未发现作者实名、所属公司、MCN、公开采访或可核验商业关系，用户名与《San Junipero》的关联、微信视频号归属和“黑伞宇宙”均按证据等级标注，避免把风格推断写成事实。对《深渊·破晓港》《蛞蝓》《最正确的决定》《预言机》《绝对者》《算力囚笼》《老大哥在注视你》完成画面、字幕或公开音轨级深读，按剧情、制度机制、伦理命题与创作短板拆解。全集档案为每部作品补充内容、来源/IP、观察和证据等级；新增《黑镜》从 2011 至第七季的创作背景、32 集 +《白色圣诞》+《潘达斯奈基》共 34 个观看单元逐集导览，并比较作者与 Charlie Brooker 在订阅制、数字人格、预测、记忆、自由意志和平台权力上的相似与差距。严格区分完整看片、作者元数据、原作梗概、推断与未知；检索截止 2026-10-10。",
      access: "production",
      workType: "governance-review",
      tags: ["AI 影像", "创作者研究", "科幻", "黑镜", "逐片导览", "公开来源", "互联网足迹", "内容分析", "版权风险", "知识治理", "HTML", "生产"],
    },
    {
      id: "knowledge-report-hub",
      groupId: "ai-platform",
      title: "AI 行业情报与证据卡片台｜权威报告、关键数据、观点与金句",
      url: "https://clairku.github.io/clair-ai-studio/reports/knowledge-report-hub/",
      preview: "knowledge-report-hub.png",
      pinned: true,
      position: 0,
      createdAt: "2026-10-10T10:45:00+08:00",
      modifiedAt: "2026-11-19",
      source: "AI 行业情报站｜权威报告、证据卡、机构专题、人物语录和观点对照整合在同一站内｜主要AI机构代表人物的中英原话、历史与近期观点、人物时间线、场合背景、评价对象、编辑解读、证据出处及覆盖缺口｜相近、相反、观点张力和互补视角并列阅读；不将编辑关系冒充当事人辩论｜仅收录外部公开行业资料，不混入内部工作内容；本机导入与收藏不上传｜每日核验报告与人物新观点，验证通过才发布，无新材料不制造伪更新",
      access: "production",
      workType: "interactive-tool",
      tags: ["AI行业情报", "权威报告", "关键数据", "人物语录", "观点对照", "经典金句", "机构专题", "中英翻译", "知识库", "关键卡片", "证据溯源", "PDF", "URL", "全文搜索", "关联图谱", "每日同步", "HTML", "生产"],
    },
    {
      id: "personal-agent-market-atlas-2026-10-10",
      groupId: "ai-platform",
      title: "Muse、Instinct AI 与 22 款 Personal Agent｜市场全景与批判性评估",
      url: "https://clairku.github.io/clair-ai-studio/reports/personal-agent-market-atlas-2026-10-10/",
      preview: "personal-agent-market-atlas-2026-10-10.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-10-10T10:18:00+08:00",
      source: "Meta Muse 与 Instinct 官方产品、安全、隐私和服务条款 × Ars Technica、WIRED、TechCrunch、The Atlantic 独立报道 × OpenAI、Google、Anthropic、xAI、Manus、Microsoft、Alibaba、Tencent、Baidu、Apple、Amazon 与开源项目官方资料｜以七层委托栈拆解 Personal Agent，逐项介绍 22 款代表产品，比较生态分发、执行运营、控制与所有权三类护城河，并给出八项风险审计、场景选择器和六步安全试用协议｜厂商主张、独立证据与本报告推断分层呈现；“完整”指截至 2026-10-10 可核实且具有代表性的市场样本，不声称穷尽全部小型或未公开产品",
      access: "production",
      workType: "competitive-research",
      tags: ["Meta Muse", "Instinct AI", "Personal Agent", "AI Agent", "消费者 AI", "工作 Agent", "本地优先", "隐私安全", "提示注入", "竞品调研", "市场全景", "深度研究", "HTML", "生产"],
    },
    {
      id: "personal-agent-landscape-2026-10-10",
      groupId: "ai-platform",
      title: "Personal Agent 全景研究｜定义、协议、框架、产品与市场",
      url: "https://clairku.github.io/clair-ai-studio/reports/personal-agent-landscape-2026-10-10/",
      preview: "personal-agent-landscape-2026-10-10.png",
      pinned: true,
      position: 0,
      createdAt: "2026-10-10T10:00:21+08:00",
      source: "NIST、Stanford HAI、MIT AI Agent Index、CNNIC、中国信通院、IETF、W3C、Linux Foundation 与 MCP/A2A/AG-UI/A2UI/WebMCP/UCP/AP2 官方规范 × OpenAI、Google、Anthropic、Microsoft、Alibaba、ByteDance、Moonshot、Zhipu、Manus、Genspark、Perplexity 等官方产品资料 × Menlo/Morning Consult、McKinsey、Microsoft Work Trend Index 与 Gartner 官方研究｜提出 Personal Agent 五道门定义，拆解六层协议栈、12 个开发框架、16 个代表 APP/产品、8 类企业平台、9 份关键权威报告与 5 组数据图｜产品能力按公开资料判断，不冒充统一实测；不同调查不跨口径相加；厂商声明、独立研究、官方统计与本报告推断分层呈现｜资料截至 2026-10-10",
      access: "production",
      workType: "competitive-research",
      tags: ["Personal Agent", "AI Agent", "MCP", "A2A", "AG-UI", "A2UI", "WebMCP", "OAuth", "开发框架", "AI APP", "企业平台", "市场研究", "权威报告", "竞品调研", "HTML", "生产"],
    },
    {
      id: "saep-critical-analysis-2026-10-10",
      groupId: "ai-platform",
      title: "SAEP 深度剖析｜GUI、小微与智能体协议全景",
      url: "https://clairku.github.io/clair-ai-studio/reports/saep-critical-analysis-2026-10-10/",
      preview: "saep-critical-analysis-2026-10-10.png",
      pinned: true,
      position: 0,
      createdAt: "2026-10-10T09:51:55+08:00",
      source: "ByteDance SAEP 官方 Demo、豆包手机助手官网与安全白皮书 × 微信小程序 AI 开发模式与腾讯云小程序 Skill/MCP 资料 × Android AppFunctions、Apple App Intents、MCP、A2A、NIST 与 OWASP 一手规范 × 微信 AI 生态首批团队及 SAEP 公示期公开报道｜深度拆解 SAEP 与 GUI Agent、微信小微、结构化能力协议的真实边界，区分已采用、生态接入、媒体报道与无公开证据四类状态｜核心判断：SAEP 是外部 GUI 自动化的应用侧政策控制面，不是能力协议；微信小微是超级 App 内生 Agent 路线，截至 2026-10-10 无公开证据证明微信或小微采用 SAEP；SAEP 仍处公示期，建议以结构化能力优先、低风险 GUI 兜底、高风险目标 App 确认的混合架构落地",
      access: "production",
      workType: "governance-review",
      tags: ["SAEP", "GUI Agent", "微信小微", "手机 Agent", "MCP", "A2A", "AppFunctions", "App Intents", "小程序 Skill", "智能体安全", "协议治理", "深度研究", "HTML", "生产"],
    },
    {
      id: "personal-agent-strategy-2026-10-10",
      groupId: "reporting",
      title: "Personal Agent 趋势与公司应对策略｜高管决策版",
      url: "https://clairku.github.io/clair-ai-studio/reports/personal-agent-strategy-2026-10-10/",
      preview: "personal-agent-strategy-2026-10-10.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-10-10T09:34:17+08:00",
      source: "2026-10-10 高管会议通知截图 + OpenAI、Google、Alibaba、Tencent 官方产品资料 + 公告〔2026〕第9号与 AI 生成合成内容标识监管原文｜结论先行梳理行业拐点、盈米战略站位、一核两面三闭环产品架构、B2C/B2A/B2B2C 业务路径、分级自治边界、三个 90 天试点、RACI 与董事会待决事项｜公司 L3 正式定义、业务基线、资源和收益均明确标为待内部确认，不将策略推演包装成既有事实",
      access: "production",
      workType: "reporting",
      tags: ["Personal Agent", "L3", "高管决策", "战略布局", "金融 Agent", "顾问 Agent", "且慢", "AI 小顾", "OAP", "MCP", "合规治理", "经营汇报", "HTML", "生产"],
    },
    {
      id: "qieman-ceo-battle-map-2026-10-09",
      groupId: "reporting",
      title: "且慢下一仗｜CEO 决策地图",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-ceo-battle-map-2026-10-09/",
      preview: "qieman-ceo-battle-map-2026-10-09.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-10-09T15:30:00+08:00",
      source: "且慢业务、客户经营、营销新规、顾问工作台与 2026 下半年经营材料 × 八部门公告〔2026〕第9号《金融产品网络营销管理办法》官方原文 × 本次用户提供的‘930 新规后入职近一百名顾问’前提（人数待最新名册核验）｜CEO 督战版聚焦三项选择：先经营已有客户再扩大外部获客；未来半年只打首次计划、存量服务、富裕家庭三场仗；近百名顾问编成 8–10 支服务队｜建议按 70% 已有客户、20% 主流平台、10% 新渠道试验配置资源；比例与人员配置须在前 15 天按真实基线校准",
      access: "production",
      workType: "reporting",
      tags: ["且慢", "CEO决策地图", "战略经营", "客户经营", "价值主张", "流量取舍", "顾问工作台", "930新规", "顾问组织", "组织转型", "90天计划", "经营汇报", "HTML", "生产"],
    },
    {
      id: "qieman-platform-organization-diagnosis-2026-10-09",
      groupId: "growth-insights",
      title: "且慢全盘现况与问题诊断｜从用户资产到组织操作系统",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-platform-organization-diagnosis-2026-10-09/",
      preview: "qieman-platform-organization-diagnosis-2026-10-09.png",
      pinned: true,
      position: 0,
      createdAt: "2026-10-09T13:30:00+08:00",
      source: "且慢多源生产与内部证据盘点：全量用户/ROOT资产截至2026-09-07，账户结构与经营研究截至2026-08，顾问工作台截至2026-09-16，AI/OAP/千问与产品交付截至2026-10-09｜覆盖3,795,728全量用户、291,097特殊在管口径、404.02亿ROOT资产；在管样本94.0%投顾资产占比≥50%，但历史目标账户覆盖23.2%、风险匹配24.0%，近两年营销来源仅27.5%可追；内部29个独立技能仅15可直接运行，顾问机会未接真实客户闭环｜核心判断：且慢不缺用户、产品或AI能力，缺统一账户经营对象、共同账本与端到端责任｜多源异步快照不拼成单一漏斗；观察性分组不作因果归因；建议目标不是历史成绩",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "全盘诊断", "平台用户", "账户经营", "组织协作", "顾问服务", "AI小顾", "数据治理", "经营机制", "90天整改", "数据分析", "经营汇报", "HTML", "生产"],
    },
    {
      id: "qieman-traffic-conversion-marketing-plan-2026",
      groupId: "growth-insights",
      title: "且慢流量转化营销方案｜大众入口、富裕经营与 90 天增长闭环",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-traffic-conversion-marketing-plan-2026/",
      preview: "qieman-traffic-conversion-marketing-plan-2026.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-10-09T10:47:00+08:00",
      modifiedAt: "2026-10-09T11:28:00+08:00",
      source: "千问 × 豆包用户增长生产看板脱敏聚合快照（统一截止 2026-10-09 09:35:45 CST）× 全平台、小红书与微信广告只读聚合复核（2026-10-09 11:28 CST）×《金融产品网络营销管理办法》官方文本与答记者问｜平台自首个有效且慢注册 2016-05-27 起累计有效注册 3,787,215、人生首投 616,281 / 16.2727%、注册后买入用户 616,283、买入订单 48,106,722；官方产品上线日仍待产品档案确认｜全平台同窗注册 41,430、首投 2,083 / 5.0278%、买入订单 16,903；千问与豆包新注册用户级交集为 0，合计 15,172，占同窗注册 36.62%，但首投 11 人仅占同窗首投 0.53%，首投率 0.0725%｜小红书新注册 1、首投 0；微信广告注册回传 4，平台下单回传 11 人 / 15 笔重复下单，存量触点后交易不作渠道因果｜提出大众入口、富裕经营、官方平台承接、三类流量产品、渠道优先级、六项实验、90 天路线、北极星指标、RACI、合规红线、D-001 至 D-020 数据索引与发布自检｜公开脱敏经营研究，不含用户标识、内部阈值、私募信息、开户链接、联系方式或个性化金融建议；挑战值为实验假设，不是预测或收益承诺",
      access: "production",
      workType: "product-planning",
      tags: ["且慢", "流量增长", "转化漏斗", "富裕客群", "AI 小顾", "目标账户", "转介绍", "90 天计划", "金融营销合规", "数据分析", "HTML", "生产"],
    },
    {
      id: "oap-success-retrospective-2026-10-09",
      groupId: "reporting",
      title: "OAP 当前任务优先级｜90 天落地计划",
      url: "https://clairku.github.io/clair-ai-studio/reports/oap-success-retrospective-2026-10-09/",
      preview: "oap-success-retrospective-2026-10-09.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-10-09T12:10:00+08:00",
      source: "OAP 生产经营日序列截至 2026-10-08（部分日）× 千问渠道最新数据及问题语料截至 2026-10-09 09:35:45 × 渠道归因、微信转化、工具治理与阶段商业证据交叉复核｜阶段判断：能力开放、规模增长与超级入口分发已经成功；当前 P0 是把高需求问答变成持续任务、前置归因与单位经济性、把付费意向压成三个可买产品｜包含 P0/P1/P2、三类任务 MVP、四阶段 90 天计划、生死闸门、责任分工、周经营节奏、停止事项、数据索引与自检；管理阈值与已实现事实明确分开",
      access: "production",
      workType: "data-analysis",
      tags: ["OAP", "任务优先级", "90天计划", "阶段复盘", "经营分析", "千问", "用户留存", "商业化", "渠道归因", "单位经济性", "能力治理", "落地计划", "数据分析", "经营汇报", "HTML", "生产"],
    },
    {
      id: "qieman-insurance-zone-compliance-brief-2026-10-09",
      groupId: "knowledge",
      title: "且慢保险专区合规整改｜930 新规会前决策材料",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-insurance-zone-compliance-brief-2026-10-09/",
      preview: "qieman-insurance-zone-compliance-brief-2026-10-09.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-10-09T11:20:00+08:00",
      source: "八部门公告〔2026〕第9号《金融产品网络营销管理办法》× 互联网保险、保险销售行为、金融机构产品适当性、广告、个人信息、算法推荐与消费者保护｜保留17项法规/监管文件、14个流程节点、4个处罚案例、页面蓝图、24小时止血、2周重构、RACI与12项硬门槛｜新增盈米本体三层核验：5个线上入口、77个在售产品、6个启用计划；确认且慢侧实际承担问卷画像与匹配推荐，形成5项P0、7项P1、3项P2整改清单｜新增众安、中行/招行、蚂蚁保、携程和普通第三方五种保险经营/导流模式对标；商业规模与内部技术细节已脱敏不公开",
      access: "production",
      workType: "governance-review",
      tags: ["且慢", "保险专区", "930新规", "金融产品网络营销", "互联网保险", "适当性", "本体现况", "行业对标", "个人信息保护", "算法推荐", "广告合规", "合规整改", "治理审查", "HTML", "生产"],
    },
    {
      id: "l3-product-operating-plan-2026-10-09",
      groupId: "product-planning",
      title: "且慢高需求业务场景驱动的 L3 计划｜从问答到投资决策与陪伴闭环",
      url: "https://clairku.github.io/clair-ai-studio/reports/l3-product-operating-plan-2026-10-09/",
      preview: "l3-product-operating-plan-2026-10-09.png",
      pinned: true,
      position: 0,
      createdAt: "2026-10-09T10:30:00+08:00",
      source: "千问 × 且慢 AI 小顾生产数据快照（截至 2026-10-09 09:35:45 CST）× 豆包渠道行为数据｜千问 14,488 个绑定账户，新用户 11,909 位提问、71,273 个问题；基于实质性自发提问识别产品研究、市场洞察、交易执行、持仓诊断等需求方向，并以豆包存量用户行为作方向校验｜提出 3 项首批闭环：具体产品研究决策、市场/持仓事件陪伴、顾问机会执行；交易/赎回仅做分析—预演—显式确认，不做 AI 自主下单｜包含 L3 六段闭环、两项产品蓝图、五层底座、指标与五道上线门槛、90 天路线、RACI、第一周行动和 D-001 至 D-015 数据索引｜方向分类允许用户重叠；千问与豆包未跨渠道去重；行为数据不作 AI 因果归因；首季目标不是历史成绩",
      access: "production",
      workType: "product-planning",
      tags: ["且慢", "L3", "AI Agent", "产品研究", "持仓诊断", "投后陪伴", "顾问工作台", "高需求场景", "90天路线", "数据驱动", "产品规划", "治理", "HTML", "生产"],
    },
    {
      id: "ai-service-website-design-benchmark-2026-10-08",
      groupId: "ai-platform",
      title: "金融 AI 开放平台官网设计｜海内外 13 个平台竞品研究与产品蓝图",
      url: "https://clairku.github.io/clair-ai-studio/reports/ai-service-website-design-benchmark-2026-10-08/",
      preview: "ai-service-website-design-benchmark-2026-10-08.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-10-08T15:45:00+08:00",
      source: "Morningstar、LSEG、S&P Global/Kensho、FactSet、AlphaSense、Hebbia、Rogo、恒生聚源、东方财富 Choice、同花顺 iFinD、Wind、恒生电子与 Manus 共 13 个平台的官网、官方产品页与开发者文档｜按金融数据终端、金融 AI 研究、金融技术开放平台、任务式 Agent 交互参照四层重构｜覆盖 MCP、Skill、Agent、数据服务、案例、试用、POC、服务开通、工具与广场、个人中心、积分/用量、统计与服务治理｜输出 8 项核心判断、13 家对标矩阵、真实官网视觉证据、四层产品架构、三类用户路径、14 张页面蓝图、广场卡片规范、用量账本、服务管理、视觉方向与 12 周路线｜仅使用公开资料；评分与转化提升幅度为研究判断和实验目标，不代表平台官方结论",
      access: "production",
      workType: "competitive-research",
      tags: ["金融 AI", "开放平台", "官网设计", "MCP", "Skills", "Agents", "金融数据", "能力广场", "积分", "服务治理", "竞品调研", "产品规划", "HTML", "生产"],
    },
    {
      id: "ifast-corporation-deep-dive-2026-09-28",
      groupId: "reporting",
      title: "奕丰 iFAST 全景深度报告｜从基金超市到跨境金融操作系统",
      url: "https://clairku.github.io/clair-ai-studio/reports/ifast-corporation-deep-dive-2026-09-28/",
      preview: "ifast-corporation-deep-dive-2026-09-28.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-28T15:20:00+08:00",
      source: "iFAST 2025 审计年报、2Q/1H2026 业绩材料、官网业务与牌照页面、管理层资料、eMPF 政府文件与监管公告、DBS/UOBKH 券商研究交叉验证｜系统拆解 B2B/B2C 财富平台、数字银行与支付、ePension、信托、资管、Fintech Solutions、组织治理、AI 技术栈、25 年发展历程、财务质量与 2030 目标｜明确区分公司披露、政府/监管证据、外部研究与分析推断；公开资料研究，不含内部客户、交易或持仓数据",
      access: "production",
      workType: "competitive-research",
      tags: ["iFAST", "奕丰", "金融科技", "财富管理", "数字银行", "养老金", "ePension", "AI", "组织治理", "经营分析", "竞品调研", "HTML", "生产"],
    },
    {
      id: "peng-signals-learning-station-2026-09-28",
      groupId: "knowledge",
      title: "PENG SIGNALS｜买方投顾与财富科技学习站",
      url: "https://clairku.github.io/clair-ai-studio/reports/peng-signals-learning-station-2026-09-28/",
      preview: "peng-signals-learning-station-2026-09-28.png",
      pinned: true,
      position: 0,
      createdAt: "2026-09-28T11:35:00+08:00",
      source: "本机微信迁移目录可见资料盘点 × 官方原始来源恢复 × 中文精读与体系化提炼｜新增三栏导读：报告/资料时间线与主题标签、中文翻译和重点、原始出处同屏浏览｜276 个可见文件均已建立本地清单和 SHA-256；127 个文档/压缩包，89 份 PDF 共 1,412 页，19 个核心材料卡｜公开版只呈现原创摘要、统计结论与发布机构官方入口，不上传微信群截图、成员信息、内部会议、合同、客户/业务数据或限制分发原件｜群聊数据库未解密，精确讨论时间与逐字原文尚未冒充为完整记录",
      access: "production",
      workType: "competitive-research",
      tags: ["PENG", "买方投顾", "RIA", "财富科技", "AI", "学习站", "研究资料", "知识治理", "证据分层", "原文恢复", "HTML", "生产"],
    },
    {
      id: "altruist-hazel-agent-case-study-2026-09-28",
      groupId: "product-planning",
      title: "Altruist × Hazel 双智能体深度案例｜从税务切口到全域金融规划",
      url: "https://clairku.github.io/clair-ai-studio/reports/altruist-hazel-agent-case-study-2026-09-28/",
      preview: "altruist-hazel-agent-case-study-2026-09-28.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-28T14:35:00+08:00",
      source: "Altruist / Hazel / Vanguard 官方公告、产品页、定价、法律条款与信任中心 × GIC 融资公告 × T3 2026 顾问软件调查 × Axios / Bloomberg 独立报道｜同时研究 Hazel 系列第一个税务规划智能体与第二个金融规划智能体，拆解客户上下文层、AI 编排、确定性计算、人类审核、数据留存、建议边界、定价升级与 Vanguard 并购逻辑｜校正：收购尚待交割、46 亿美元为媒体口径、ZDR 仅针对模型提供商、6.30% 为调查受访者使用份额；公开资料研究，不含内部客户与交易数据",
      access: "production",
      workType: "competitive-research",
      tags: ["Altruist", "Hazel", "Vanguard", "金融规划", "税务规划", "AI Agent", "顾问工作台", "确定性计算", "数据治理", "合规", "并购", "竞品调研", "HTML", "生产"],
    },
    {
      id: "investor-behavior-correction-system-2026-09-28",
      groupId: "growth-insights",
      title: "投资者行为分析与矫正｜方法治理与产品闭环",
      url: "https://clairku.github.io/clair-ai-studio/reports/investor-behavior-correction-system-2026-09-28/",
      preview: "investor-behavior-correction-system-2026-09-28.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-28T10:45:00+08:00",
      source: "接管 Cursor 未完成项目｜复原行为体检、晨星与嘉信研究页、内部量化比较页及本体复核任务｜补齐正式构建源与自动验证门｜修正合成数据身份、收益偏离命名、缺失值填充、处置效应主公式、跟车归属与默认勾选等方法和合规问题｜公开安全版不新增客户、交易、持仓、精确客群规模、内部库表或权限信息",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "投资者行为", "行为金融", "纠偏", "数据分析", "产品闭环", "本体", "合规", "Cursor接管", "HTML", "生产"],
    },
    {
      id: "qieman-four-money-redesign-2026-09-24",
      groupId: "product-planning",
      title: "且慢「投顾」Tab · 四笔钱改造｜投顾 2.0 服务区 + 四笔钱风险货架（晨星风险分）+ 严选 + 搜产品 + AI 小顾 + 工具卡片",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-four-money-redesign-2026-09-24/",
      preview: "qieman-four-money-redesign-2026-09-24.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-24T15:50:00+08:00",
      source: "依据《四笔钱改造方案》原型做成单机可交互的高保真效果图：顶部投顾 2.0 服务区（投资规划滑块 / 养老规划三输入测算 / 其他目标 / 先规划资金，直接嵌入生产微应用）｜且慢四笔钱货架整合「策略风险分布」地图：横轴晨星风险分 0–100（五档阈值同账户诊断），拖动双端滑块按 1 分颗粒度筛选，四笔钱策略全部带名称、定制方案系列以淡金落点 + 最优点标注，「哪个适合我」读取用户舒适区 comfortRange；四个分类下滑吸顶｜严选策略独立横滑入口 + 列表页（分组 / 风险五档 / 机构 / 排序），并可在地图切「四笔钱 + 严选」｜升级版搜产品：历史 · 热搜 · 按场景找 · 联想 · 分组结果（策略 / 主理机构 / 基金 / 工具 / 保险 / 内容）· 风险五档 facet · 场景理解 · 问小顾｜AI 小顾悬浮条轮播提问，点文字编辑、点箭头带问进入小顾 3.0 全页（首屏问候 / 快捷入口 / 线上 38 条推荐问题 / 打字式回复 + 推荐策略卡）｜应用工具 16 项真实工具（每日估值 09-23、市场温度计、账户诊断、攒钱计划…）+ 添加工具库 + 排序｜「了解四笔钱」介绍页补齐代表产品 / 比例建议 / FAQ｜所有跳转以内嵌 iframe 打开生产页面｜货架 12 卡 + 保险 7 计划 + 严选 16 只、收益指标口径、页面 URL、小顾图标均取自 2026-09-24 生产环境（盈米本体只读查询，收益截至 09-23 净值日）；26 只策略晨星风险分为按持仓穿透的口径估算值（权威值在 MaxCompute fdp_cdm.dwd_model_portfolio_risk_score_1d_full）｜页面底部附生产页面能力盘点：了解四笔钱 / 四笔钱规划 / 策略风险字段 / 舒适区 / 搜索 / 严选 / 工具 / 小顾 的现状、缺口与补齐方案",
      access: "production",
      workType: "product-demo",
      tags: ["且慢", "投顾 Tab", "四笔钱", "晨星风险分", "风险地图", "严选策略", "搜产品", "AI 小顾", "工具卡片", "了解四笔钱", "生产数据", "能力盘点", "交互原型", "HTML", "生产"],
    },
    {
      id: "all-ai-output-publication-audit-2026-09-24",
      groupId: "reporting",
      title: "所有 AI 成果报告｜发布完整性复核",
      url: "https://clairku.github.io/clair-ai-studio/reports/all-ai-output-publication-audit-2026-09-24/",
      preview: "all-ai-output-publication-audit-2026-09-24.svg",
      pinned: true,
      createdAt: "2026-09-24T11:30:00+08:00",
      source: "Claude / Cursor 2026-09-22 后 11 个顶层任务 + 2026-09 以来 77 个高置信成品路径 + Clair 最新工作台目录与线上状态复核｜按聊过、本地有文件、工作台登记、Pages 在线四层对账｜识别 1 份可公开补发方案、1 份仍在修改的 Demo、3 份敏感内部材料与 2 份非独立报告切片｜明确公开 GitHub Pages 的逐件脱敏边界",
      access: "production",
      workType: "reporting",
      tags: ["AI成果", "Claude", "Cursor", "发布审计", "完整性", "隐私边界", "经营汇报", "HTML", "生产"],
    },
    {
      id: "qieman-cashflow-product-holding-redesign-2026-09-22",
      groupId: "product-planning",
      title: "且慢现金流型策略｜产品页与持仓页优化公开评审版",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-cashflow-product-holding-redesign-2026-09-22/",
      preview: "qieman-cashflow-product-holding-redesign-2026-09-22.svg",
      pinned: false,
      createdAt: "2026-09-22T13:36:00+08:00",
      source: "Cursor 产品方案与交互 Demo 补发｜围绕月月分红与生生不息，区分收益分配和规则定取，重构产品页机制说明、持仓现金流视图、到账时间轴、账单目标、本金健康提示与三阶段落地路线｜公开版移除真实账户分红轨迹、内部接口、代码路径与经营数据；所有金额和图表均为界面示例，不构成收益承诺或投资建议",
      access: "production",
      workType: "product-planning",
      tags: ["且慢", "月月分红", "生生不息", "现金流", "持仓页", "产品页", "交互Demo", "合规", "HTML", "生产"],
    },
    {
      id: "qieman-pension-unification-2026-09-22",
      groupId: "pension-planning",
      title: "且慢养老统一方案｜一套目标账户 × 多套投研引擎",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-pension-unification-2026-09-22/",
      preview: "qieman-pension-unification-2026-09-22.svg",
      pinned: true,
      createdAt: "2026-09-22T13:40:00+08:00",
      source: "SOUL养老专区1.0/2.0与投顾2.0历史材料 + 2026-08生产漏斗 + 2026-09-21最新内部快照 + VESTA养老目标账户方案交叉验证｜主张不再平行建设第二套养老体系，而是统一为一个养老目标账户、一条服务主线、多套受治理投研引擎与角色化产品货架｜公开安全版已将最新内部精确数值区间化，并明确缺失证据与实时复核项",
      access: "production",
      workType: "product-planning",
      tags: ["且慢", "养老规划", "目标账户", "投研", "产品治理", "产品规划", "经营汇报", "HTML", "生产"],
    },
    {
      id: "weekly-ai-output-audit-2026-09-22",
      groupId: "reporting",
      title: "Claude × Cursor 近一周产出总览｜发布与分类对账",
      url: "https://clairku.github.io/clair-ai-studio/reports/weekly-ai-output-audit-2026-09-22/",
      preview: "weekly-ai-output-audit-2026-09-22.svg",
      pinned: false,
      createdAt: "2026-09-22T10:40:00+08:00",
      source: "2026-09-15—09-22 本机 Claude 33 个顶层会话 + Cursor 27 个 Composer 逐项核验｜60 个原始会话合并为 24 条工作流｜区分聊过、本机有文件、已进入工作台、线上可访问四个状态｜14 条此前已上线或已部署，6 份缺口成果本轮补发，实名持仓分析保留私有｜新增投顾工作台、养老规划、市场信号三个一级主题并迁入历史成果",
      access: "production",
      workType: "reporting",
      tags: ["Claude", "Cursor", "产出盘点", "发布对账", "经营汇报", "HTML", "生产"],
    },
    {
      id: "ycc-oap-upgrade-package-2026-09-22",
      groupId: "ai-platform",
      title: "YCC × OAP 升级方案包｜统一帐号、积分与官网 Demo",
      url: "https://clairku.github.io/clair-ai-studio/reports/ycc-oap-upgrade-package-2026-09-22/",
      preview: "ycc-oap-upgrade-package-2026-09-22.svg",
      pinned: false,
      createdAt: "2026-09-22T10:25:00+08:00",
      source: "Cursor 本地方案三件套补发｜01 YCC 盈米商业服务中枢业务与管理汇报全景；02 OAP 官网接入 YCC 帐号体系、积分权益、存量迁移与分期实施方案；03 升级版官网交互 Demo｜手机号、API Key 与机构口令均为掩码或 Mock；积分、价格、权益包与节奏是评审假设，不代表已上线能力或正式商业条款",
      access: "production",
      workType: "product-planning",
      tags: ["YCC", "OAP", "统一帐号", "积分", "官网", "产品规划", "交互 Demo", "HTML", "生产"],
    },
    {
      id: "qieman-dividend-holding-plan-2026-09-22",
      groupId: "product-planning",
      title: "且慢分红场景持仓页优化｜月月分红 × 生生不息",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-dividend-holding-plan-2026-09-22/",
      preview: "qieman-dividend-holding-plan-2026-09-22.svg",
      pinned: false,
      createdAt: "2026-09-22T10:20:00+08:00",
      source: "Claude 产品方案补发｜围绕月月分红与生生不息两类现金流产品，重构买入后持仓页：被动月薪、财务自由度、分红 / 定取账本、目标进度、到账预期与持续持有动机｜示例金额、预计分红与收益均为界面演示，不构成收益承诺或投资建议",
      access: "production",
      workType: "product-planning",
      tags: ["且慢", "月月分红", "生生不息", "持仓页", "现金流", "产品规划", "HTML", "生产"],
    },
    {
      id: "dividend-income-product-competitive-research-2026-09-22",
      groupId: "product-planning",
      title: "收息越薪竞品调研｜被动月薪与收息账本设计",
      url: "https://clairku.github.io/clair-ai-studio/reports/dividend-income-product-competitive-research-2026-09-22/",
      preview: "dividend-income-product-competitive-research-2026-09-22.svg",
      pinned: false,
      createdAt: "2026-09-22T09:44:00+08:00",
      source: "Cursor 基于用户截图与公开网页完成的竞品拆解｜分析被动月薪、工资替代率、分红日历、年度派息预测、目标进度与账本机制，并给出对且慢现金流产品和持仓陪伴的可落地启发｜产品主体未披露处明确标注未确认",
      access: "production",
      workType: "competitive-research",
      tags: ["竞品调研", "收息越薪", "被动月薪", "收息账本", "现金流", "产品设计", "HTML", "生产"],
    },
    {
      id: "tmeet-cli-user-guide-2026-09-21",
      groupId: "ai-workbench",
      title: "腾讯会议 CLI｜非技术上手手册",
      url: "https://clairku.github.io/clair-ai-studio/reports/tmeet-cli-user-guide-2026-09-21/",
      preview: "tmeet-cli-user-guide-2026-09-21.svg",
      pinned: false,
      createdAt: "2026-09-21T10:35:00+08:00",
      source: "Claude 本机实测整理｜面向非技术同事说明安装、OAuth 登录、创建 / 查询会议、录制、纪要、转写、权限排错与注销授权｜公开页不含本机授权文件、会议号、录制内容或登录凭证",
      access: "production",
      workType: "product-demo",
      tags: ["腾讯会议", "CLI", "使用手册", "AI 工作台", "OAuth", "安全", "HTML", "生产"],
    },
    {
      id: "xingyao-etf-skills-research-2026-09-11",
      groupId: "research",
      title: "星耀数智 ETF Skills｜工具、生态与产品深度调研",
      url: "https://clairku.github.io/clair-ai-studio/reports/xingyao-etf-skills-research-2026-09-11/",
      preview: "xingyao-etf-skills-research-2026-09-11.svg",
      pinned: false,
      createdAt: "2026-09-15T11:27:00+08:00",
      source: "Claude 临时 HTML 恢复补发｜从 ETF 年会现场 PPT 出发，交叉核对银河证券官网、定期报告、主流媒体与开发者社区；盘点星耀数智 AmazingData SDK 工具面、开通门槛、第三方 Skill 包与竞品路线｜对 9 项仅见 PPT 的指标明确标注无法公开复核，不将会议口径升级为已证实事实",
      access: "production",
      workType: "competitive-research",
      tags: ["银河证券", "星耀数智", "ETF", "Skills", "竞品调研", "工具实测", "HTML", "生产"],
    },
    {
      id: "wb-customer-360",
      groupId: "ai-workbench",
      title: "客户 360° 引擎 · 顾问工作台",
      url: "https://clairku.github.io/clair-ai-studio/apps/yingmi-advisor-workbench-2026-09-10/customer-360.html",
      preview: "wb-customer-360.svg",
      pinned: false,
      createdAt: "2026-09-21T18:40:00+08:00",
      source: "全景客户视图：资产、交易、风险、陪伴一屏聚合",
      access: "production",
      workType: "product-demo",
      tags: ["客户360", "顾问工作台", "客户视图", "交互原型"],
    },
    {
      id: "wb-customer-360-cockpit",
      groupId: "ai-workbench",
      title: "客户 360° 驾驶舱 · 顾问工作台",
      url: "https://clairku.github.io/clair-ai-studio/apps/yingmi-advisor-workbench-2026-09-10/customer-360-cockpit.html",
      preview: "wb-customer-360-cockpit.svg",
      pinned: false,
      createdAt: "2026-09-21T18:37:00+08:00",
      source: "顾问侧客户经营驾驶舱：待办、机会、风险预警",
      access: "production",
      workType: "product-demo",
      tags: ["客户360", "驾驶舱", "顾问工作台", "交互原型"],
    },
    {
      id: "wb-qieman-market-signal",
      groupId: "ai-workbench",
      title: "市场信号灯 · 且慢",
      url: "https://clairku.github.io/clair-ai-studio/apps/yingmi-advisor-workbench-2026-09-10/qieman-market-signal.html",
      preview: "wb-qieman-market-signal.svg",
      pinned: false,
      createdAt: "2026-09-21T18:34:00+08:00",
      source: "市场情绪与信号可视化，辅助沟通与陪伴",
      access: "production",
      workType: "product-demo",
      tags: ["市场信号", "且慢", "投研", "可视化"],
    },
    {
      id: "wb-qieman-pension-planner",
      groupId: "ai-workbench",
      title: "养老规划 · 且慢",
      url: "https://clairku.github.io/clair-ai-studio/apps/yingmi-advisor-workbench-2026-09-10/qieman-pension-planner.html",
      preview: "wb-qieman-pension-planner.svg",
      pinned: false,
      createdAt: "2026-09-21T18:31:00+08:00",
      source: "养老资金规划用户端交互原型",
      access: "production",
      workType: "product-demo",
      tags: ["养老规划", "且慢", "养老金", "交互原型"],
    },
    {
      id: "wb-qieman-pension-dashboard",
      groupId: "ai-workbench",
      title: "颐养天年经营简报 · 2026年9月",
      url: "https://clairku.github.io/clair-ai-studio/apps/yingmi-advisor-workbench-2026-09-10/qieman-pension-dashboard.html",
      preview: "wb-qieman-pension-dashboard.svg",
      pinned: false,
      createdAt: "2026-09-21T18:28:00+08:00",
      source: "管理规模、资金流、客户增长与经营行动",
      access: "production",
      workType: "product-demo",
      tags: ["养老", "颐养天年", "经营简报", "增长洞察"],
    },
    {
      id: "wb-qieman-pension-strategy-brief",
      groupId: "ai-workbench",
      title: "颐养天年 · 养老策略业务解读",
      url: "https://clairku.github.io/clair-ai-studio/apps/yingmi-advisor-workbench-2026-09-10/qieman-pension-strategy-brief.html",
      preview: "wb-qieman-pension-strategy-brief.svg",
      pinned: false,
      createdAt: "2026-09-21T18:25:00+08:00",
      source: "养老钱如何随年龄自动降风险（去技术术语版）",
      access: "production",
      workType: "product-demo",
      tags: ["养老", "策略解读", "业务", "陪伴"],
    },
    {
      id: "wb-vesta-pension-engine-analysis",
      groupId: "ai-workbench",
      title: "VESTA 养老测算引擎 · 规则解析",
      url: "https://clairku.github.io/clair-ai-studio/apps/yingmi-advisor-workbench-2026-09-10/vesta-pension-engine-analysis.html",
      preview: "wb-vesta-pension-engine-analysis.svg",
      pinned: false,
      createdAt: "2026-09-21T18:22:00+08:00",
      source: "VESTA 三段式规则与参数审计、登录态实测",
      access: "production",
      workType: "product-demo",
      tags: ["VESTA", "养老测算", "规则审计", "投研"],
    },
    {
      id: "wb-wechat-ai-dashboard",
      groupId: "ai-workbench",
      title: "微信 AI 能力调用看板",
      url: "https://clairku.github.io/clair-ai-studio/apps/yingmi-advisor-workbench-2026-09-10/wechat-ai-dashboard.html",
      preview: "wb-wechat-ai-dashboard.svg",
      pinned: false,
      createdAt: "2026-09-21T18:19:00+08:00",
      source: "微信 AI 能力调用量与承接效果监测",
      access: "production",
      workType: "product-demo",
      tags: ["微信AI", "调用看板", "增长", "数据"],
    },
    {
      id: "wb-ontology-explorer",
      groupId: "ai-workbench",
      title: "盈米本体浏览器 · Ontology",
      url: "https://clairku.github.io/clair-ai-studio/apps/yingmi-advisor-workbench-2026-09-10/ontology-explorer.html",
      preview: "wb-ontology-explorer.svg",
      pinned: false,
      createdAt: "2026-09-21T18:16:00+08:00",
      source: "盈米知识图谱与业务概念的可视化浏览",
      access: "production",
      workType: "product-demo",
      tags: ["本体", "知识图谱", "Ontology", "可视化"],
    },
    {
      id: "wb-index-dark",
      groupId: "ai-workbench",
      title: "新一代顾问工作台 · 墨玉深色版",
      url: "https://clairku.github.io/clair-ai-studio/apps/yingmi-advisor-workbench-2026-09-10/index-dark.html",
      preview: "wb-index-dark.svg",
      pinned: false,
      createdAt: "2026-09-21T18:13:00+08:00",
      source: "深夜交易室质感的工作台皮肤（全宋体）",
      access: "production",
      workType: "product-demo",
      tags: ["顾问工作台", "深色版", "主视觉", "交互原型"],
    },
    {
      id: "qieman-pension-product-analysis-2026-09-21",
      groupId: "growth-insights",
      title: "且慢养老产品数据分析｜颐养天年专项",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-pension-product-analysis-2026-09-21/",
      preview: "qieman-pension-product-analysis-2026-09-21.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-24T09:00:00+08:00",
      source: "2026-09-21 原始养老产品数据报告的完整工作台副本｜覆盖开户、签约、交易、保有、资金流、用户年龄与风险等级、养老产品持仓、账户收益及样例组合表现｜公开脱敏版已移除内部地址、访问凭证、库表字段、接口与个人身份信息｜历史业绩不代表未来，不构成收益承诺或投资建议｜2026-09-24 经用户明确授权发布",
      access: "production",
      workType: "analysis",
      tags: ["且慢", "养老", "颐养天年", "个人养老金", "经营分析", "用户画像", "资金流", "资产规模", "历史业绩", "数据报告", "HTML", "生产"],
    },
    {
      id: "doubao-user-conversion-cases-2026-09-20",
      groupId: "growth-insights",
      title: "豆包用户转化个例分析",
      url: "https://clairku.github.io/clair-ai-studio/reports/doubao-user-conversion-cases-2026-09-20/",
      preview: "doubao-user-conversion-cases-2026-09-20.svg",
      pinned: false,
      createdAt: "2026-09-20T09:00:00+08:00",
      source: "生产数据库逐人核验｜新投、首投、新户首投和老户唤回均含钱包充值与银行卡直付产品｜老户唤回拆分为首次入金、清仓后重新入金｜截止时间、人数和金额以页面最新快照为准",
      access: "production",
      workType: "analysis",
      tags: ["用户增长与数据洞察"],
    },
    {
      id: "qianwen-first-investor-cases-2026-09-17",
      groupId: "growth-insights",
      title: "千问用户转化个例分析",
      url: "https://clairku.github.io/clair-ai-studio/reports/qianwen-first-investor-cases-2026-09-17/",
      preview: "qianwen-first-investor-cases-2026-09-17.svg",
      pinned: false,
      createdAt: "2026-09-17T09:00:00+08:00",
      source: "生产数据库逐人核验｜新投、首投、新户首投和老户唤回均含钱包充值与银行卡直付产品｜老户唤回拆分为首次入金、清仓后重新入金｜截止时间、人数和金额以页面最新快照为准",
      access: "production",
      workType: "analysis",
      tags: ["用户增长与数据洞察"],
    },
    {
      id: "qianwen-user-question-detail-2026-09-05",
      groupId: "growth-insights",
      title: "千问用户提问明细分析",
      url: "https://clairku.github.io/clair-ai-studio/reports/qianwen-user-question-detail-2026-09-05/",
      preview: "qianwen-user-question-detail-2026-09-05.svg",
      pinned: false,
      createdAt: "2026-09-05T09:00:00+08:00",
      source: "千问用户提问明细分析",
      access: "production",
      workType: "analysis",
      tags: ["用户增长与数据洞察"],
    },
    {
      id: "qieman-ai-practice-sharing-blue-2026-08-13",
      groupId: "xiaogu",
      title: "且慢 AI 实践分享 · 视觉报告",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-ai-practice-sharing-blue-2026-08-13/",
      preview: "qieman-ai-practice-sharing-blue-2026-08-13.svg",
      pinned: false,
      createdAt: "2026-08-13T09:00:00+08:00",
      source: "且慢 AI 实践分享 · 视觉报告",
      access: "production",
      workType: "analysis",
      tags: ["AI 产品与顾问服务"],
    },
    {
      id: "yingmi-oap-project-report-2026-08-03",
      groupId: "ai-platform",
      title: "盈米 OAP 项目报告",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-oap-project-report-2026-08-03/",
      preview: "yingmi-oap-project-report-2026-08-03.svg",
      pinned: false,
      createdAt: "2026-08-03T09:00:00+08:00",
      source: "盈米 OAP 项目报告",
      access: "production",
      workType: "analysis",
      tags: ["AI 开放平台与生态"],
    },
    {
      id: "qieman-mcp-account-lite-2026-09-21",
      groupId: "ai-platform",
      title: "盈米 MCP 个人中心 · 机构版精简方案｜合约范围内管账号、分限额",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-mcp-account-lite-2026-09-21/",
      preview: "qieman-mcp-account-lite-2026-09-21.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-21T18:20:00+08:00",
      source: "按业务反馈二次精简：去掉名字前的头像、顶部说明条与多余标签，表格只留 成员 / 状态 / 积分（已用 / 分配）/ 限额 / 效期，操作改为 编辑 · 暂停 · 移除 图标｜机构配额一眼看清：账号 8/20，积分 500,000 = 已用 165,890 + 已分配未用 123,910 + 待分配 220,000，效期与剩余天数｜管理员在盈米按约定开通的账号数、总积分、效期范围内新增 / 编辑 / 暂停 / 移除账号，为每个账号设积分额度与可选的日 / 月限额，表单校验 分配 ≤ 待分配、效期 ≤ 合约、日限 ≤ 月限 ≤ 额度｜移除后未用额度回到待分配，已用积分保留在「已移除」页签与用量「按账号」表中留档，累计口径与左侧「已用」一致｜成员视图与现有个人版同布局，配额卡改为机构分配的积分 / 今日 / 本月 / 效期｜沿用生产页蓝色系，单文件零依赖，mock 数据",
      access: "production",
      workType: "product-demo",
      tags: ["盈米 MCP", "AI 开放平台", "个人中心", "机构版", "账号管理", "积分额度", "日限额", "月限额", "合约配额", "精简方案", "交互原型", "HTML", "生产"],
    },
    {
      id: "qieman-mcp-account-redesign-2026-09-21",
      groupId: "ai-platform",
      title: "盈米 MCP 个人中心重设计｜个人版 · 团队版 · 企业版账号与积分管理",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-mcp-account-redesign-2026-09-21/",
      preview: "qieman-mcp-account-redesign-2026-09-21.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-21T16:05:00+08:00",
      source: "以 qieman.com/mcp/account 现有个人中心（身份 / API Key / 配额｜MCP · Skills → 工具 / 配置 / 统计）为骨架重设计｜新增团队版与企业版账户模型：席位 + 积分额度（一次性 / 月度重置）+ 使用期限 + 工具范围，口令（席位激活 / 积分追加 / 期限延长）一次有效可作废可重发｜管理员：概览、账号与成员、积分与额度、口令管理、用量统计（成员 / 部门 / 工具 / 平台四维 + 热力 + 明细下钻）、申请审批、接入配置、套餐与账单、审计日志（企业版）｜成员：我的额度 / 期限 / 用量 / 申请，待激活口令兑换引导｜5 个演示视角切换，单文件零依赖，全部 mock 数据，计费口径与价格为占位假设",
      access: "production",
      workType: "product-demo",
      tags: ["盈米 MCP", "AI 开放平台", "个人中心", "团队版", "企业版", "账号管理", "积分额度", "口令", "用量统计", "权限", "审计日志", "交互原型", "HTML", "生产"],
    },
    {
      id: "qieman-pension-planner-2026-09-21",
      groupId: "product-planning",
      title: "且慢养老规划｜统一工具原型与 VESTA 规则审计",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-pension-planner-2026-09-21/",
      preview: "qieman-pension-planner-2026-09-21.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-21T21:30:00+08:00",
      source: "2026-09-21 VESTA 养老资金流构建页面登录态实测与当前前端规则核验 + 且慢历年养老计算器、养老专区、养老方案、多养老账户、税优账户与产品路径梳理 + 个人养老金现行政策核对｜交付可交互用户端原型、三段式 VESTA 规则与参数审计、旧能力去留表、统一计划对象、账户分桶、产品可选路由和分期实施方案｜明确服务端蒙特卡洛参数未披露，页面试算不构成收益承诺或产品推荐｜公开脱敏，不含账号、客户数据、内部接口或私有产品代码",
      access: "production",
      workType: "product-planning",
      tags: ["且慢", "养老规划", "养老计算器", "个人养老金", "税优账户", "多账户", "颐养天年", "FOF", "保险", "VESTA", "资金流", "蒙特卡洛", "产品规划", "交互原型", "规则审计", "HTML", "生产"],
    },
    {
      id: "ai-native-advisor-workbench-v1-2-review-2026-09-17",
      groupId: "product-planning",
      title: "AI-Native 投顾工作台 V1.2｜完整评审与优化方案",
      url: "https://clairku.github.io/clair-ai-studio/reports/ai-native-advisor-workbench-v1-2-review-2026-09-17/",
      preview: "ai-native-advisor-workbench-v1-2-review-2026-09-17.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-17T18:10:00+08:00",
      source: "用户提供的 AI-Native 投顾工作台高保真 Demo V1.2（单文件 HTML，19,746 行 / 1,002,797 字节，SHA-256 aba6fd78…7493951）+ 2026-09-17 本地浏览器交互走查与源文件静态检查｜覆盖首页、任务中心、客户管理、资料库、报告与工具、数据看板、技能仓库、客户 360、持仓、角色权限与 AI 上下文联动｜区分已验证界面、纯前端模拟、尚未连接和生产未验证能力｜提出 12 项 P0/P1/P2 问题、目标架构、统一对象模型、三条黄金服务链路、V1.3 / Pilot / V2.0 路线图与验收指标｜公开脱敏，不含源文件、本地路径、真实客户、账号、密钥、内部地址或未授权数据",
      access: "production",
      workType: "requirement-review",
      tags: ["AI Native", "投顾工作台", "顾问作业", "产品评审", "需求评审", "客户360", "任务中心", "AI副驾", "报告工作坊", "权限治理", "证据链", "数据口径", "产品路线图", "高保真Demo", "HTML", "生产"],
    },
    {
      id: "pms-system-deep-dive-2026-09-16",
      groupId: "research",
      title: "PMS 组合运营管理系统｜全景深度调研",
      url: "https://clairku.github.io/clair-ai-studio/reports/pms-system-deep-dive-2026-09-16/",
      preview: "pms-system-deep-dive-2026-09-16.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-16T19:20:00+08:00",
      source: "PMS 系统/产品/研发/测试档案 + 2026 年更新与 Sprint 81–92 + 生产入口登录门核验｜8 个一级业务域、99 个策略管理员页面节点、39 个平台管理扩展页面、137 条主流程场景｜补全产品定位、六层框架、2021–2026 演进、多租户三层用户角色、系统关系、17 个能力域、8 类数据对象与 30+ 指标公式｜已上线、历史确认、规划和未确认项分级；未获取当前活跃用户数，不含客户数据、凭据、内部地址、人员或租户代码",
      access: "production",
      workType: "investment-research",
      tags: ["PMS", "组合管理", "策略管理", "调仓", "发车", "风控", "账户运营", "多租户", "产品定位", "产品框架", "路线图", "功能盘点", "指标公式", "系统关系", "深度调研", "HTML", "生产"],
    },
    {
      id: "tws-advisor-workbench-deep-dive-2026-09-16",
      groupId: "research",
      title: "启明 TWS 顾问工作台｜全景深度调研",
      url: "https://clairku.github.io/clair-ai-studio/reports/tws-advisor-workbench-deep-dive-2026-09-16/",
      preview: "tws-advisor-workbench-deep-dive-2026-09-16.png",
      pinned: true,
      position: 0,
      createdAt: "2026-09-16T21:20:00+08:00",
      source: "2026-09-16 当前 TWS 前端页面骨架、路由、字段和状态文案复核 + 2023–2026 产品规划、系统架构与 Sprint 73/81/83/84/86 测试验收 + 收益与风险指标口径资料｜盘点 8 个一级域、14 个完整能力域、90+ 功能与工具项、14 类关键数据对象和 30 项核心指标公式｜补全产品定位、六层框架、2020–2026 迭代历程、角色与用户边界、ECIF/SCRM/VESTA/CORAL/PMS/AAP/AMS/交易/App/H5/OAP/MCP/Agent 系统关系及下一阶段路线图｜当前账号内实页未登录，租户权限、真实用户规模、MAU/WAU 与未披露评分公式不作推断｜公开脱敏，不含客户、账户、资产、交易、密钥、内部地址或私有商业数据",
      access: "production",
      workType: "product-planning",
      tags: ["启明", "TWS", "顾问工作台", "财富管理", "买方投顾", "产品定位", "产品框架", "产品路线图", "迭代历程", "用户分析", "系统关系", "功能盘点", "数据字典", "指标公式", "任务中心", "智能客群", "报告与投后", "投资规划", "APC", "MPRS", "AI Native", "深度调研", "HTML", "生产"],
    },
    {
      id: "global-ai-advice-advisor-copilot-cases-2026-09-16",
      groupId: "research",
      title: "全球智能投顾与顾问 AI 副驾｜16 家经典案例",
      url: "https://clairku.github.io/clair-ai-studio/reports/global-ai-advice-advisor-copilot-cases-2026-09-16/",
      preview: "global-ai-advice-advisor-copilot-cases-2026-09-16.png",
      pinned: true,
      position: 0,
      createdAt: "2026-09-16T19:10:00+08:00",
      source: "截至 2026-09-16 的 30+ 条公司官网、监管披露、年报、投资者关系材料与当事方确认媒体证据｜逐条核查用户提供的 Morgan Stanley、Vanguard、BlackRock、Betterment、LPL × Anthropic、OpenAI × Roi/Hiro 两张原图｜分为 8 家直接面向投资者的智能投顾与 8 家顾问 AI 副驾，每家独立一页，区分已上线、试点、Coming Soon、公司自报与未证实口径｜公开行业研究，不含客户数据或内部敏感信息",
      access: "production",
      workType: "competitive-research",
      tags: ["智能投顾", "AI 投顾", "财富管理", "顾问副驾", "Robo Advisor", "Morgan Stanley", "BlackRock", "Vanguard", "Betterment", "Wealthfront", "LPL", "UBS", "Morningstar", "Envestnet", "OpenAI", "竞品调研", "事实核查", "HTML", "生产"],
    },
    {
      id: "vesta-system-deep-dive-2026-09-16",
      groupId: "research",
      title: "VESTA 盈米投研系统｜全景深度调研 v3",
      url: "https://clairku.github.io/clair-ai-studio/reports/vesta-system-deep-dive-2026-09-16/",
      preview: "vesta-system-deep-dive-2026-09-16.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-20T17:20:00+08:00",
      source: "VESTA 2025 年度汇报与一期/二期结项材料 + 2026-09-20 原生 MCP 123 项当前目录与高级权限定向回归 + 2026-07-08 登录态网页实勘 + 2026-09-15 在线 MCP 119 项全量验证基线 + 2026-09-02 指标公式口径审计 + VESTA 官方规划/技术/API/测试/发布材料｜新增高级权限真实只读组合链路、已发布研报目录与私有云盘拒绝边界，明确网页会话与 MCP 身份分离｜14 个系统能力域，整理 30+ 核心指标与公式｜公开脱敏，不含账号、密钥、对象名称/代码、持仓数值、私有云盘、内部域名或研报正文",
      access: "production",
      workType: "investment-research",
      tags: ["VESTA", "投研系统", "高级权限", "权限治理", "产品定位", "产品框架", "产品路线图", "迭代历程", "用户分析", "系统关系", "功能盘点", "MCP", "指标公式", "组合分析", "基金研究", "投资信号", "固收研究", "资产配置", "深度调研", "HTML", "生产"],
    },
    {
      id: "coral-investment-research-system-deep-dive-2026-09-16",
      groupId: "research",
      title: "CORAL 盈米投研系统深度盘点｜功能、数据、指标与公式",
      url: "https://clairku.github.io/clair-ai-studio/reports/coral-investment-research-system-deep-dive-2026-09-16/",
      preview: "coral-investment-research-system-deep-dive-2026-09-16.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-16T15:30:00+08:00",
      source: "148 份产品规划与 260 份研发档案命中｜CORAL/VESTA 既有知识条目｜现行后继投研工具目录与代表性只读验证｜补充产品定位、六层产品框架、原规划与实际路线、2021–2026 迭代历程、四类机构用户与九类系统关系｜15 个能力域、16 类研究对象、30 项指标公式；当前 CORAL 网页未登录，仅验证登录入口，不含客户数据、凭据和内部地址",
      access: "production",
      workType: "investment-research",
      tags: ["CORAL", "VESTA", "投研", "基金研究", "组合分析", "资产配置", "指标口径", "MCP", "调研", "HTML", "生产"],
    },
    {
      id: "vesta-mcp-capability-validation-2026-09-15",
      groupId: "ai-platform",
      title: "VESTA MCP｜119 项能力全量验证",
      url: "https://clairku.github.io/clair-ai-studio/reports/vesta-mcp-capability-validation-2026-09-15/",
      preview: "vesta-mcp-capability-validation-2026-09-15.png",
      pinned: true,
      position: 0,
      createdAt: "2026-09-15T11:53:20+08:00",
      source: "2026-09-15 在线直连 VESTA MCP 网关｜MCP 2024-11-05、9 个服务域、119 项工具清单逐项审计｜114 项安全执行，其中 88 项以公共或合成样本返回有效业务数据、25 项完成边界验证、1 项确认接口缺陷；5 项私有云盘能力仅核对 schema｜不含密钥、真实客户组合、私有云盘目录或返回正文",
      access: "production",
      workType: "governance-review",
      tags: ["VESTA", "MCP", "能力验证", "接口审计", "基金分析", "组合分析", "AI 平台", "安全边界", "HTML", "生产"],
    },
    {
      id: "qieman-llm-trading-path-2026-09-15",
      groupId: "xiaogu",
      title: "且慢 AI 交易能力研究｜从对话到用户确认下单",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-llm-trading-path-2026-09-15/",
      preview: "qieman-llm-trading-path-2026-09-15.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-15T10:15:00+08:00",
      source: "16 项机构官网、监管与行业协会公开证据｜对标 IBKR、Robinhood、Alpaca、Capitalise.ai、AI 涨乐、国泰海通灵犀、中信建投 Chat2Trade 与且慢现状｜给出自营 App 内受控闭环、一期一买一查、六项交易契约与 12 周灰度路线；无客户数据、无生产接口、无真实交易",
      access: "production",
      workType: "competitive-research",
      tags: ["且慢", "AI 小顾", "AI 交易", "大模型", "交易安全", "竞品调研", "产品规划", "MCP", "合规", "HTML", "生产"],
    },
    {
      id: "qieman-wechat-agent-demo-2026-09-13",
      groupId: "xiaogu",
      title: "且慢 × 微信小程序 AI｜投顾合作场景交互 Demo",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-wechat-agent-demo-2026-09-13/",
      preview: "qieman-wechat-agent-demo-2026-09-13.png",
      pinned: false,
      position: 0,
      createdAt: "2026-09-13T18:25:50+08:00",
      source: "原始单文件 HTML 交互原型的公开脱敏版｜覆盖基金问诊、持仓体检、四笔钱规划、行情陪伴、策略服务衔接 5 个场景，以及 C1-C7 原子组件、半屏页面、过期态与结果回传｜所有产品名称、业绩、概率、行情、持仓和交易结果均为模拟，未连接生产接口、不提供真实交易｜公开版已补充醒目风险披露，并将适当性评估、协议签署、资金划转与交易边界收口到且慢自营平台；正式对客上线仍须经过业务、法务与合规审查",
      access: "production",
      workType: "product-demo",
      tags: ["且慢", "微信小程序 AI", "AI 小顾", "MCP", "原子组件", "基金问诊", "持仓体检", "四笔钱", "交互 Demo", "合规边界", "HTML", "生产"],
    },
    {
      id: "clair-studio-catalog-audit-2026-09-13",
      groupId: "knowledge",
      title: "Clair’s Studio｜162 份成果全面盘点与分类重构",
      url: "https://clairku.github.io/clair-ai-studio/reports/clair-studio-catalog-audit-2026-09-13/",
      preview: "clair-studio-catalog-audit-2026-09-13.png",
      pinned: true,
      position: 0,
      createdAt: "2026-09-13T17:35:00+08:00",
      source: "基于 2026-09-13 GitHub 主分支 c7bd47d 的 162 份历史成果目录、159 个 Studio 地址、2 个内网本体地址与 1 个飞书地址进行全量盘点；核对重复项、本地报告与预览资源、线上可访问性、主题分布、工作类型和精选状态，并落地 8 类新主题体系。未删除历史成果；2 个内网地址仅标记为公网不可判定。",
      access: "production",
      workType: "governance-review",
      tags: ["成果治理", "分类重构", "工作台", "信息架构", "质量审计", "HTML", "生产"],
    },
    {
      id: "tongzhou-workbench-brief-2026-09-11",
      groupId: "ai-workbench",
      title: "同舟 · 新一代 VIP 顾问工作台｜立项简报",
      url: "https://clairku.github.io/clair-ai-studio/reports/tongzhou-workbench-brief-2026-09-11/",
      preview: "tongzhou-workbench-brief-2026-09-11.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-09-11T15:30:00+08:00",
      source: "呈管理层与 VIP 顾问团队的立项简报｜顾问六大痛点（引自 26.5.12 规划文档与 26.5.13 需求清单自评）→ 一个工作台 + 一位副驾的双外壳方案 → 顾问的一天七幕前后对比（会前 40 分钟→3 分钟 · 报告半天→十几分钟，估算口径）→ 给顾问团队的六个承诺 → 六类合规护栏 → 四阶段落地计划（Phase 0 已完成）与三层指标 → 请管理层拍板的三件事；演示按钮直达站内同舟双外壳交互 Demo",
      access: "production",
      workType: "reporting",
      tags: ["VIP 顾问", "顾问工作台", "同舟", "立项简报", "项目规划", "落地计划", "合规护栏", "管理汇报", "HTML", "生产"],
    },
    {
      id: "ai-operating-system-control-center-2026-09-11",
      groupId: "ai-platform",
      title: "Clair AI OS｜AI 工作总控与任务路由器",
      url: "https://clairku.github.io/clair-ai-studio/reports/ai-operating-system-control-center-2026-09-11/",
      preview: "ai-operating-system-control-center-2026-09-11.png",
      pinned: true,
      position: 0,
      createdAt: "2026-09-11T11:45:00+08:00",
      source: "基于本机 AI 客户端与 Skill 配置只读盘点构建｜统一任务入口、平台职责、任务交接包、五级证据验收和候选平台升级规则｜交互式单页工具，仅在浏览器本地生成任务分工，不上传输入；公开页面不含本机路径、凭证或客户数据",
      access: "production",
      workType: "product-demo",
      tags: ["AI OS", "任务路由", "多平台协作", "Skills", "证据验收", "AI 治理", "交互工具", "HTML", "生产"],
    },
    {
      id: "tongzhou-advisor-workbench-demo-2026-09-10",
      groupId: "ai-workbench",
      title: "同舟 · VIP 顾问工作台｜双外壳交互 Demo",
      url: "https://clairku.github.io/clair-ai-studio/reports/tongzhou-advisor-workbench-demo-2026-09-10/",
      preview: "tongzhou-advisor-workbench-demo-2026-09-10.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-11T11:40:00+08:00",
      source: "自研单文件交互 Demo（约 1.1MB，纯前端 · 无外部接口）｜双外壳共享一套状态：界面优先控制台 + 对话优先线程，⌘⇧M 一键互切且保留当前客户｜副驾知微：43 条确定性话术 · 15 类响应卡 · /btw 侧问 · 每条结论带口径与 data_as_of｜客户 360 十区块（三轴风险 · 舒适区光谱 · 双轨时间线 · 计划状态卡）｜SOP 七阶段看板 + 节点工作台（硬门/软缺）+ 执行看板（幂等锁 · L4 无下单键）+ 质量评估五维热力｜V5 报告全流程（复核关 → diff → 合规自审 → 发布进收件箱）｜设置内含旧 TWS+慧客通 64 项能力落位矩阵｜10 位虚构客户 persona，全部合成模拟数据",
      access: "production",
      workType: "product-demo",
      tags: ["VIP 顾问", "顾问工作台", "同舟", "知微", "客户360", "SOP", "AI 副驾", "双外壳", "交互 Demo", "产品规划", "HTML", "生产"],
    },
    {
      id: "tongzhou-product-blueprint-2026-09-11",
      groupId: "ai-workbench",
      title: "同舟产品蓝图｜总览 · 框架 · 用户路径 · 路线图 · PRD",
      url: "https://clairku.github.io/clair-ai-studio/reports/tongzhou-product-blueprint-2026-09-11/",
      preview: "tongzhou-product-blueprint-2026-09-11.svg",
      createdAt: "2026-09-11T15:30:00+08:00",
      source: "同舟 · VIP 顾问工作台立项文档（五章单页）｜01 项目总览：六大问题 · 旧系统 64 项盘点 · 三个真缺口（任务事件对象 / 权限可视化 / 报告回流）· 五条设计立场与命名依据｜02 产品框架：双外壳 → store+bus → 知微（意图路由 · 工具调用 · 审批门 · 证据链）→ 四业务对象 → 数据能力层与 YingmiWork 底座五层架构，七大模块 × AI 层落位表｜03 用户路径：顾问的一天七时点 · SOP 七阶段五硬门 · 双模式动线｜04 路线图：M0 已交付 → M1 试点真数 → M2 标准化与报告闭环 → M3 主动服务与复制，附依赖风险与北极星度量｜05 PRD：F1–F22 功能需求（对齐需求清单优先级）· 对象模型 · 合规护栏 · 验收标准 · 七个开放问题｜依据：产品规划文档 26.5.12 · 需求清单 26.5.13 · 设计规格 v1.1 · 两轮 QA",
      access: "production",
      workType: "product-planning",
      tags: ["VIP 顾问", "顾问工作台", "同舟", "产品蓝图", "PRD", "路线图", "用户路径", "产品框架", "立项", "知微", "HTML", "生产"],
    },
    {
      id: "personal-ai-token-usage-audit-2026-09-10",
      groupId: "ai-platform",
      title: "双设备 AI Token 使用看板｜平台 × 设备 × 日期",
      url: "https://clairku.github.io/clair-ai-studio/reports/personal-ai-token-usage-audit-2026-09-10/",
      preview: "personal-ai-token-usage-audit-2026-09-10.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-10T17:55:11+08:00",
      source: "双设备本地用量审计｜公司电脑 3.066B + 个人电脑 9.698B + Cursor 账号共享 686.15M，总可见量 13.45B｜年度查询范围 2026-01-01 至 2026-09-11，最早本地可见 2026-05-12，缺失期不按 0｜每日/累计、设备与平台双筛选、活动热力图、设备 × 平台矩阵、Codex 截图对账｜Cursor 无设备字段只计一次；Kiro 6,872 Token 无日期；公开脱敏，不含账号、密钥、会话正文、主机名、个人路径与任务内容",
      access: "production",
      workType: "data-analysis",
      tags: ["AI 用量", "Token", "双设备", "个人电脑", "公司电脑", "Codex", "Cursor", "Claude", "WorkBuddy", "YinmiWork", "Kiro", "成本治理", "数据分析", "HTML", "生产"],
    },
    {

      id: "yingmi-deviation-rules-panorama-2026-09-10",
      groupId: "knowledge",
      title: "盈米偏离度全景调研｜调仓与单基金规则、算法与线上阈值",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-deviation-rules-panorama-2026-09-10/",
      preview: "yingmi-deviation-rules-panorama-2026-09-10.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-10T14:56:00+08:00",
      source: "盈米本体三层调研（图谱→源码→dw-tidb 生产库，2026-09-10）｜6 套偏离度口径：调仓/跟车两层门禁（默认 4%/0.4%，1283 组合独立配置全量清单）、AR 自动再平衡、调仓后校验（全局 5% + 7 组合定制）、自建组合成分提醒（294 组合）、定制账户匹配度（95/100 分）｜计算基准澄清：PO 交易链路对齐净值漂移后动态比例而非最近调仓静态设定（LATEST_ADJUST 例外）｜poadjust / pooss / pobatch / pmdj / po-metrics-spark 源码核实，含除以 2 的公式推导与阈值分布图",
      access: "production",
      workType: "data-analysis",
      tags: ["偏离度", "调仓", "跟车", "再平衡", "组合", "PO 交易", "本体", "阈值", "数据分析", "HTML", "生产"],
    },
    {
      id: "yingmi-advisor-workbench-2026-09-10",
      groupId: "ai-workbench",
      title: "新一代顾问工作台｜对话优先 + 盈米本体",
      url: "https://clairku.github.io/clair-ai-studio/apps/yingmi-advisor-workbench-2026-09-10/",
      preview: "yingmi-advisor-workbench-2026-09-10.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-10T13:08:00+08:00",
      source: "YINGMIWORK 顾问工作台完整单文件 HTML｜左侧导航已接入盈米本体浏览器（526 节点 / 1632 边）｜含客户360、任务、事件、规划报告、投研、话术、数据看板与本体图谱｜合成脱敏演示，未接生产接口｜同目录完整附带 ontology-explorer.html / ontology-graph.json / wechat-ai-dashboard.html",
      access: "production",
      workType: "product-demo",
      tags: ["VIP 顾问", "顾问工作台", "客户360", "SOP", "AI 副驾", "YINGMIWORK", "盈米本体", "交互 Demo", "产品规划", "AI 工作台", "HTML", "生产"],
    },
    {
      id: "yingmi-portfolio-optimizer-2026-09-10",
      groupId: "ai-workbench",
      title: "MPT 持仓优化工具｜有效前沿与基金组合导入",
      url: "https://clairku.github.io/clair-ai-studio/apps/yingmi-portfolio-optimizer-2026-09-10/",
      preview: "yingmi-portfolio-optimizer-2026-09-10.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-14T11:30:00+08:00",
      source: "YINGMIWORK 单文件交互工具｜支持基金代码与比例文本解析、持仓截图 OCR、历史收益 CSV 导入｜按需调用天天基金公开净值数据，以样本均值与协方差执行约束均值-方差优化，输出有效前沿、最小波动、最大夏普、目标组合、调仓金额与成本分析｜历史数据不代表未来表现，结果仅供研究演示，不构成投资建议",
      access: "production",
      workType: "product-demo",
      tags: ["MPT", "持仓优化", "有效前沿", "资产配置", "基金组合", "OCR", "CSV", "最大夏普", "最小波动", "调仓成本", "交互工具", "YINGMIWORK", "HTML", "生产"],
    },
    {
      id: "yingmi-ontology-explorer-2026-09-10",
      groupId: "knowledge",
      title: "盈米本体浏览器｜节点、类型、实体与关联",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-ontology-explorer-2026-09-10/",
      preview: "yingmi-ontology-explorer-2026-09-10.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-10T13:08:00+08:00",
      source: "官方 graph.json 可视化层完整单文件｜526 节点 / 1632 边 / 10 种类型 / 4 种关系｜可搜索、按类型·业务侧·归属·领域·概念子类筛选、点实体看出入关联｜数据构建于 2026-09-07｜公开结构浏览，不含内部地址与凭据",
      access: "production",
      workType: "product-demo",
      tags: ["本体", "知识图谱", "微服务", "概念", "BU", "关联浏览", "HTML", "生产"],
    },
    {
      id: "wechat-ai-agent-usage-dashboard-2026-09-10",
      groupId: "ai-platform",
      title: "微信 AI 能力调用看板｜原子接口与落地埋点",
      url: "https://clairku.github.io/clair-ai-studio/reports/wechat-ai-agent-usage-dashboard-2026-09-10/",
      preview: "wechat-ai-agent-usage-dashboard-2026-09-10.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-10T11:55:00+08:00",
      source: "神策 qiemanproduction 微信 Agent 生产埋点（sensor skill × 盈米本体代查）｜更新于 2026-09-14 10:06，09-14 为部分日｜上线以来落地 2,894 次、原子接口调用 3,803 次（含 11 条手工测试，剔除后 3,792）｜19 个原子接口、7 个 Skill、成功率 96.1%｜沿用 09-07 起观察窗，补齐 09-10 全天并延展至 09-14｜接口/Skill/页面多向校验一致，公开页已聚合脱敏｜明确排除 OAP 经营驾驶舱；历史行业占比仅作独立参考，不混入内部调用指标",
      access: "production",
      workType: "data-analysis",
      tags: ["微信 Agent", "AI 能力", "原子接口", "埋点分析", "神策", "调用质量", "数据分析", "AI 开放平台", "HTML", "生产"],
    },
    {
      id: "wechat-agent-user-behavior-analysis-2026-09-10",
      groupId: "ai-platform",
      title: "微信小微 AI Agent 用户分析｜用户清单 · 行为路径 · 转化",
      url: "https://clairku.github.io/clair-ai-studio/reports/wechat-agent-user-behavior-analysis-2026-09-10/",
      preview: "wechat-agent-user-behavior-analysis-2026-09-10.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-10T18:20:00+08:00",
      source: "生产数据更新至 2026-09-14 14:16:30｜神策 qiemanproduction 两事件全量明细 + 生产 TiDB 六类转化表交叉核验｜去重身份 38（6 实名 + 32 匿名设备），landing 2,894，atomic 3,792（剔除 11 条手工测试），失败 147 / 3.88%｜98.3% landing 来自微信开发者工具，真实手机仅 50 次，仍以测试/验收流量为主｜旧版 1/3 交易转化结论已纠正：长赢订单支付未完成，存量下单用户无法归因，可归因新增转化为 0｜含每日/累计走势、接口失败、完整行为链、数据索引与自检",
      access: "production",
      workType: "data-analysis",
      tags: ["微信 Agent", "AI 能力", "用户行为", "转化分析", "用户清单", "行为路径", "神策", "埋点分析", "数据分析", "AI 开放平台", "HTML", "生产"],
    },
    {
      id: "product-ai-role-ladder-benchmark-2026-09-10",
      groupId: "ai-platform",
      title: "产品、AI 产品与视觉设计任职资格标准｜2026 重构版",
      url: "https://clairku.github.io/clair-ai-studio/reports/product-ai-role-ladder-benchmark-2026-09-10/",
      preview: "product-ai-role-ladder-benchmark-2026-09-10.png",
      pinned: true,
      position: 0,
      createdAt: "2026-09-10T16:30:00+08:00",
      source: "2 份内部现行任职资格表结构化诊断（原表不公开）+ 31 项官方原始来源｜重构 IC1–IC7 七级责任阶梯、通用产品 11 维、AI 产品 9 维、视觉设计 AI 7 维与金融 7 道硬门槛｜附可直接评分 Excel、动态岗位权重、一票否决、晋升证据包与 12 周落地路线｜外部参照覆盖 UK DDaT、SFIA 9、OPM/NIST、海内外互联网 / AI / 金融机构及中美欧监管材料",
      access: "production",
      workType: "research",
      tags: ["产品经理", "AI 产品经理", "视觉设计", "职级体系", "任职资格", "能力模型", "人才盘点", "晋升", "招聘", "金融科技", "AI 治理", "深度研究", "Excel", "HTML", "生产"],
    },
    {
      id: "longterm-account-post-investment-analysis-2026-09-10",
      groupId: "xiaogu",
      title: "长期投资账户投后分析报告｜李先生 2026-06-09 至 2026-09-09",
      url: "https://clairku.github.io/clair-ai-studio/reports/longterm-account-post-investment-analysis-2026-09-10/",
      preview: "longterm-account-post-investment-analysis-2026-09-10.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-09-10T16:55:00.000+08:00",
      source: "本人账户投后分析｜慧客通生产数据（881285）四笔钱「长期投资」口径 15 个子账户：期间收益 -530.88 元、现金流量法年化 -1.39%、最大回撤 -4.82%｜配置股票 64.40%/债券 25.57%/现金 8.10%｜逐账户资产/收益/回撤/风险分清单｜10 年蒙特卡洛正收益概率 95.23%｜单文件 A4 HTML",
      access: "org",
      workType: "reporting",
      tags: ["投后分析", "长期投资", "四笔钱", "持仓分析", "账户清单", "风险诊断", "蒙特卡洛", "HTML"],
    },
    {
      id: "advisor-operations-workbench-deep-audit-2026-09-16",
      groupId: "ai-workbench",
      title: "顾问运营 AI 工作台｜全功能、数据与 Skill 深度审计",
      url: "https://clairku.github.io/clair-ai-studio/reports/advisor-operations-workbench-deep-audit-2026-09-16/",
      preview: "advisor-operations-workbench-deep-audit-2026-09-16.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-16T16:50:00+08:00",
      source: "顾问运营团队自建工作台登录后全量核验｜4 个核心工作区、23 个策略、52 条当日机会、固收+ 3 个重点组合、定制方案 16 个组合与 124 条材料｜31 条可见 Skill 记录去重为 29 份唯一内容，29/29 安装并通过官方结构校验（8 新增、7 更新、14 已一致）｜当前环境发现 122 个盈米投研/基金/组合/宏观/资讯工具；按完整运行依赖审计为 15 可用、6 条件可用、8 阻塞｜识别前端身份授权、指标口径、数据时效与客户效果闭环风险｜公开脱敏，未做破坏性写权限测试",
      access: "production",
      workType: "governance-review",
      tags: ["顾问运营", "AI 工作台", "Skills", "机会挖掘", "固收陪伴", "定制方案", "数据口径", "公式审计", "安全治理", "且慢", "HTML", "生产"],
    },
    {
      id: "qieman-skill-library-install-audit-2026-09-09",
      groupId: "ai-platform",
      title: "且慢私域 Skill 库｜安装、质量与可运行性审计",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-skill-library-install-audit-2026-09-09/",
      preview: "qieman-skill-library-install-audit-2026-09-09.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-09T15:44:00+08:00",
      source: "且慢私域 Skill 共享库普通成员可见全量 22 条｜21 个独立内容、21/21 Codex 官方结构校验通过、安装副本 0 差异｜3 个基金计算 Skill 共 7 个业务数值断言复算通过，修复 1 处费率方向文字错误｜14 个立即可用、2 个条件可用、5 个受数据工具或缺失附件阻塞｜识别前端认证与授权架构风险；未做破坏性写权限测试｜公开脱敏，不含账号、口令、接口密钥、原始 Skill 正文或个人路径全文",
      access: "production",
      workType: "governance-review",
      tags: ["Skills", "且慢", "安装审计", "质量治理", "依赖审计", "公式复算", "安全审查", "AI 开放平台", "HTML", "生产"],
    },
    {
      id: "next-gen-vip-advisor-workbench-demo-2026-09-09",
      groupId: "ai-workbench",
      title: "新一代 VIP 顾问工作台｜交互 Demo",
      url: "https://clairku.github.io/clair-ai-studio/reports/next-gen-vip-advisor-workbench-demo-2026-09-09/",
      preview: "next-gen-vip-advisor-workbench-demo-2026-09-09.png",
      pinned: true,
      position: 0,
      createdAt: "2026-09-09T12:00:00+08:00",
      source: "原SCRM/投顾工作台 + 原始需求材料 + YINGMIWORK 启发｜全部为合成脱敏演示，未接生产接口",
      access: "production",
      workType: "product-demo",
      tags: ["VIP 顾问", "顾问工作台", "客户360", "SOP", "AI 副驾", "YINGMIWORK", "交互 Demo", "产品规划", "AI 工作台", "HTML", "生产"],
    },
    {
      id: "designer-ontology-insurance-delivery-2026-09-07",
      groupId: "ai-workbench",
      title: "设计师 × 本体｜两款保险新品交付效能复盘",
      url: "https://clairku.github.io/clair-ai-studio/reports/designer-ontology-insurance-delivery-2026-09-07/",
      preview: "designer-ontology-insurance-delivery-2026-09-07.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-07T18:30:00.000+08:00",
      source: "设计师保险新品实践复盘 × 内部周报状态快照 × 公开合并记录聚合 × 历史产品公开上线资料｜两款同构保险新品设计到 MR 合并约 4 个工作日，首次代码与两仓 MR 约 10 分钟，3–4 轮设计走查、外部 QA 0 bug；同一需求从已知开发中状态到生产主干合并仍至少 30 个自然日｜区分组织端到端、主动执行与 MR 后发布三只时钟｜不虚构护多多历史倍率｜公开脱敏，不含内部仓库地址、MR/需求编号、产品代码或员工全名",
      access: "production",
      workType: "reporting",
      tags: ["本体", "设计师", "保险新品", "交付效能", "流程复盘", "需求周期", "研发协同", "Code Review", "质量门禁", "证据边界", "AI 工作台", "经营汇报", "HTML", "生产"],
    },
    {
      id: "yuyue-internship-portfolio-2026-09-03",
      groupId: "reporting",
      title: "余悦 · 实习成果报告",
      url: "https://clairku.github.io/clair-ai-studio/reports/yuyue-internship-portfolio-2026-09-03/",
      preview: "yuyue-internship-portfolio-2026-09-03.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-09-03T15:27:00.000+08:00",
      source: "实习成果集单页汇报｜成果全景 + 六项交付逐项呈现：小顾 3.0 数据看板、小顾执行链 Debug 交互原型、盈米实验室、盈米 AI 开放平台官网、移动端 AI 产品（聊天删除与成果保留）｜附交付物台账｜自适应亮暗双主题单文件 HTML",
      access: "org",
      workType: "reporting",
      tags: ["实习", "成果汇报", "小顾", "数据看板", "交互原型", "盈米实验室", "OAP", "官网", "移动端", "交付物台账", "HTML"],
    },
    {
      id: "vesta-mcp-caliber-audit-2026-09-02",
      groupId: "ai-platform",
      title: "vesta 投研 MCP 指标·公式口径盘点｜9 server / 96 工具与盈米MCP对比",
      url: "https://clairku.github.io/clair-ai-studio/reports/vesta-mcp-caliber-audit-2026-09-02/",
      preview: "vesta-mcp-caliber-audit-2026-09-02.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-09-02T20:00:00.000+08:00",
      source: "vesta-mcp-gateway（启明投研平台二级 MCP 聚合网关）全量盘点 v1.0｜tools/list schema 全量 + 56 次真实调用实测出参 + 盈米本体源码级下钻上游公式｜9 server / 96 工具（私募 5 工具未下发）｜核心结论：与盈米MCP主站同门不同口径——产品/研究视角 TWR（复权净值区间涨跌）vs 用户/账户视角 MWR（修正迪茨），同问收益/回撤/估值两边答案天然不同，双轨并用必须声明口径｜附六份分组明细：portfolio-analysis / fund-analysis / invest-single / misc-groups / fund_select 基础指标 / 463 条 STOCK 指标全表（含配置 JSON 原文）｜内部技术口径文档，请勿外传｜生产",
      access: "production",
      workType: "data-analysis",
      tags: ["vesta", "投研MCP", "启明", "MCP", "stargate", "OAP", "口径", "指标公式", "TWR", "MWR", "投资信号", "指数估值", "基金筛选", "本体", "数据分析", "HTML", "生产"],
    },
    {
      id: "yingmi-mcp-metrics-caliber-2026-08-31",
      groupId: "ai-platform",
      title: "盈米MCP接口出参指标公式与口径文档 v1.0",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-mcp-metrics-caliber-2026-08-31/",
      preview: "yingmi-mcp-metrics-caliber-2026-08-31.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-08-31T17:38:00.000+08:00",
      source: "盈米MCP（生产实现 = stargate）接口出参指标公式与口径全量文档 v1.0｜数据三轨交叉：公司 WIKI × 生产注册表 dw-tidb ying99_oap × 上游微服务源码（pmdj-service / bmdj / pomodel / yingchat-api）｜三大结论：WIKI 无一篇系统记载出参口径，SSOT = api_route.openapi_operation_content 冻结快照 + 上游源码；出参链路纯代理 + 三处局部改写（wrapper_function / toon 编码 / 错误拼接）；计费 2026-07-31 已换轨 T0=1分×64 工具而文档未更新｜含收益 MWR（修正迪茨）、回撤、市场温度计、指数估值打分等核心指标公式逐条溯源｜内部技术口径文档，请勿外传｜生产",
      access: "production",
      workType: "data-analysis",
      tags: ["盈米MCP", "stargate", "OAP", "口径", "指标公式", "出参", "MWR", "修正迪茨", "市场温度计", "指数估值", "计费", "SSOT", "WIKI", "数据治理", "本体", "HTML", "生产"],
    },
    {
      id: "oap-command-deck-2026-09-05",
      groupId: "ai-platform",
      title: "OAP 指挥舱",
      url: "https://clairku.github.io/clair-ai-studio/reports/oap-command-deck-2026-09-05/",
      preview: "oap-command-deck-2026-09-05.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-05T22:30:00.000+08:00",
      source: "OAP 上线以来全景仪表｜总量 KPI 与年度目标进度（生产库 ying99_oap 实时聚合口径）× 528 天增长双曲线与里程碑 × 千问/豆包渠道增长与入金 × 30 日调用归因 × 平台合作进展 × 金融机构名录 × 18 个月大事记 × 能力建设账本｜静态快照版（在线可编辑版为 Claude Artifact，含共享数据库）｜数据截至 2026-09-05，各板块分别标注｜公开脱敏，不含用户明细与凭证",
      access: "production",
      workType: "data-analysis",
      tags: ["OAP", "指挥舱", "数据看板", "年度目标", "用户增长", "入金", "千问", "豆包", "渠道归因", "合作进展", "金融机构", "大事记", "能力建设", "经营汇报", "CLAIR", "HTML", "生产"],
    },
    {
      id: "xiaogu-service-trade-conversion-2026-09-15",
      groupId: "xiaogu",
      title: "AI 小顾服务与交易转化｜生产数据复核",
      url: "https://clairku.github.io/clair-ai-studio/reports/xiaogu-service-trade-conversion-2026-09-15/",
      preview: "xiaogu-service-trade-conversion-2026-09-15.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-15T14:00:00.000+08:00",
      source: "神策 qiemanproduction 最近完整 30 日用户级有序漏斗 × AI 小顾后端有效会话 cohort × 基金订单生产流水｜严格服务转化 2,807 / 21,269 = 13.20%｜同窗会话页浏览→提问代理 5,415 / 16,280 = 33.3%｜首次有效会话后 7 天真实买入 312 / 13,083 = 2.38%，1 天 110 / 13,083 = 0.84%｜7 天 7,434 笔有效订单、成交 186.24 万元｜排除失败、撤单、赎回、钱包与纯现金管理｜明确区分同窗代理、用户级有序漏斗、描述性同期群与 AI 因果净增量｜公开脱敏聚合 HTML｜生产",
      access: "production",
      workType: "data-analysis",
      tags: ["AI 小顾", "且慢", "服务转化", "交易转化", "神策", "生产数据", "用户漏斗", "真实交易", "同期群", "数据分析", "证据治理", "本体", "CLAIR", "HTML", "生产"],
    },
    {
      id: "qieman-three-user-lifecycle-audit-2026-09-05",
      groupId: "xiaogu",
      title: "且慢三类新投用户｜全生命周期行为与投资路径审计",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-three-user-lifecycle-audit-2026-09-05/",
      preview: "qieman-three-user-lifecycle-audit-2026-09-05.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-05T21:45:00.000+08:00",
      source: "盈米生产 SCRM MCP 只读查询｜3 位新投用户从注册至 2026-09-05 的客户信息、持仓、盈亏、交易、神策、保险、账户诊断与当前顾问沟通数据交叉核验｜最早样本自 2017-08-20 起按 180 天分段回溯，沟通按 31 天上限分段｜1,305 条分组行为记录｜交易事实优先于埋点推断｜公开版已去除姓名、完整客户号、订单号、银行卡信息与逐条原始路径｜CLAIR 单页交互 HTML｜生产",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "用户生命周期", "用户行为", "投资路径", "持仓", "资产配置", "神策", "SCRM", "本体", "数据分析", "证据治理", "投顾服务", "AI 小顾", "CLAIR", "HTML", "生产"],
    },
    {
      id: "xiaogu-3-investment-review-2026-09-04",
      groupId: "xiaogu",
      title: "小顾 3.0｜从一次回答到持续陪伴",
      url: "https://clairku.github.io/clair-ai-studio/reports/xiaogu-3-investment-review-2026-09-04/",
      preview: "xiaogu-3-investment-review-2026-09-04.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-04T01:30:00.000+08:00",
      source: "小顾 3.0 投资复盘服务理念视觉重构｜从用户真实诉求、传统问答断点、Agentic 工作方式、四项能力升级到连续财富管理服务定位｜支持滚动叙事、键盘翻页、章节导航与移动端适配｜CLAIR 单页交互 HTML｜生产",
      access: "production",
      workType: "reporting",
      tags: ["AI 小顾", "且慢", "投顾服务", "投资复盘", "持续陪伴", "Agent", "产品定位", "能力升级", "视觉重构", "经营汇报", "CLAIR", "HTML", "生产"],
    },
    {
      id: "xiaogu-buyer-advisor-evidence-2026-09-03",
      groupId: "xiaogu",
      title: "AI 小顾如何 AI 赋能买方投顾｜生产证据与经营验证",
      url: "https://clairku.github.io/clair-ai-studio/reports/xiaogu-buyer-advisor-evidence-2026-09-03/",
      preview: "xiaogu-buyer-advisor-evidence-2026-09-03.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-03T21:30:00.000+08:00",
      source: "盈米本体生产查询 243 轮 × 神策近 30 日聚合 × 小顾后端会话/工具/任务/附件数据 × 2026-08-13 卡片交叉测试 × 千问渠道绑定与经营快照 × 自助基金交易 CA / 投顾策略 CA 五维对比 × OAP 最新同口径聚合｜39,040 启动 UV、5,944 有效提问 UV、15,272 后端独立用户、2026-09-01 有身份工具调用 2,835 / 9,700 = 29.2%、8 月定时任务 4,679 次、8 月下半月附件消息 1,111 条、定时任务技术成功率 99.24%、W1→W2 周重复 16.1%、千问绑定后小顾使用 74.0%｜核心判断：服务生产与交付能力已被验证，买方投顾价值有生产数据支持，但 AI 对留存、交易、AUM 与顾问转化的净增量仍缺统一任务—动作—结果归因链｜逐项证伪 34% 使用、50% 周重复、14% 交易转化、1→5 份报告、15%→30% 转化等材料口径｜含六类赋能、证据账本、指标树与 90 天补数方案｜公开脱敏单页 HTML｜生产",
      access: "production",
      workType: "reporting",
      tags: ["AI 小顾", "买方投顾", "投顾服务", "用户痛点", "千人千面", "长期陪伴", "账户分析", "投后服务", "顾问运营", "用户转化", "服务转化", "本体", "数据分析", "证据治理", "CLAIR", "HTML", "生产"],
    },
    {
      id: "ai-xiaogu-impact-evolution-2026-09-03",
      groupId: "xiaogu",
      title: "AI小顾｜从有人使用到问题闭环：四阶段经营演进图",
      url: "https://clairku.github.io/clair-ai-studio/reports/ai-xiaogu-impact-evolution-2026-09-03/",
      preview: "ai-xiaogu-impact-evolution-2026-09-03.png",
      pinned: true,
      position: 0,
      createdAt: "2026-09-03T17:45:00.000+08:00",
      source: "小顾产品实践与成效材料交叉审计｜同时呈现月活使用占比、累计问题量级、1.0—4.0 四阶段、能力沉淀、问题深度与运营指标迁移｜34%为材料单点快照，50%/65%为管理目标建议｜180万+与300万问题/调用口径冲突单独标注，不拼接为已验证增长曲线｜从累计提问量升级到成功服务任务、行动完成与结果验证｜CLAIR 单页交互 HTML｜生产",
      access: "production",
      workType: "reporting",
      tags: ["AI 小顾", "且慢", "产品演进", "月活", "问题解决", "服务闭环", "长期记忆", "主动服务", "Agent", "运营指标", "经营汇报", "数据分析", "CLAIR", "HTML", "生产"],
    },
    {
      id: "xiaogu-technical-evolution-2026-09-03",
      groupId: "xiaogu",
      title: "且慢 AI 小顾 0→1 技术考古｜框架、历程、坑点与价值",
      url: "https://clairku.github.io/clair-ai-studio/reports/xiaogu-technical-evolution-2026-09-03/",
      preview: "xiaogu-technical-evolution-2026-09-03.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-03T16:30:00.000+08:00",
      source: "2021—2026 产品材料、技术方案、运营日志与生产代码审计交叉还原｜六阶段时间线、十层技术架构、18 类框架账本、12 个典型坑点、10 次关键跃迁与五层业务价值｜从四笔钱与财富旅程的服务骨架，到 2023 大模型超级入口、LangChain 多 Agent、RAG、DeepSeek/Qwen 多模型，再到 MCP/Stargate、Skills 与可触发任务｜明确区分产品愿景、平台能力、上线事实和待验证边界｜不含客户标识与敏感明细｜CLAIR 单页 HTML｜生产",
      access: "production",
      workType: "reporting",
      tags: ["AI 小顾", "且慢", "技术架构", "产品历程", "LangChain", "多 Agent", "RAG", "DeepSeek", "MCP", "Stargate", "Skills", "OAP", "投顾服务", "复盘", "经营汇报", "CLAIR", "HTML", "生产"],
    },
    {
      id: "doubao-oauth-mcp-radar-2026-09-02",
      groupId: "ai-platform",
      title: "字节系 OAuth × MCP 月度情报雷达｜一个前门，三种成熟度",
      url: "https://clairku.github.io/qieman-product-research-library/pages/competitive-intelligence/doubao-oauth-mcp-radar-2026-09-02.html",
      preview: "doubao-oauth-mcp-radar-2026-09-02.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-02T18:30:00.000+08:00",
      source: "2026-08-03 至 2026-09-02 公开资料全产品线扫描｜覆盖豆包工作台、豆包手机助手、TRAE CLI、TraeCode CN、TraeWork、扣子/Coze Space、飞书/Aily、豆包搜索与火山引擎 AgentKit｜官方文档、官方社区、协议路线图、合作厂商帮助中心与主流媒体交叉核验｜核心结论：豆包工作台成为统一前门，但 OAuth/MCP 能力仍按产品表面碎片化；TRAE CLI 支持浏览器 OAuth，而 TraeCode CN 截至 8/10 仍只支持静态 Headers，豆包工作台通用 OAuth 2.1 尚未被公开证实｜含能力矩阵、9 节点时间线、证据分级、盈米 30/60/90 天双通道认证方案｜CLAIR 单页 HTML｜生产",
      access: "production",
      workType: "competitive-research",
      tags: ["豆包", "豆包工作台", "OAuth", "MCP", "TRAE", "TraeWork", "扣子", "Coze", "飞书", "Aily", "火山引擎", "AgentKit", "竞品情报", "协议治理", "产品研究", "CLAIR", "HTML", "生产"],
    },
    {
      id: "agent-harness-executive-2026-09-02",
      groupId: "ai-platform",
      title: "Agent Harness 老板版｜一图看懂全球路线、选型与企业打法",
      url: "https://clairku.github.io/clair-ai-studio/reports/agent-harness-executive-2026-09-02/",
      preview: "agent-harness-executive-2026-09-02.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-02T16:10:00.000+08:00",
      source: "高层老板/非技术背景双模式切换｜以聪明员工、项目经理、门禁、车间和质检类比解释 Harness｜国内外趋势、六大架构流派、11 个代表平台定位图、老板选型矩阵、三类关键架构图、三项业务案例、决策树、70/20/10 资源组合、路线图与董事会治理指标｜16 项官方一手资料｜结论：短期购买成熟生产力，中期自建身份/策略/审计/验收控制面，长期保持模型与 Harness 可替换",
      access: "production",
      workType: "competitive-research",
      tags: ["Agent Harness", "老板版", "高层决策", "非技术", "DeepSeek Harness", "Codex", "Claude Code", "Gemini CLI", "Qwen Code", "DeerFlow", "Cursor", "GitHub Copilot", "架构图", "趋势", "竞品调研", "HTML", "生产"],
    },
    {
      id: "raft-human-ai-group-chat-research-2026-09-02",
      groupId: "ai-workbench",
      title: "人机群聊 RAFT 深度调研｜不是群聊，是团队操作系统",
      url: "https://clairku.github.io/clair-ai-studio/reports/raft-human-ai-group-chat-research-2026-09-02/",
      preview: "raft-human-ai-group-chat-research-2026-09-02.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-02T15:30:00.000+08:00",
      source: "截至 2026-09-02 的公开资料深度调研｜官方产品文档 + Privacy Policy + Terms + Botiverse GitHub/npm 交叉核验｜RAFT 定位为 Agent-native collaboration layer：人和 Agent 共用频道、任务、claim、review、reminders 与持久工作空间，Claude/Codex/Cursor 等在本地 Computer 执行｜核心判断：产品范式领先，但美国数据驻留、用户内容广泛许可、Enterprise 私有部署/SSO 尚未上线，适合隔离公开资料试点，不适合客户、持仓、交易、合同与内部源码生产场景｜附 7 日试点与 10 项采购 Gate｜桌面研究，未注册/未安装/未提交内部数据",
      access: "production",
      workType: "competitive-research",
      tags: ["RAFT", "人机群聊", "多 Agent", "Agent 协作", "AI 工作台", "竞品调研", "Codex", "Claude Code", "本地执行", "企业治理", "数据合规", "产品研究", "CLAIR", "HTML", "生产"],
    },
    {
      id: "agent-harness-architecture-2026-09-02",
      groupId: "ai-platform",
      title: "Agent Harness 深度解剖｜DeepSeek、Codex 与主流平台",
      url: "https://clairku.github.io/clair-ai-studio/reports/agent-harness-architecture-2026-09-02/",
      preview: "agent-harness-architecture-2026-09-02.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-02T15:00:00.000+08:00",
      source: "一手资料与源码结构交叉核验｜DeepSeek Harness、Codex、Claude Code、Gemini CLI、OpenCode、Cursor、GitHub Copilot 七平台对照｜九层 Harness 模型、控制循环与事件流、能力/安全/扩展矩阵、16 个建设模块、90 天路线图与可复现实验设计｜结论：DeepSeek 适合组合性研发，Codex 适合成熟控制面，企业落地优先采用可替换模型网关与双层执行架构｜未进行统一任务集的跨平台实跑，评分为架构证据驱动的工程判断",
      access: "production",
      workType: "competitive-research",
      tags: ["Agent Harness", "DeepSeek Harness", "Codex", "Claude Code", "Gemini CLI", "OpenCode", "Cursor", "GitHub Copilot", "Agent", "MCP", "Skills", "沙箱", "架构", "竞品调研", "HTML", "生产"],
    },
    {
      id: "baidu-dumate-review-2026-09-01",
      groupId: "ai-workbench",
      title: "百度搭子 DuMate 实测｜桌面级通用智能体：13 分钟跑完复合任务",
      url: "https://clairku.github.io/clair-ai-studio/reports/baidu-dumate-review-2026-09-01/",
      preview: "baidu-dumate-review-2026-09-01.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-01T11:00:00.000+08:00",
      source: "官方渠道下载实测（macOS 1.0.75 arm64，Apple M5 Pro）｜金价周报复合任务全程观察：需求拆解→12 次分维度搜索→HTML 报告（8 图表）→deliverable-verify 自检→每周定时任务注册，约 13 分钟无人干预、事实抽查与公开报道一致｜架构拆解：opencode 定制引擎（OpenClaw 风格 SOUL.md/SKILL.md）+ GLM-5 主力模型（千帆路由，非文心）+ 1.7GB Linux VM 沙箱 + 技能哈希安全扫描｜本地服务仅监听 127.0.0.1｜免费版 1000 积分/日≈一个复杂任务即触发 ¥9.9 Pro 升级引导｜应用+数据 3.4GB、内存 1.5GB｜综合 8.0/10",
      access: "production",
      workType: "competitive-research",
      tags: ["百度搭子", "DuMate", "AI 工作台", "通用智能体", "竞品调研", "opencode", "GLM-5", "沙箱", "定时任务", "产品测评", "CLAIR", "HTML", "生产"],
    },
    {
      id: "getlatestquotations-market-temperature-2026-08-30",
      groupId: "research",
      title: "GetLatestQuotations｜市场温度计与行情公式深查",
      url: "https://clairku.github.io/clair-ai-studio/reports/getlatestquotations-market-temperature-2026-08-30/",
      preview: "getlatestquotations-market-temperature-2026-08-30.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-30T23:22:00.000+08:00",
      source: "盈米本体源码下钻｜pmdj → smartdq → commons-processor → finance-api/FDP → 聚源/Wind｜市场温度：PE、PB、风险溢价近十年分位等权｜行情：FDP 直返与静态解读矩阵｜源码与生产表结构级证据，线上数据分布未实测｜内部技术口径报告",
      access: "production",
      workType: "data-analysis",
      tags: ["盈米 MCP", "GetLatestQuotations", "市场温度计", "行情", "估值", "PE", "PB", "风险溢价", "FDP", "源码审计", "本体", "HTML", "生产"],
    },
    {
      id: "qieman-cashflow-strategies-audit-2026-08-28",
      groupId: "research",
      title: "且慢两类现金流策略深度剖析｜月月分红 vs 生生不息",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-cashflow-strategies-audit-2026-08-28/",
      preview: "qieman-cashflow-strategies-audit-2026-08-28.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-28T20:30:00.000+08:00",
      source: "盈米本体镜像 / SOUL 权威材料 + 策略实时接口（截至 2026-08-28）｜月月分红：99% 权益、成立以来 -5.50%、最大回撤 15.41%，单周 100+ 增购为需求样本而非累计成效｜生生不息：81.86% 固收、完整链路 2026-07-21 上线，历史净值继承自启明低波增强，不能归因于新功能｜生产经营全量因本体服务 503 标注待补｜内部经营研究，聚合披露",
      access: "production",
      workType: "investment-research",
      tags: ["且慢", "月月分红", "生生不息", "现金流", "分红", "定取", "策略研究", "投资研究", "产品设计", "数据分析", "本体", "SOUL", "CLAIR", "HTML", "生产"],
    },
    {
      id: "qieman-risk-scope-2026-08-27",
      groupId: "product-planning",
      title: "持仓风险诊断 risk-scope｜全实时真值·后端强版本（说明卡片）",
      url: "https://clairku.github.io/clair-ai-studio/apps/risk-scope-about/",
      preview: "qieman-risk-scope.svg",
      pinned: true,
      position: 1,
      createdAt: "2026-08-27T15:12:00.000+08:00",
      source: "同系互补工具（后端强版本）：Node 后端 server.mjs，所有风险数值来自盈米内部真实接口、无 mock｜四画像来源+三持仓来源｜晨星真值组合分（uaap portfolio-risk，权重归一到精确 1.0）｜舒适区五段（过低/临界偏低/匹配/临界偏高/过高）｜策略成分拆解（长赢走 plan、普通组合走 pomodel、现金用 000509 代表）｜再平衡真值二分求解+晨星确认制（杜绝私募/策略码误算）｜三轴不可混用（适当性 0-100 / 晨星分 0-100+ 上界非100 / 协会 R1-R5）｜依赖内网 uaap-gateway+pomodel，无法纯静态公网托管，故以说明卡片呈现，本地 node server.mjs 运行（:5179）｜与在线可玩的「风险透镜」互补（前端离线强 vs 后端实时强）",
      access: "production",
      workType: "product-demo",
      tags: ["且慢", "持仓诊断", "风险测算", "晨星风险分", "舒适区间", "策略成分", "再平衡", "适当性匹配", "后端服务", "说明卡片", "原型 Demo", "盈米本体", "且慢蓝", "生产"],
    },
    {
      id: "qieman-risk-lens-2026-08-27",
      groupId: "product-planning",
      title: "风险透镜｜且慢持仓风险测算：个人风险分 × 舒适区间 × 持仓落点（交互工具）",
      url: "https://clairku.github.io/clair-ai-studio/apps/risk-lens/",
      preview: "qieman-risk-lens.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-27T15:10:00.000+08:00",
      source: "交互式风险测算工具（React SPA，离线内置数据可直接演示）｜个人风险四来源：带入且慢等级/手选五档/输入分数/现场复刻风测（0000-20240506 全 17 题，KYC 计分 out-of-sample C 档命中 96%、一票否决 100%）｜持仓四来源：搜基金（2.4 万在售）/导入 Excel/选官方在售策略（advisor_prod_shelf_info broker0008）/登录且慢｜0–100 风险标尺画五档色带+舒适区间高亮+持仓整体落点｜基金晨星风险分：实时走 bmdj /fund/risk-info，离线用回归兜底（R²=0.966，CV MAE 3.35）｜组合分含 HHI 分散化；私募（is_public_fund=0）与未知代码不臆造、剔除并标注｜适当性匹配复刻 bmdj doCheckRisk 矩阵｜口径经盈米本体+Redash 核实｜官方且慢蓝 #1B88EE",
      access: "production",
      workType: "product-demo",
      tags: ["且慢", "风险测算", "风险测评", "KYC", "晨星风险分", "舒适区间", "适当性匹配", "持仓诊断", "投顾策略", "交互工具", "原型 Demo", "盈米本体", "且慢蓝", "生产"],
    },
    {
      id: "yingmi-qieman-geo-effect-audit-2026-08-26",
      groupId: "reporting",
      title: "盈米基金与且慢 GEO 效果审计｜有引用，但尚未形成可控增长闭环",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-qieman-geo-effect-audit-2026-08-26/",
      preview: "yingmi-qieman-geo-effect-audit-2026-08-26.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-26T10:50:00.000+08:00",
      source: "内部 GEO 发布/引用台账（更新至 2026-07-31）+ 公开搜索与官网技术审计（2026-08-26）｜115 个发布链接，20 条已记录 AI 引用；17.4% 仅为台账记录下限，不等同真实命中率｜头条/搜狐体系占 80%，并贡献全部已记录引用｜品牌词与四笔钱较强，非品牌痛点词和官方信源主导偏弱｜建议进入官网技术修复、事实注册表、Answer Hub 与业务归因闭环｜内部经营研究，聚合披露",
      access: "production",
      workType: "competitive-research",
      tags: ["盈米基金", "且慢", "GEO", "AI 搜索", "品牌", "内容分发", "搜索可见度", "数据效果", "官网技术", "经营汇报", "调研", "CLAIR", "HTML", "生产"],
    },
    {
      id: "fund-data-mcp-capability-audit-2026-08-24",
      groupId: "ai-platform",
      title: "公募基金数据能力盘点｜哪些已有，哪些能封装成对外 MCP",
      url: "https://clairku.github.io/clair-ai-studio/reports/fund-data-mcp-capability-audit-2026-08-24/",
      preview: "fund-data-mcp-capability-audit-2026-08-24.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-24T16:30:00.000+08:00",
      source: "内部本体、服务源码、生产数据新鲜度与工具注册交叉核验的原始完整报告｜六类数据能力中 4 类已有可封装（公告事件、基金经理、持有人结构、历史报告期持仓），2 类部分已有（基金公司、ETF）｜包含原始库表、路由、数据量、负责人及权限授权分析｜建议首期五个 MCP 工具｜内部材料，请勿外传",
      access: "production",
      workType: "data-analysis",
      tags: ["MCP", "AI 开放平台", "基金数据", "数据能力", "基金公告", "基金经理", "持有人", "基金持仓", "ETF", "数据治理", "本体", "调研", "数据分析", "CLAIR", "HTML", "生产"],
    },
    {
      id: "yingmiwork-product-brief-2026-08-20",
      groupId: "ai-workbench",
      title: "YingmiWork 产品简报｜盈米自己的 AI 工作台：定位、能力与使用指引",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmiwork-product-brief-2026-08-20/",
      preview: "yingmiwork-product-brief-2026-08-20.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-20T16:30:00.000+08:00",
      source: "基于 v0.0.4 实机验证（CDP 驱动真实界面 + 本地数据核对）+ 官方下载页口径｜定位：投顾的数字员工，本地 Agent 引擎 FinClaw + 技能市场 317 个 + 7 国产模型池｜四大能力支柱逐条实测标注｜19 项功能表 + 六步使用指引 + 0.0.1→0.0.4 版本节奏｜路线图伏笔（定时任务/团队/远程 Agent/TAMP 六步法）标注推断口径｜内部工具，请勿外传",
      access: "production",
      workType: "reporting",
      tags: ["YingmiWork", "AI 工作台", "产品简报", "Agent", "技能市场", "IM 渠道", "使用指引", "汇报材料", "HTML", "生产"],
    },
    {
      id: "qieman-selfservice-vs-advisory-cohorts-2026-08-19",
      groupId: "xiaogu",
      title: "且慢用户分层｜纯自助 vs 投顾占比<50% vs 投顾占比≥50% 五维对比",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-selfservice-vs-advisory-cohorts-2026-08-19/",
      preview: "qieman-selfservice-vs-advisory-cohorts-2026-08-19.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-19T15:40:00.000+08:00",
      source: "且慢持仓用户按投顾策略持仓占比三分组（0 / <50% / ≥50%）对比五维指标｜覆盖 291,857 户全量（G3 占 94%）｜核心结论：投顾占比越高波动率越低（8.31% vs 19.07%）、回撤越小（11.60% vs 18.25%）、盈利面越广（83.56% vs 78.15%）｜均值收益 G1 最高但右偏长尾+小样本，中位数三组接近且 G2 最高｜统计时点 2026-08-14｜回撤/波动率近120日哈希抽样｜生产数仓 dw-tidb（redash ds41）｜盈米本体取数｜官方且慢蓝 #1B88EE 单色阶梯｜CLAIR 单页 HTML",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "用户分层", "自助交易", "投顾策略", "投顾占比", "收益率", "最大回撤", "波动率", "持有时长", "盈利占比", "数据分析", "盈米本体", "且慢蓝", "CLAIR", "HTML", "生产"],
    },
    {
      id: "qieman-goal-account-longterm-value-2026-08-19",
      groupId: "xiaogu",
      title: "且慢目标投顾｜目标规划的长期价值：有无目标账户 24 个月对照",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-goal-account-longterm-value-2026-08-19/",
      preview: "qieman-goal-account-longterm-value-2026-08-19.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-19T21:30:00.000+08:00",
      source: "基准日 2024-06-28 在管活跃用户 263,485 人两组对照（有目标账户 61,056 / 无目标账户 202,429）｜留存率 12 月 91.86% vs 81.30%（+10.6pp）、24 月 86.12% vs 70.55%（+15.6pp，差距随时间扩大）｜复投率 98.57% vs 89.54%（+9.0pp，首投不含盈米宝）｜平均在管天数 1914.9 vs 1702.6（+212 天）｜目标账户=财富目标场景或目标年化收益率任一｜官方且慢蓝 #1B88EE｜CLAIR 单页图表 HTML",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "目标投顾", "目标账户", "目标规划", "留存率", "复投率", "持有时长", "用户分组", "长期价值", "数据分析", "CLAIR", "HTML", "生产"],
    },
    {
      id: "qieman-advisor-value-ca-compare-2026-08-19",
      groupId: "xiaogu",
      title: "且慢投顾｜投顾价值透视：投顾策略 CA vs 自助基金交易 CA",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-advisor-value-ca-compare-2026-08-19/",
      preview: "qieman-advisor-value-ca-compare-2026-08-19.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-19T12:10:00.000+08:00",
      source: "且慢投顾价值专题（自助 vs 投顾五维对比报告的投顾价值视角版）｜四维证据：累计MWR 19.93% vs 12.47%（+7.46pp）、最大回撤 7.71% vs 8.60%（-0.89pp）、年化波动 9.28% vs 11.46%（-2.18pp）、盈利占比 81.93% vs 70.12%（+11.8pp）｜持有时长≈817天持平佐证差异来自配置与陪伴｜水下回撤曲线+日收益率241交易日全序列｜快照 2026-08-17｜生产数仓 dw-tidb（redash ds41）｜盈米本体取数｜官方且慢蓝 #1B88EE｜CLAIR 单页 HTML",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "投顾价值", "投顾策略", "自助交易", "CA", "累计收益", "最大回撤", "波动率", "盈利占比", "水下曲线", "数据分析", "盈米本体", "ECharts", "且慢蓝", "CLAIR", "HTML", "生产"],
    },
    {
      id: "qieman-dual-account-cohort-comparison-2026-08-19",
      groupId: "xiaogu",
      title: "且慢用户｜稳钱+长钱双持 vs 单持：五维投资表现对比",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-dual-account-cohort-comparison-2026-08-19/",
      preview: "qieman-dual-account-cohort-comparison-2026-08-19.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-19T16:30:00.000+08:00",
      source: "且慢三组用户对比（稳钱+长钱双持 83,475 / 仅长钱 136,938 / 仅稳钱 108,775）｜累计收益率 acc_mwr 17.83% / 34.08% / 15.15%｜盈利用户占比 79.3% / 67.4% / 82.2%｜人均累计收益额 3.68万 / 1.59万 / 0.28万｜持有时长 1,105 / 1,016 / 767 天｜近3月年化波动率 9.88% / 13.09% / 4.43%（1/20 抽样）｜近3月最大回撤均值 6.45% / 8.85% / 2.30%（1/100 抽样）｜数据截至 2026-07-31｜盈米本体 × redash ds41｜官方且慢蓝 #1B88EE 单色阶梯｜CLAIR 单页图表 HTML",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "四笔钱", "稳钱", "长钱", "账户结构", "用户分层", "投资收益", "最大回撤", "波动率", "持有时长", "盈利占比", "数据分析", "盈米本体", "CLAIR", "HTML", "生产"],
    },
    {
      id: "qieman-risk-comfort-match-2026-08-19",
      groupId: "xiaogu",
      title: "且慢投顾适当性｜持仓风险 × 风险舒适区三组用户对比",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-risk-comfort-match-2026-08-19/",
      preview: "qieman-risk-comfort-match-2026-08-19.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-19T11:00:00.000+08:00",
      source: "且慢持仓用户 297,401 人按持仓晨星风险分 vs 风险舒适区分三组｜风险过低 61.1% / 匹配 24.0% / 过高 15.0%｜匹配组资金加权收益率 9.50% 三组最高｜过高组盈利占比 71.33% 与持有时长 1,274 天双垫底｜波动率/最大回撤以晨星持仓风险分代理（mc-query 缺 ODPS 凭证，口径限制见页内）｜晨星 KYP 周频快照 2026-08-15 × ying99_asset 收益表｜盈米本体下钻 73 轮｜且慢蓝单色阶梯可视化｜CLAIR 单页图表 HTML",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "投顾适当性", "风险舒适区", "晨星风险", "KYP", "持仓风险", "投资收益", "盈利占比", "持有时长", "用户分组", "数据分析", "盈米本体", "CLAIR", "HTML", "生产"],
    },
    {
      id: "qieman-business-trends-2026-08-19",
      groupId: "xiaogu",
      title: "盈米经营走势｜公司成立至今规模与用户",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-business-trends-2026-08-19/",
      preview: "qieman-business-trends-2026-08-19.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-19T23:30:00.000+08:00",
      source: "盈米经营走势两图整合（公司/蜂鸟/且慢/启明四维度，全口径 AUM 回溯至公司成立）｜规模走势实线=全口径 AUM（dwd combine ROOT 综合资产，2015-09-28 起 132 个月：公司 0.01 亿→2757.07 亿 / 蜂鸟 1970.15 / 且慢 408.41 / 启明 378.52 亿；2016-12=9.96 亿、2018-12=173 亿、2020-12=650 亿；跨度 7 万倍配对数刻度开关；2018 年前分 BU 归属语义不一致已注明）｜虚线=柜台清算口径投顾组合保有（2021-07 起：公司 531.63 / 且慢 324.53 / 启明 205.27 亿）｜且慢柜台保有/自助/组合灰色开关，悬停附自助占比｜用户走势（签约 53.9 万 / 有资产 42.4 万 / 在管 29.5 万 / 有交易月度 2016-06 起）｜图例勾选 + 时间范围（含近 10 年）+ 线性/对数切换 + 十字线 + 表格｜官方且慢蓝 #1B88EE 家族｜生产数仓 dw-tidb（redash ds41/ds31）：回溯段 70 个月单日串行实拉、衔接点 805.70→808.92 平滑｜自绘 SVG 零依赖单文件｜CLAIR 可视化 HTML",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "经营指标", "AUM", "基金规模", "基金投顾", "自助基金", "签约人数", "有交易用户", "在管用户", "走势图", "数据分析", "盈米本体", "且慢蓝", "CLAIR", "HTML", "生产"],
    },
    {
      id: "qieman-advisory-value-key-charts-2026-08-19",
      groupId: "xiaogu",
      title: "且慢投顾价值｜先算得出来的两件事（图表版）",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-advisory-value-key-charts-2026-08-19/",
      preview: "qieman-advisory-value-key-charts-2026-08-19.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-19T11:30:00.000+08:00",
      source: "且慢投顾价值证明的两张关键图｜实测截至 2026-08-19，全平台口径非投顾组｜图一：同一个盈利用户占比三种口径（累计在管 80.3%、累计全量 73.0%、2026 年内区间 29.7%，同一批 652,953 人相差 43.3pp）｜图二：定投计划状态分布（全量 1,001,102 个计划，中断率 26.8%，termination_cause 全部为 NULL 无法归因）｜含投顾组对照的切分口径（sign_record 542,371 人 / drive_mode DR 184,281）与尚未建成说明｜redash ds31/ds41 + MaxCompute｜CLAIR 可视化 HTML",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "投顾价值", "投顾服务", "收益口径", "定投", "中断率", "持有体验", "拿得住", "数据可视化", "图表", "数据分析", "盈米本体", "CLAIR", "HTML", "生产"],
    },
    {
      id: "qieman-pension-user-growth-2026-08-19",
      groupId: "xiaogu",
      title: "且慢养老场景｜用户数据与规模增长分析",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-pension-user-growth-2026-08-19/",
      preview: "qieman-pension-user-growth-2026-08-19.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-19T18:30:00.000+08:00",
      source: "且慢养老场景用户数据与规模增长分析｜三支柱口径（TD 个养 4,592 + QMP 3,004 去重 7,175 人 / 颐养天年 PCCA 761 户）｜总资产 14.43 亿（ROOT 口径）/ 累计净流入 11.26 亿 / 人均 38.71 万｜2022-11 个养制度落地为分水岭，2022-2024 年均新增 ~1,880，2026 月均 ~50，红利期已过转入存量经营｜已开通未注资 3,544 户为可激活存量｜30-49 岁 84% / 男 67% / 1-10 万档 37.8%｜三处数据缺口如实标注（隔离 AUM / TD 资金流 / 月度 AUM 趋势）｜生产数仓 dw-tidb（redash ds41/ds31）盈米本体下钻 91 轮｜官方且慢蓝 #1B88EE × 9 个 ECharts｜CLAIR 可视化 HTML",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "养老", "个人养老金", "TD", "QMP", "颐养天年", "用户增长", "AUM", "用户画像", "数据分析", "盈米本体", "ECharts", "且慢蓝", "CLAIR", "HTML", "生产"],
    },
    {
      id: "qieman-multi-account-performance-2026-08-19",
      groupId: "reporting",
      title: "且慢多账户用户｜账户越多，在场更久、赚得更多，也扛着更大的波动",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-multi-account-performance-2026-08-19/",
      preview: "qieman-multi-account-performance-2026-08-19.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-19T12:30:00.000+08:00",
      source: "且慢用户按投资账户（UMA）数量分组对比｜202608 快照在管用户 288,460 人：1 组 190,153 / 2 组 45,093 / 3+ 组 53,214｜投资收益率、最大回撤、年化波动率、持有时长、盈利用户占比五指标单调走高｜观察性分组，仅证明相关关系｜盈米本体 73 轮下钻，redash/TiDB asset4 月度表｜CLAIR 可视化 HTML",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "多账户", "UMA", "投资收益", "最大回撤", "波动率", "持有时长", "盈利占比", "用户分层", "数据分析", "本体", "CLAIR", "HTML", "生产"],
    },
    {
      id: "qieman-selffund-vs-advisor-ca-2026-08-19",
      groupId: "xiaogu",
      title: "且慢用户｜自助基金交易 CA vs 投顾策略 CA 表现对比",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-selffund-vs-advisor-ca-2026-08-19/",
      preview: "qieman-selffund-vs-advisor-ca-2026-08-19.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-19T11:20:00.000+08:00",
      source: "且慢自助基金交易 CA（po_code∈FUND/QS_FUND，6.4万CA/29.1亿AUM）vs 投顾策略 CA（78.3万CA/331.8亿AUM）五维对比｜累计MWR 12.47% vs 19.93%、近一年TWR 6.30% vs 2.11%、年化波动 11.46% vs 9.28%、最大回撤 8.60% vs 7.71%（峰谷同源 01-29→03-23）、持有时长≈817天持平、盈利占比 70.12% vs 81.93%｜近一年241交易日净值/日收益率全序列｜快照 2026-08-17｜生产数仓 dw-tidb（redash ds41）｜盈米本体 42 轮下钻｜且慢蓝 ECharts 可视化｜CLAIR 单页 HTML",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "自助交易", "投顾策略", "CA", "投资收益", "最大回撤", "波动率", "持有时长", "盈利占比", "净值曲线", "数据分析", "盈米本体", "ECharts", "且慢蓝", "CLAIR", "HTML", "生产"],
    },
    {
      id: "qieman-vip-fee-service-results-2026-08-19",
      groupId: "xiaogu",
      title: "且慢高客｜VIP 收费服务上线至今成果分析",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-vip-fee-service-results-2026-08-19/",
      preview: "qieman-vip-fee-service-results-2026-08-19.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-19T10:40:00.000+08:00",
      source: "高客 VIP 收费服务成果分析｜2025-11-19 上线至 2026-08-19｜累计 16 户 / 36 笔有效订单 / 收入 9.33 万（v4 年费占 68.6%）｜10 户可关联 AUM 合计 2020 万、户均 202 万、中位数 100 万（v1 分→元换算错 100 倍已修正；含 1 疑似测试户）｜新增 16 户客户清单（注册/绑卡/首投/最高规模/付费日期/存量/风险等级）｜年费 17 单均在服务期（最早 2026-11 到期）、次费复购活跃｜服务履约数据缺口（member_service_records 空表）｜生产数仓 dw-tidb（redash ds41）｜用户脱敏 U01~U16｜盈米本体分析 × 7 个 ECharts 图表｜CLAIR 可视化 HTML",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "高客", "VIP", "收费服务", "付费会员", "收入", "AUM", "续费", "复购", "数据分析", "盈米本体", "ECharts", "CLAIR", "HTML", "生产"],
    },
    {
      id: "qieman-goal-account-value-chart-2026-08-19",
      groupId: "xiaogu",
      title: "且慢目标投顾｜目标的复利（图表版）",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-goal-account-value-chart-2026-08-19/",
      preview: "qieman-goal-account-value-chart-2026-08-19.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-19T10:40:00.000+08:00",
      source: "且慢目标账户长期价值单页图表｜基准日 2024-06-28，活跃持仓用户 263,485 人｜有目标账户 61,056 人、无目标账户 202,429 人｜留存衰减曲线（12 月 +10.6pp、24 月 +15.6pp）、复投率哑铃图、平均在管天数哑铃图、人群构成条｜含全量数据表与口径说明｜观察性分组，仅证明相关关系｜CLAIR 可视化 HTML",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "目标账户", "目标投顾", "用户价值", "留存", "复投", "在管时长", "数据可视化", "图表", "数据分析", "CLAIR", "HTML", "生产"],
    },
    {
      id: "qieman-goal-account-user-value-2026-08-18",
      groupId: "xiaogu",
      title: "且慢目标投顾｜有目标，更容易长期在场",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-goal-account-user-value-2026-08-18/",
      preview: "qieman-goal-account-user-value-2026-08-18.png",
      pinned: true,
      position: 0,
      createdAt: "2026-08-18T23:56:33.000+08:00",
      source: "且慢目标账户用户价值数据分析｜基准日 2024-06-28，活跃持仓用户 263,485 人｜有目标账户 61,056 人、无目标账户 202,429 人｜复投率、平均在管天数及 12/24 月留存对比｜观察性分组，仅证明相关关系，不代表净因果效应｜CLAIR 可视化 HTML",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "目标账户", "目标投顾", "用户价值", "复投", "留存", "在管时长", "数据分析", "证据边界", "CLAIR", "HTML", "生产"],
    },
    {
      id: "yingmi-ai-financial-innovation-public-overview-2026-08-17",
      groupId: "reporting",
      title: "盈米 AI 金融创新与生态合作｜公开信息索引",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-financial-innovation-public-overview-2026-08-17/",
      preview: "yingmi-ai-financial-innovation-public-overview-2026-08-17.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-17T12:00:00.000+08:00",
      source: "盈米基金官网 × 阿里云开发者社区 × 千问开放平台公开报道 × 广州 AI 投顾十条 × 金融产品网络营销及基金销售规则｜公开脱敏索引：不含监管沟通正文、内部运行数据、账户画像、联调截图、代码缺陷或证据附件｜不构成产品推荐、业务许可或监管认可",
      access: "production",
      workType: "reporting",
      tags: ["盈米基金", "AI 金融创新", "AI 小顾", "MCP", "Skills", "Agent", "A2A", "千问", "生态合作", "审慎治理", "公开信息", "CLAIR", "HTML", "公开脱敏", "生产"],
    },
    {
      id: "oap-qieman-user-dashboard",
      groupId: "reporting",
      title: "OAP 用户画像 × 且慢持仓与行为看板",
      url: "https://clairku.github.io/clair-ai-studio/reports/oap-qieman-user-dashboard/",
      preview: "oap-qieman-user-dashboard.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-17T11:12:46.000+08:00",
      source: "盈米本体 × 生产数仓只读聚合｜批准、历史调用、近 30 日活跃三组用户联动｜且慢新注册、资产入账代理、账户持仓、资产结构、近 90 日行为与低覆盖画像｜数据截止与资金口径以页内为准｜支持 Clair Mac 本机一键更新｜公开脱敏聚合，不含用户明细与数据库凭证",
      access: "production",
      workType: "data-analysis",
      tags: ["OAP", "且慢", "新注册用户", "资产入账代理", "增长分析", "用户画像", "用户行为", "用户持仓", "AUM", "活跃用户", "交易行为", "数据分析", "数据看板", "本体", "一键更新", "证据边界", "公开脱敏", "HTML", "生产"],
    },
    {
      id: "qieman-ai-user-attribution-2026-09-07",
      groupId: "xiaogu",
      title: "且慢全量用户来源归因 × AI 认知与需求分析",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-ai-user-attribution-2026-09-07/",
      preview: "qieman-ai-user-attribution-2026-09-07.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-07T10:48:38.000+08:00",
      source: "且慢生产库 Redash 只读聚合｜全量用户 3,795,728、固定近两年新增 603,019｜身份入口 src 与营销来源 msrc 分层：近两年仅 27.5% 可追到具体活动，72.5% 为 NO_MSRC 或缺失｜开户、绑卡、ROOT 持有、ROOT >100 元在管统一漏斗｜小顾、千问、豆包、OAP、AI 实验室去重：任一 AI 身份/授权 24,518，已证实使用 14,457｜OAP 近 30 日 2,978,618 次调用与工具需求｜千问摩擦沿用 2026-09-05 分类快照｜公开版仅含聚合，不含用户身份、凭证、原始问题或交易明细；资产共存不作 AI 因果归因",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "用户来源", "来源归因", "近两年新用户", "开户", "绑卡", "持有", "在管", "AI 认知", "AI 小顾", "千问", "豆包", "OAP", "MCP", "用户画像", "使用分析", "需求分析", "营销归因", "数据治理", "证据边界", "公开脱敏", "HTML", "生产"],
    },
    {
      id: "oap-channel-attribution-dashboard-2026-09-04",
      groupId: "ai-platform",
      title: "OAP 全平台渠道归因看板",
      url: "https://clairku.github.io/clair-ai-studio/reports/oap-channel-attribution-dashboard-2026-09-04/",
      preview: "oap-channel-attribution-dashboard-2026-09-04.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-04T16:00:00.000+08:00",
      source: "OAP 生产库 Redash 只读聚合｜OAuth 授权用户 × API Key × 近 30 日成功调用三层拆分｜识别千问、豆包、Dify、Coze、Vesta、微信与已登记客户端，并明确 WorkBuddy / 未标注平台的观测缺口｜platform_type=0008 为且慢 broker 代码，不作为平台来源｜低于 5 人单元格脱敏，不含用户明细、Key、Client ID、请求 ID 或凭证",
      access: "production",
      workType: "data-analysis",
      tags: ["OAP", "渠道归因", "千问", "豆包", "WorkBuddy", "Dify", "Coze", "Vesta", "微信", "SCRM", "Cursor", "OAuth", "API Key", "调用量", "用户来源", "数据看板", "数据治理", "证据边界", "公开脱敏", "HTML", "生产"],
    },
    {
      id: "qianwen-user-question-analysis-2026-09-05",
      groupId: "xiaogu",
      title: "千问用户提问行为分析｜为什么绑定了却不开户",
      url: "https://clairku.github.io/clair-ai-studio/reports/qianwen-user-question-analysis-2026-09-05/",
      preview: "qianwen-user-question-analysis-2026-09-05.svg",
      createdAt: "2026-09-05T21:40:00.000+08:00",
      source: "生产数据库直查｜数据截至 2026-09-05 21:00（北京时间）｜语料为 1,961 位千问绑定用户的 15,071 条提问原文｜转化漏斗：绑定 2,638 → 与小顾对话 1,953（74.0%）→ 开立资金账户 334（12.7%）→ 绑定后买入 150 → 完成人生首投 3｜资金侧：绑定后入金 442.4 万元（173 人）、买入 196.0 万元（150 人）、赎回 315.8 万元（58 人），净流入 126.6 万元｜提问结构：预设入口 2,675 条、自由提问 11,729 条，42 位重度用户贡献 49% 提问量，85% 的人只在一天里用过｜摩擦信号按用户原话归类：回答不可执行 215 条、与主理人纪律冲突 123 条、术语门槛 90 条、当场放弃 74 条、想就地下单 44 条｜含三位首投用户的提问与交易合并时间线共 481 个事件｜姓名仅保留姓氏｜正文与明细已加密存储，访问需口令 2026｜可从报告内点击进入「提问明细」页，15,071 条原文逐条可查、支持按用户 ID / 客群 / 关键词检索",
      access: "production",
      workType: "data-analysis",
      tags: ["千问", "且慢", "AI 小顾", "用户提问", "提问分析", "对话分析", "语料分析", "转化漏斗", "开户转化", "首次投资", "入金", "赎回", "净流入", "用户行为", "行为路径", "决策路径", "摩擦点", "流失分析", "新用户", "老用户", "重度用户", "预设提示词", "主理人", "生产数据", "HTML", "生产"],
    },
    {
      id: "doubao-bound-qieman-users-2026-09-05",
      groupId: "xiaogu",
      title: "豆包 × 且慢｜绑定用户深度分析与增长决策",
      url: "https://clairku.github.io/clair-ai-studio/reports/doubao-bound-qieman-users-2026-09-05/",
      preview: "doubao-bound-qieman-users-2026-09-05.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-05T22:00:36.000+08:00",
      source: "OAP OAuth 授权 × 且慢生产数仓 × OAP 调用 × SCRM 只读聚合｜绑定/行为数据生成于 2026-09-05 21:41，口径于 22:00 完成独立复核（北京时间）；资产为 2026-09-04 完整快照｜当前有效授权 341 人，其中授权时新建且慢身份 194 人、已有身份 147 人；194 名新身份的资金账户、绑卡、风测与非钱包买入均为 0｜且慢券商 0008 口径下 30 人持有 434.49 万元；11 人绑定后发生非钱包买入，均为绑定前已有投资者，不作因果归因｜35 名同主体用户在绑定后有 3,408 次 OAP 成功调用，但 API Key 缺少 OAuth 客户端/会话级血缘，不能解释为豆包直接使用｜身份键、券商范围和交易口径经双重审计；公开版仅保留聚合数据，不含用户身份、凭证或原始对话",
      access: "production",
      workType: "data-analysis",
      tags: ["豆包", "且慢", "OAuth", "用户绑定", "用户增长", "开户漏斗", "资金账户", "交易", "用户资产", "AUM", "OAP", "MCP", "SCRM", "顾问承接", "数据治理", "证据边界", "本体", "生产数据", "公开脱敏", "HTML", "生产"],
    },
    {
      id: "doubao-seven-inflow-paths-2026-09-05",
      groupId: "xiaogu",
      title: "豆包 × 且慢｜7 位入金用户路径深析",
      url: "https://clairku.github.io/clair-ai-studio/reports/doubao-seven-inflow-paths-2026-09-05/",
      preview: "doubao-seven-inflow-paths-2026-09-05.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-07T10:10:00.000+08:00",
      source: "OAP OAuth 会话令牌 × 且慢账户 / 风测 / 交易 / ROOT 资产日表 × SCRM 只读核验｜锁定原看板数据截止 2026-09-05 22:33，资产为 2026-09-04 完整快照｜原自然日口径 7 人正向入账 9,358 元；逐人审计后，严格晚于首次会话日期的为 6 人 / 8,258 元，另有 1,100 元与首次会话同日、先后不可判定｜7 人均在会话前完成开户、绑卡、风测和人生首投；6 人会话后发生 15 笔非钱包买入合计 23,670 元｜U02 / U04 / U07 呈交易后次日等额入账，U03 买入 18,800 元而新增入账仅 23 元，说明 input_amount 不能直接等同净新增现金｜未发现会话后 SCRM 跟进、接通电话或会议记录；不作豆包因果归因｜公开版仅含 U01—U07 匿名标签、资产区间与必要金额，不含身份键、联系方式、订单号、产品代码或原始对话",
      access: "production",
      workType: "data-analysis",
      tags: ["豆包", "且慢", "AI 小顾", "用户路径", "入金审计", "使用后转化", "OAuth", "会话令牌", "存量客户", "交易", "资金入账", "T+1", "路径分析", "归因", "证据边界", "SCRM", "生产数据", "公开脱敏", "交互报告", "HTML", "生产"],
    },
    {
      id: "doubao-qieman-user-dashboard",
      groupId: "xiaogu",
      title: "豆包 × 且慢｜使用后转化看板",
      url: "https://clairku.github.io/clair-ai-studio/reports/doubao-qieman-user-dashboard/",
      preview: "doubao-qieman-user-dashboard.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-05T21:43:14.000+08:00",
      source: "OAP OAuth 授权 × 且慢生产数仓只读聚合｜数据截至 2026-09-18 17:33（北京时间），资产为 2026-09-17 最新完整快照｜1,114 人完成豆包授权，1,057 人产生至少一次 OAuth 会话令牌，共 39,870 次，使用代理覆盖率 94.9%；工具级实调用人数因缺少豆包 client_id × user_id 回连暂不可得｜以首次会话令牌为锚点：新增开户 3、绑卡 3、风测 4、首投 0；严格晚于首次会话日期的正向入账为 21 人 / 9.88 万元，另有 0.35 万元与首次会话同日、先后不可判定；自然日关联口径合计 23 人 / 10.22 万元｜input_amount 不等同独立现金充值；且慢券商 0008 存量保有 1,965.60 万元不归因于豆包｜仅公开聚合统计，不含用户身份、凭证、请求 ID 或原始对话",
      access: "production",
      workType: "data-analysis",
      tags: ["豆包", "且慢", "OAuth", "使用后转化", "AI 小顾", "开户", "绑卡", "风险测评", "首投", "入金规模", "用户增长", "新用户", "老用户", "用户画像", "账户准备度", "归因缺口", "生产数据", "交互看板", "HTML", "生产"],
    },
    {
      id: "doubao-mcp-user-panorama-2026-09-05",
      groupId: "xiaogu",
      title: "豆包上架盈米 MCP｜上架三周用户全景",
      url: "https://clairku.github.io/clair-ai-studio/reports/doubao-mcp-user-panorama-2026-09-05/",
      preview: "doubao-mcp-user-panorama-2026-09-05.svg",
      createdAt: "2026-09-05T22:04:00.000+08:00",
      source: "生产数据库直查（ying99_oap × ying99_accounts × ying99_asset）｜数据截至 2026-09-18 17:00（北京时间），窗口 8-28 上架起三周｜通路口径：OAuth（豆包个人版，client_id=doubao）完全可归因；传统 API Key 无客户端归因，豆包办公无独立标识｜OAuth 绑定 1,111 人 / 1,647 次授权 / 仅 1 人撤销，9-14 起日新增加速到 70+；200 人（18.0%）为存量 Key 持有者，占比较首周稀释｜行为（会话令牌代理）：激活率 94.9%，日活峰值 587，办公时段占 59%，51.2% 活跃 ≥3 天，首周用户近 7 日仍活跃 40.9%；9-16 起豆包端令牌轮换突变，会话次数前后不可比｜转化：160 人有且慢基金账户（3 户绑定后新开、4 人新绑卡，首 9 日为零后破零）；87 人持仓 1,967.9 万元，绑定后 65 人净入金 +211.1 万元、30 户零资产激活｜工程信号：536 次重复授权中 63% ≤60 秒，授权双发仍在｜结构性缺口未变：豆包 OAuth 调用不落工具级明细，提问文本协议层即不可得｜仅聚合统计，无用户身份明细",
      access: "production",
      workType: "data-analysis",
      tags: ["豆包", "盈米MCP", "OAP", "OAuth", "传统Key", "账号绑定", "绑定走势", "用户行为", "活跃留存", "时段分布", "开户", "绑卡", "入金", "转化漏斗", "沉睡激活", "工具偏好", "提问清单", "数据缺口", "授权双发", "口径", "生产数据", "HTML", "生产"],
    },
    {
      id: "doubao-user-acquisition-dashboard",
      groupId: "xiaogu",
      title: "豆包・盈米AI服务｜用户数据看板",
      url: "https://clairku.github.io/clair-ai-studio/reports/doubao-user-acquisition-dashboard/",
      preview: "doubao-user-acquisition-dashboard.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-09-18T18:30:00.000+08:00",
      source: "盈米本体 × 生产数据库｜豆包有效 OAuth 授权用户，按首次授权与注册时间判定新老户｜新投、首投、复投统一统计钱包充值或银行卡直付产品；宝内原余额买产品不重复计入金｜老户唤回拆成首次入金和清仓后唤回｜含增长趋势、经营画像、OAuth 使用代理与转化个例；数据截止、资产日和最新人数金额以看板内快照为准",
      access: "production",
      workType: "data-analysis",
      tags: ["豆包", "且慢", "AI 小顾", "豆包引流", "盈米MCP", "OAuth", "用户增长", "用户画像", "用户行为", "新用户", "老用户", "用户资产", "保有规模", "入金", "交易", "首次投资", "投资行为", "年龄分布", "性别分布", "居住地", "微信公众号", "小顾使用", "每日增量", "交互分析", "数据明细", "数据看板", "本体", "生产数据", "HTML", "生产"],
    },
    {
      id: "qianwen-user-acquisition-dashboard",
      groupId: "xiaogu",
      title: "千问 X 且慢AI小顾｜用户数据看板",
      url: "https://clairku.github.io/clair-ai-studio/reports/qianwen-user-acquisition-dashboard/",
      internalReportUrl: "https://ontology-dashboard.yingmi-inc.com/r/4c5e1086-99d9-4bef-8882-330459d7edf0",
      internalReportLabel: "本体看板 · 用户与提问可刷新 · 财资为历史对照",
      relatedLinks: [{
        label: "完整客群与口径 · 10月30日快照",
        url: "https://clairku.github.io/clair-ai-studio/reports/qianwen-user-acquisition-dashboard/complete-snapshot-20261030.html",
      }, {
        label: "用户案例分析 · 真实动态 · 需盈米登录",
        url: "https://ontology-dashboard.yingmi-inc.com/r/8108a7b6-e9ce-45a4-8f41-48603d2449b8",
      }],
      preview: "qianwen-user-acquisition-dashboard.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-17T10:38:15.000+08:00",
      source: "盈米本体 × 生产数据库｜千问与且慢绑定用户，按首次绑定与注册时间判定新老户｜新投、首投、复投统一统计钱包充值或银行卡直付产品；宝内原余额买产品不重复计入金｜老户唤回拆成首次入金和清仓后唤回｜含增长趋势、经营画像、用户提问分析与转化个例；数据截止、资产日和最新人数金额以看板内快照为准",
      access: "production",
      workType: "data-analysis",
      tags: ["千问", "且慢", "AI 小顾", "千问引流", "用户增长", "用户画像", "用户行为", "新用户", "老用户", "用户资产", "保有规模", "入金", "交易", "首次投资", "投资行为", "年龄分布", "性别分布", "居住地", "微信公众号", "小顾使用", "每日增量", "交互分析", "数据明细", "数据看板", "本体", "生产数据", "HTML", "生产"],
    },
    {
      id: "qieman-ai-practice-sharing-visual-2026-08-14",
      groupId: "reporting",
      title: "且慢 AI 实践分享｜逐章配图可视化报告",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-ai-practice-sharing-visual-2026-08-14/",
      preview: "qieman-ai-practice-sharing-visual-2026-08-14.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-14T05:20:00.000+08:00",
      source: "飞书《AI 实践分享》revision 1748｜按十二章指引逐章配图：双重不可能三角原图 × 入口迁移重绘图 × 服务/系统关系图 × 小顾脱敏生产画面 × 千问链路与微信联调截图 × 5 段完整录屏演示（页面内可播放）｜冲突口径数字不上大屏｜公开脱敏交互式 HTML",
      access: "production",
      workType: "reporting",
      tags: ["且慢", "AI 小顾", "AI 开放平台", "OAP", "千问", "微信", "录屏演示", "逐章配图", "管理汇报", "证据治理", "CLAIR", "HTML", "公开脱敏", "生产"],
    },
    {
      id: "qieman-ai-growth-oap-integrated-2026-08-14",
      groupId: "reporting",
      title: "AI时代，且慢如何存在与增长｜小顾 × OAP 完整证据版",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-ai-growth-oap-integrated-2026-08-14/",
      preview: "qieman-ai-growth-oap-integrated-2026-08-14.png",
      pinned: true,
      position: 0,
      createdAt: "2026-08-14T03:18:00.000+08:00",
      source: "且慢 AI 增长报告 × 盈米 AI 开放平台生产报告 × CAP × 外部平台与监管一手资料｜42 屏完整证据：投顾信任内核—App / Agent 双端角色—小顾真实任务与生产实测—OAP 能力治理—AI 实验室—外部分发—可归因任务飞轮—指标树与 90 天行动｜公开脱敏交互式 HTML；事实、推断、缺失与目标态分开",
      access: "production",
      workType: "reporting",
      tags: ["且慢", "AI 时代", "存在形态", "投顾服务网络", "AI 小顾", "AI 开放平台", "OAP", "MCP", "Skills", "Agent", "AI 实验室", "机构服务", "增长", "管理汇报", "证据治理", "CLAIR", "HTML", "公开脱敏", "生产"],
    },
    {
      id: "yingmi-ai-oap-growth-showcase-2026-08-14",
      groupId: "reporting",
      title: "且慢 AI 产品实践｜服务做深，能力破圈",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-oap-growth-showcase-2026-08-14/",
      preview: "yingmi-ai-oap-growth-showcase-2026-08-14.png",
      pinned: true,
      position: 0,
      createdAt: "2026-08-14T02:55:00.000+08:00",
      source: "飞书《且慢AI产品实践》revision 2157 × P3 能力边界实证 × P5 脱敏完成态录频 × OAP 502 日增长图 × 千问传播去重审计｜18 屏逐章完整覆盖，含可播放 MP4｜公开脱敏版",
      access: "production",
      workType: "reporting",
      tags: ["且慢", "AI 小顾", "AI 开放平台", "OAP", "CAP", "用户增长", "微信", "千问", "完成态录频", "证据审计", "管理汇报", "CLAIR", "HTML", "脱敏", "生产"],
    },
    {
      id: "qieman-ai-growth-practice-2026-08-14",
      groupId: "ai-platform",
      title: "且慢怎么快起来、怎么破圈？｜从服务验证到增长闭环",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-ai-growth-practice-2026-08-14/",
      preview: "qieman-ai-growth-practice-2026-08-14.png",
      pinned: true,
      position: 0,
      createdAt: "2026-08-14T03:10:00.000+08:00",
      source: "飞书汇报 revision 1748 × 8·14 CAP 模式 × 8·13 小顾生产实测 × OAP 近期经营报告 × 千问传播与归因审计｜13 章单线叙事：服务价值验证—能力资产化—外部入口分发—经营闭环｜20 万 / 300 万及 95% / 80% / 40% 等冲突口径不做成果大屏｜公开脱敏交互式 HTML",
      access: "production",
      workType: "reporting",
      tags: ["且慢", "AI 小顾", "AI 开放平台", "OAP", "CAP", "增长", "服务生产", "千问", "产品实践", "管理汇报", "证据治理", "CLAIR", "HTML", "公开脱敏", "生产"],
    },
    {
      id: "qieman-cap-product-paradigm-2026-08-14",
      groupId: "product-planning",
      title: "且慢 CAP 产品模式｜从固定产品到服务生产系统",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-cap-product-paradigm-2026-08-14/",
      preview: "qieman-cap-product-paradigm-2026-08-14.png",
      pinned: true,
      position: 0,
      createdAt: "2026-08-14T00:45:00.000+08:00",
      source: "《2026且慢产品思考规划》7 页 PPTX｜逐页重构为生态拓扑、责任契约、双重不可能三角、CAP 生成引擎、九维变形、需求沙盘与 Workflow 构建器｜70%、30%、1 小时～1 天均按原稿标为目标态，不作为已达成结果｜专属可交互 HTML 报告",
      access: "production",
      workType: "product-planning",
      tags: ["且慢", "CAP", "产品模式", "产品规划", "AI 实验室", "AI 开放平台", "服务生产", "原子能力", "需求分流", "工作流", "管理汇报", "CLAIR", "HTML", "生产"],
    },
    {
      id: "qianwen-impact-showcase-2026-08-13",
      groupId: "reporting",
      title: "盈米 × 千问｜上线传播成效与经典案例",
      url: "https://clairku.github.io/clair-ai-studio/reports/qianwen-impact-showcase-2026-08-13/",
      preview: "qianwen-impact-showcase-2026-08-13.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-13T11:05:00.000+08:00",
      source: "佳静两版媒体监测表 × 今日头条公开信息流 × 5 段用户提供录屏｜257 个独立内容、235 篇文章、22 条视频｜表内阅读 3,274,357、公开展现 448,514，阅读/展现/播放不混加｜5 个直版经典案例同时呈现、可直接播放｜公开脱敏版",
      access: "production",
      workType: "executive-report",
      tags: ["盈米基金", "且慢小顾", "阿里千问", "传播成效", "经典案例", "媒体传播", "视频案例", "曝光口径", "品牌影响力", "管理汇报", "CLAIR", "HTML", "脱敏", "生产"],
    },
    {
      id: "qieman-xiaogu-service-card-landscape-2026-08-13",
      groupId: "xiaogu",
      title: "且慢小顾全服务问题与卡片画廊｜15 问覆盖 35 卡",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-xiaogu-service-card-landscape-2026-08-13/",
      preview: "qieman-xiaogu-service-card-landscape-2026-08-13.png",
      pinned: true,
      position: 0,
      createdAt: "2026-08-13T10:48:42.000+08:00",
      modifiedAt: "2026-08-13T13:30:00.000+08:00",
      source: "且慢小顾登录态生产体验 × 前端 CARD_REGISTRY 核验｜15 个核心问题覆盖 35 个注册组件，20 个快捷服务与 15 张生产效果截图集中展示｜23 个真实独立落卡、5 个降级呈现、7 个未独立落卡｜公开基金/市场原图；账户收益与定制方案脱敏",
      access: "production",
      workType: "competitive-research",
      tags: ["且慢", "AI 小顾", "服务卡片", "生产体验", "问题集", "截图画廊", "组件清单", "场景测试", "账户服务", "基金研究", "产品评测", "CLAIR", "HTML", "脱敏", "生产"],
    },
    {
      id: "yingmi-qianwen-launch-media-monitor-2026-08-12",
      groupId: "reporting",
      title: "盈米 × 千问上线事件｜准确口径与正文去重",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-qianwen-launch-media-monitor-2026-08-12/",
      preview: "yingmi-qianwen-launch-media-monitor-2026-08-12.png",
      pinned: true,
      position: 0,
      createdAt: "2026-08-12T16:20:00.000+08:00",
      modifiedAt: "2026-08-13T09:10:00.000+08:00",
      source: "佳静去重版 296 条为内容母表，不去重版 1,478 条用于追溯｜规范标题后以导出正文强一致证据合并同稿，最终 257 个独立内容：235 篇文章、22 条视频｜佳静表内阅读量 3,274,357（2026-08-12 快照）｜公开阅读更新 0 条；今日头条两条公开展现合计 448,514，阅读/展现/播放不混加｜11 个表内阅读破万内容全部可点击｜动态汇总、筛选搜索排序、重复合并审计与 CSV 导出｜公开脱敏版",
      access: "production",
      workType: "data-analysis",
      tags: ["盈米基金", "且慢小顾", "阿里千问", "舆情分析", "传播分析", "正文去重", "准确口径", "阅读与展现", "破万链接", "视频传播", "企微补充", "数据看板", "筛选汇总", "CLAIR", "HTML", "脱敏", "生产"],
    },
    {
      id: "fund-benchmark-display-audit-2026-08-12",
      groupId: "product-planning",
      title: "基金业绩比较基准同步展示｜监管、盈米与平台实测",
      url: "https://clairku.github.io/clair-ai-studio/reports/fund-benchmark-display-audit-2026-08-12/",
      preview: "fund-benchmark-display-audit-2026-08-12.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-12T18:00:00.000+08:00",
      source: "证监会第 3 号公告 × 基金业协会操作细则 × 内部受限项目台账 × 且慢/天天/好买/雪球 005827 网页实测｜公开脱敏版",
      access: "production",
      workType: "competitive-research",
      tags: ["且慢", "业绩比较基准", "合规", "竞品调研", "需求评审", "证据审计", "CLAIR", "HTML", "脱敏", "生产"],
    },
    {
      id: "oap-tool-governance-audit-2026-08-11",
      groupId: "ai-platform",
      title: "OAP 工具全量审计｜官网 69 项 vs 官方空间 174 条",
      url: "https://clairku.github.io/clair-ai-studio/reports/oap-tool-governance-audit-2026-08-11/",
      preview: "oap-tool-governance-audit-2026-08-11.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-12T10:04:27.000+08:00",
      source: "OAP 官网 × 官方空间 Dashboard × 服务分组 × 发布审核 × 审计日志｜公开脱敏版：69/174 口径、逐项映射、重复、分类漂移、历史与治理",
      access: "production",
      workType: "governance-review",
      tags: ["OAP", "MCP", "工具治理", "数据口径", "重复审计", "发布治理", "HTML", "脱敏", "生产"],
    },
    {
      id: "product-demand-pulse-2026-08-11",
      groupId: "product-planning",
      title: "痛点消消乐｜产品共创作战台",
      url: "https://clairku.github.io/clair-ai-studio/reports/product-demand-pulse/",
      preview: "product-demand-pulse-2026-08-11.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-11T19:20:00.000+08:00",
      source: "产品共创作战台｜4 个已提交，4 个已上线，2 位 PM 跑通端到端；支持新增待处理需求、PM 指派、四象限与增量更新包",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "产品团队", "本体", "用户痛点", "需求共创", "端到端", "需求地图", "HTML", "脱敏", "生产"],
    },
    {
      id: "qieman-mcp-account-username-bug-2026-08-11",
      groupId: "ai-platform",
      title: "且慢 MCP 个人中心用户名异常｜BUG 与修复前置准备",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-mcp-account-username-bug-2026-08-11/",
      preview: "qieman-mcp-account-username-bug-2026-08-11.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-11T15:55:00.000+08:00",
      source: "实践文档 × 线上复现 × 当前主干 × 本体生产聚合｜4 位用户、0.043%；脱敏公开版不含 PII、API Key、生产明细或更新语句",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "MCP", "BUG", "STARGATE", "本体", "根因分析", "数据质量", "修复准备", "HTML", "脱敏", "生产"],
    },
    {
      id: "ai-trading-capability-plan-2026-08-11",
      groupId: "xiaogu",
      title: "AI 交易能力规划｜从五条任务收口为一条服务闭环",
      url: "https://clairku.github.io/clair-ai-studio/reports/ai-trading-capability-plan-2026-08-11/",
      preview: "ai-trading-capability-plan-2026-08-11.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-11T11:17:00.000+08:00",
      source: "5 张内部协同截图 × 内容生产工作包 Wiki revision 258｜脱敏公开版：P0 沙箱纵切、P1 三个支撑样板、P2 服务入口扩展",
      access: "production",
      workType: "product-planning",
      tags: ["且慢", "AI 小顾", "投顾服务", "AI 交易", "产品规划", "市场温度", "Skills", "工具治理", "CLAIR", "HTML", "脱敏", "生产"],
    },
    {
      id: "auto-follow-requirement-review-2026-08-10",
      groupId: "product-planning",
      title: "长赢自动跟车即时提醒｜需求评审",
      url: "https://clairku.github.io/clair-ai-studio/reports/auto-follow-requirement-review-2026-08-10/",
      preview: "auto-follow-requirement-review-2026-08-10.png",
      pinned: true,
      position: 0,
      createdAt: "2026-08-10T14:12:00.000+08:00",
      source: "GitLab e10f400 × Figma 自动跟车优化｜交易状态、自动/手动防重、跨 15:00 交易日一致性、验收与根因治理",
      access: "production",
      workType: "requirement-review",
      tags: ["且慢", "长赢", "需求评审", "自动跟车", "交易安全", "Figma", "CLAIR", "HTML", "生产"],
    },
    {
      id: "individual-finance-agent-evaluation-2026-08-10",
      groupId: "ai-platform",
      title: "个人理财 Agent 候选作品｜全场景能力测评",
      url: "https://clairku.github.io/clair-ai-studio/reports/individual-finance-agent-evaluation-2026-08-10/",
      preview: "individual-finance-agent-evaluation-2026-08-10.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-10T13:30:00.000+08:00",
      source: "公开仓库 master@7f117a1｜构建、562 条单测、52 条 E2E、9 类场景、3 基金问答矩阵、桌面/390px 与安全审计",
      access: "production",
      workType: "data-analysis",
      tags: ["Agents", "候选人评测", "金融 Agent", "数据分析", "安全审查", "响应式", "HTML", "生产"],
    },
    {
      id: "yingmi-skill-stability-eval-2026-08-09",
      groupId: "ai-platform",
      title: "yingmi-skill 三轮稳定性评测｜真实波动与测试误报",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-skill-stability-eval-2026-08-09/",
      preview: "yingmi-skill-stability-eval-2026-08-09.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-09T20:00:00.000+08:00",
      source: "skill-upper 0.7.0 × yingmi-skill 0.1.5｜4 个核心用例 × 3 次独立运行｜公开页仅保留脱敏结果与治理建议",
      access: "production",
      workType: "data-analysis",
      tags: ["AI 开放平台", "Skills", "yingmi-skill", "稳定性评测", "MCP", "数据分析", "HTML", "脱敏", "生产"],
    },
    {
      id: "skill-governance-audit-2026-08-09",
      groupId: "knowledge",
      title: "Skill 全量治理审计｜重复、失效、风险与可删减清单",
      url: "https://clairku.github.io/clair-ai-studio/reports/skill-governance-audit-2026-08-09/",
      preview: "skill-governance-audit-2026-08-09.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-09T19:28:00.000+08:00",
      source: "248 个 Skill 目录实时盘点｜公开页仅保留数量、方法与治理结论；完整名称、路径、逐项判断和 CSV 仅本地保存",
      access: "production",
      workType: "governance-review",
      tags: ["Skill 治理", "知识治理", "安全审查", "重复清理", "Codex", "HTML", "脱敏", "生产"],
    },
    {
      id: "obsidian-agent-stack-install-2026-08-09",
      groupId: "knowledge",
      title: "Obsidian × Agent 本地知识栈｜安装与安全验证",
      url: "https://clairku.github.io/clair-ai-studio/reports/obsidian-agent-stack-install-2026-08-09/",
      preview: "obsidian-agent-stack-install-2026-08-09.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-09T18:50:00.000+08:00",
      source: "9 个公共仓库 × 69 个 Skills × ctx 本地索引 × 4 个 Obsidian 插件｜分层安装、真实运行验证与自动写入门禁",
      access: "production",
      workType: "governance-review",
      tags: ["Obsidian", "Agent Skills", "Codex", "知识治理", "本地优先", "安全审查", "HTML", "生产"],
    },
    {
      id: "third-party-platform-regulatory-filing-2026-08-08",
      groupId: "knowledge",
      title: "第三方平台合作监管报送｜受控材料索引",
      url: "https://clairku.github.io/clair-ai-studio/reports/third-party-platform-regulatory-filing-2026-08-08/",
      preview: "third-party-platform-regulatory-filing-2026-08-08.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-08T23:20:00.000+08:00",
      source: "内部监管报送准备｜公开页仅保留脱敏索引，不存储申请正文、业务流程、系统边界、测试截图或个人信息",
      access: "production",
      workType: "governance-review",
      tags: ["知识治理", "治理审查", "监管报备", "第三方平台", "HTML", "生产"],
    },
    {
      id: "qianwen-qieman-task-assistant-demo-2026-08-07",
      groupId: "ai-platform",
      title: "千问任务助理 × 且慢 AI 小顾｜理财诊断合作方案与产品 DEMO",
      url: "https://clairku.github.io/clair-ai-studio/reports/qianwen-qieman-task-assistant-demo-2026-08-07/",
      preview: "qianwen-qieman-task-assistant-demo-2026-08-07.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-07T18:40:00.000+08:00",
      source: "完全参照千问 APP 任务助理设计的 11 屏高保真 DEMO｜全市场基金诊断 · 风险偏好 · 持仓匹配 · 家庭财务 · 市场周报 → 一键转入且慢定制方案 / AI 小顾解读 / 人工顾问",
      access: "production",
      workType: "product-demo",
      tags: ["千问", "且慢", "AI 小顾", "AI 开放平台", "MCP", "合作方案", "基金诊断", "家庭财务", "概念原型", "HTML", "生产"],
    },
    {
      id: "qieman-advisor-service-redesign-2026-08-07",
      groupId: "xiaogu",
      title: "且慢投顾全生命周期盘点与重构｜从页面经营到个人投资服务",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-advisor-service-redesign-2026-08-07/",
      preview: "qieman-advisor-service-redesign-2026-08-07.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-07T18:20:00.000+08:00",
      source: "全量页面 × 2026月度趋势 × 资金归因审计｜规划默认、定制优先、主动编排、自助筛选与用户组件自定义",
      access: "production",
      workType: "product-planning",
      tags: ["且慢", "投顾服务", "AI 小顾", "产品规划", "数据分析", "本体", "概念原型", "HTML", "生产"],
    },
    {
      id: "qieman-advisor-page-redesign-2026-08-07",
      groupId: "product-planning",
      title: "且慢投顾页｜本体盘点与新版设计方案",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-advisor-page-redesign-2026-08-07/",
      preview: "qieman-advisor-page-redesign-2026-08-07.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-07T10:00:00.000Z",
      source: "投顾页 × 投资工具 × 策略营销 × AI 小顾｜本体实测 + 埋点转化 + 十年迭代史 → 五问题诊断 · 五条洞察 · 小顾驱动的七层新版蓝图与组件化路线",
      access: "production",
      workType: "product-planning",
      tags: ["且慢", "投顾服务", "产品规划", "AI 小顾", "投顾页改版", "使用转化", "配置地图", "服务组件", "CLAIR", "HTML", "生产"],
    },
    {
      id: "clair-product-design-reviewer-2026-08-06",
      groupId: "ai-workbench",
      title: "Clair Review OS｜产品与设计智能评审器",
      url: "https://clairku.github.io/clair-ai-studio/reports/clair-product-design-reviewer-2026-08-06/",
      preview: "clair-product-design-reviewer-2026-08-06.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-06T16:30:00.000Z",
      source: "高级产品原则 × 且慢业务红线 × Clair 个人规则 × 正反边界案例｜原文定位、PM 版复制、案例学习与受控进化",
      access: "production",
      workType: "requirement-review",
      tags: ["AI 工作台", "需求评审", "产品设计", "案例库", "受控进化", "且慢", "Skills", "HTML", "生产"],
    },
    {
      id: "gpt-codex-plan-analysis-2026-08-04",
      groupId: "ai-workbench",
      title: "GPT / Codex 使用分析与方案建议",
      url: "https://clairku.github.io/clair-ai-studio/reports/gpt-codex-plan-analysis-2026-08-04/",
      preview: "gpt-codex-plan-analysis-2026-08-04.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-04T09:25:00.000Z",
      source: "近两个月本地 Codex Token 结构 × 官方套餐与费率核验 × 模型路由建议｜公开直达",
      access: "production",
      workType: "data-analysis",
      tags: ["个人", "Codex", "GPT", "Token", "数据分析", "模型路由", "套餐建议", "公开", "CLAIR", "HTML", "生产"],
    },
    {
      id: "yingmi-oap-report-2026-08-03",
      groupId: "ai-platform",
      title: "盈米 AI 开放平台｜8·3 项目汇报（增长可视化内嵌版）",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-oap-report-2026-08-03/",
      preview: "yingmi-oap-report-2026-08-03.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-03T22:30:00.000Z",
      source: "飞书十项框架 × Clair 视觉模版｜用户增长章节内嵌 OAP 历程·里程碑与增长走势交互图（oap-journey-metrics-2026-08-02）",
      access: "production",
      workType: "reporting",
      tags: ["AI 开放平台", "OAP", "项目汇报", "飞书框架", "用户增长", "微信", "千问", "AI 实验室", "商化准备", "HTML", "生产"],
    },
    {
      id: "oap-executive-report-2026-08-03",
      groupId: "ai-platform",
      title: "盈米 AI 开放平台｜8·3 项目汇报（Executive 视觉版）",
      url: "https://clairku.github.io/clair-ai-studio/reports/oap-executive-report-2026-08-03/",
      preview: "oap-executive-report-2026-08-03.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-03T20:00:00.000Z",
      source: "飞书 revision 30 十项框架｜OKR 复算 · 微信千问双入口 · 九平台三层货架 · AI 实验室 · 商化闭环",
      access: "production",
      workType: "reporting",
      tags: ["AI 开放平台", "OAP", "项目汇报", "OKR 复算", "微信", "千问", "AI 实验室", "商业化", "HTML", "生产"],
    },
    {
      id: "oap-project-report-feishu-framework-2026-08-03",
      groupId: "ai-platform",
      title: "盈米 AI 开放平台｜8·3 汇报（十项框架）",
      url: "https://clairku.github.io/clair-ai-studio/reports/oap-project-report-feishu-framework-2026-08-03/",
      preview: "oap-project-report-feishu-framework-2026-08-03.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-03T19:45:00.000Z",
      source: "飞书 v2 revision 66 十项大纲｜用户增长可视化已纳入 · 四类机构榜单 · OKR 复算 · 千问微信双入口 · 公开直达",
      access: "production",
      workType: "reporting",
      tags: ["AI 开放平台", "OAP", "项目汇报", "OKR 复算", "千问", "微信", "货架矩阵", "AI 实验室", "公开", "HTML", "生产"],
    },
    {
      id: "yingmi-ai-oap-h2-2026-08-03",
      groupId: "ai-platform",
      title: "盈米 AI 开放平台｜2026 H2 项目汇报",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-oap-h2-2026-08-03/",
      preview: "yingmi-ai-oap-h2-2026-08-03.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-03T19:00:00.000Z",
      source: "飞书文档五条主线｜项目进展 × 产品规划 × 商化准备 × 往外看 × 向内看 → OAP 商业闭环",
      access: "production",
      workType: "reporting",
      tags: ["AI 开放平台", "OAP", "MCP", "Skills", "Agent", "千问", "商化准备", "竞品分析", "HTML", "生产"],
    },
    {
      id: "yingmi-ai-open-platform-progress-2026-08-03",
      groupId: "ai-platform",
      title: "盈米 AI 开放平台项目汇报",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-open-platform-progress-2026-08-03/",
      preview: "yingmi-ai-oap-framework-2026-08-03.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-03T18:00:00.000Z",
      source: "飞书文档｜平台架构、业务规模与商业化进展全景视图",
      access: "production",
      workType: "reporting",
      tags: ["AI 开放平台", "OAP", "MCP", "Skills", "Agent", "商业化", "项目汇报", "HTML", "生产"],
    },
    {
      id: "oap-project-review-2026-08-03",
      groupId: "ai-platform",
      title: "盈米 AI 开放平台｜8·3 项目汇报（证据版）",
      url: "https://clairku.github.io/clair-ai-studio/reports/oap-project-review-2026-08-03/",
      preview: "oap-project-review-2026-08-03.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-02T19:30:00.000Z",
      source: "指定飞书 Wiki revision 30｜OKR 数据 × 用户增长可视化 × 微信/千问双入口 × 渠道矩阵 × 能力治理 × AI 实验室 × 商化，15 章节 13 张原图证据",
      access: "production",
      workType: "reporting",
      tags: ["AI 开放平台", "OAP", "项目汇报", "OKR", "微信", "千问", "AI 实验室", "商化准备", "HTML", "生产"],
    },
    {
      id: "yingmi-oap-project-briefing-2026-08-03",
      groupId: "ai-platform",
      title: "盈米 AI 开放平台｜8·3 项目汇报（框架全景）",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-oap-project-briefing-2026-08-03/",
      preview: "yingmi-oap-project-briefing-2026-08-03.svg",
      pinned: false,
      createdAt: "2026-08-02T19:15:00.000Z",
      source: "飞书源稿十项框架（revision 1934）｜OKR → 关键举措 → 里程碑 → 微信/千问 → 渠道矩阵 → 能力体系 → 系统建设 → AI 实验室 → 商化 → 行业 → 问题回顾",
      access: "production",
      workType: "reporting",
      tags: ["AI 开放平台", "OAP", "项目汇报", "飞书框架", "微信", "千问", "渠道矩阵", "AI 实验室", "HTML", "生产"],
    },
    {
      id: "oap-report-collaboration-retrospective-2026-08-04",
      groupId: "ai-platform",
      title: "一次报告，如何变成一套系统｜OAP 协作复盘",
      url: "https://clairku.github.io/clair-ai-studio/reports/oap-report-collaboration-retrospective-2026-08-04/",
      preview: "oap-report-collaboration-retrospective-2026-08-04.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-04T11:30:00.000Z",
      source: "2026-08-02—03 OAP 报告任务｜证据审计 × 管理叙事 × 多版本收敛 × CLAIR 生产发布",
      access: "production",
      workType: "reporting",
      tags: ["项目复盘", "AI 开放平台", "OAP", "报告方法", "协作", "证据治理", "版本管理", "CLAIR", "HTML", "生产"],
    },
    {
      id: "qieman-ai-practice-sharing-2026-08-13",
      groupId: "ai-platform",
      title: "且慢 AI 产品实践｜小顾验证服务 × 开放平台重构增长",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-ai-practice-sharing-2026-08-13/",
      preview: "qieman-ai-practice-sharing-2026-08-13.png",
      pinned: true,
      position: 0,
      createdAt: "2026-08-13T12:00:00.000+08:00",
      source: "完整实践报告｜战略问题—小顾价值验证—三支清晰产品演示—三次走出—能力与系统关系—微信/千问超级入口—五支传播案例—502 日 OAP 交互增长—NEXT",
      access: "production",
      workType: "reporting",
      tags: ["且慢", "AI 小顾", "AI 开放平台", "OAP", "千问", "微信", "增长", "产品实践", "案例视频", "CLAIR", "HTML", "生产"],
    },
    {
      id: "xiaogu-oap-practice-results-2026-08-10",
      groupId: "ai-platform",
      title: "且慢 AI 小顾 × 盈米 AI 开放平台｜产品实践与成效（中层汇报）",
      url: "https://clairku.github.io/clair-ai-studio/reports/xiaogu-oap-practice-results-2026-08-10/",
      preview: "xiaogu-oap-practice-results-2026-08-10.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-10T14:30:00.000Z",
      source: "小顾八条经验 × OAP 8·3 框架版 × 8·10 最新数据｜月活 2,155 超年度目标 · 申请 9,520 · 调用 935 万 · 内嵌四指标增长交互图",
      access: "production",
      workType: "reporting",
      tags: ["AI 小顾", "AI 开放平台", "OAP", "中层汇报", "产品实践", "成效", "微信", "千问", "行业认可", "用户增长", "CLAIR", "HTML", "生产"],
    },
    {
      id: "qieman-ai-product-practice-oap-edition-2026-08-04",
      groupId: "ai-platform",
      title: "盈米 AI 产品实践｜OAP 模版重制版",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-ai-product-practice-oap-edition-2026-08-04/",
      preview: "qieman-ai-product-practice-oap-edition-2026-08-04.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-04T13:30:00.000Z",
      source: "原《盈米 AI 产品实践》完整内容｜套用 OAP 22 屏框架、视觉系统与交互｜新增独立报告",
      access: "production",
      workType: "reporting",
      tags: ["盈米 AI", "且慢产品", "OAP 模版", "金融服务操作系统", "AI 小顾", "投顾工作台", "微信", "千问", "CLAIR", "HTML", "生产"],
    },
    {
      id: "yingmi-ai-oap-outline-concepts-2026-08-04",
      groupId: "ai-platform",
      title: "OAP 报告大纲页｜三版设计预览",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-oap-outline-concepts-2026-08-04/",
      preview: "yingmi-ai-oap-outline-concepts-2026-08-04.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-04T07:10:00.000Z",
      source: "盈米 AI OAP 28 屏正式报告｜管理层决策地图 × 增长叙事路线 × 平台系统全景",
      access: "production",
      workType: "product-planning",
      tags: ["AI 开放平台", "OAP", "报告大纲", "管理汇报", "信息架构", "视觉设计", "CLAIR", "HTML", "生产"],
    },
    {
      id: "yingmi-ai-oap-framework-2026-08-03",
      groupId: "ai-platform",
      title: "盈米 AI 开放平台｜把能力做成增长",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-oap-framework-2026-08-03/",
      preview: "yingmi-ai-oap-framework-2026-08-03.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-03T02:55:00.000Z",
      source: "飞书文档 revision 1978｜真实增长图 × 微信/千问场景 × 五层能力生产线 × AI 实验室用户共创 × 商化收费路由 × 机构使用 × MCP TOP20",
      access: "production",
      workType: "reporting",
      tags: ["AI 开放平台", "OAP", "项目汇报", "微信", "千问", "能力生产线", "AI 实验室", "用户共创", "商化收费", "企业年包", "按量预付", "机构使用", "MCP TOP20", "HTML", "生产"],
    },
    {
      id: "qieman-mcp-top20-2026-08-03",
      groupId: "ai-platform",
      title: "MCP 全量调用 TOP20｜69 项接口审计",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-mcp-top20-2026-08-03/",
      preview: "qieman-mcp-top20-2026-08-03.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-03T05:00:00.000Z",
      source: "盈米 MCP 接口市场 7 页 69 项全量审计｜剔除时间查询后的业务 TOP20、集中度与类别结构",
      access: "production",
      workType: "data-analysis",
      tags: ["AI 开放平台", "OAP", "MCP", "数据分析", "调用统计", "且慢", "HTML", "生产"],
    },
    {
      id: "yingmi-ai-bottom-up-architecture-2026-08-03",
      groupId: "ai-platform",
      title: "盈米 AI｜双关系图视觉重绘",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-bottom-up-architecture-2026-08-03/",
      preview: "yingmi-ai-bottom-up-architecture-2026-08-03.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-03T10:30:00.000Z",
      source: "服务关系图 × 系统关系图｜原图内容与关系不变 · CLAIR 紫色系宋体重绘",
      access: "production",
      workType: "product-planning",
      tags: ["AI 开放平台", "OAP", "AI 实验室", "AI 工作台", "Stargate", "产品规划", "经营汇报", "HTML", "生产"],
    },
    {
      id: "yingmi-ai-brand-building-effects-2026-08-03",
      groupId: "ai-platform",
      title: "盈米 AI｜品牌建设与效果",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-brand-building-effects-2026-08-03/",
      preview: "yingmi-ai-brand-building-effects-2026-08-03.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-03T02:00:00.000Z",
      source: "MCP 首发 → 分层内容 → 生态共建 → 行业标准｜品牌效果与经营闭环",
      access: "production",
      workType: "reporting",
      tags: ["盈米 AI", "品牌建设", "MCP", "传播复盘", "生态合作", "经营汇报", "HTML", "生产"],
    },
    {
      id: "yingmi-ai-two-modes-four-continuous-2026-08-02",
      groupId: "ai-platform",
      title: "盈米 AI｜持续引擎与势能放大",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-two-modes-four-continuous-2026-08-02/",
      preview: "yingmi-ai-two-modes-four-continuous-2026-08-02.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-02T14:30:00.000Z",
      source: "一张总图｜四个持续核心引擎 → 开放平台 → 两种接入模式 → 更多群体与势能",
      access: "production",
      workType: "reporting",
      tags: ["AI 开放平台", "OAP", "MCP", "Skills", "Agent", "经营汇报", "渠道布局", "HTML", "生产"],
    },
    {
      id: "clair-executive-visual-report-template-2026-08-02",
      groupId: "ai-workbench",
      title: "Clair 专用报告模板 2.1",
      url: "https://clairku.github.io/clair-ai-studio/reports/clair-executive-visual-report-template-2026-08-02/",
      preview: "clair-executive-visual-report-template-2026-08-02.png",
      pinned: true,
      position: 0,
      createdAt: "2026-08-02T15:30:00.000Z",
      source: "Clair Editorial System 2.1｜OAP 同款封面封底 × 统一标题基线 × 报告大纲 × 九类模块 × 双端校验",
      access: "production",
      workType: "reporting",
      tags: ["AI 工作台", "Skills", "专用模板", "经营汇报", "设计系统", "HTML", "生产"],
    },
    {
      id: "yingmi-ai-communications-evidence-report-2026-07-31",
      groupId: "ai-platform",
      title: "盈米 AI｜阶段成果与三路布局",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-communications-evidence-report-2026-07-31/",
      preview: "yingmi-ai-stage-summary-2026-08-02.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-07-31T08:30:00.000Z",
      source: "目标完成 × 三路分发 × 机构使用 × 商业验证 × 品牌影响力",
      access: "production",
      workType: "reporting",
      tags: ["AI 开放平台", "OAP", "MCP", "Skills", "Agents", "经营汇报", "渠道布局", "HTML", "生产"],
    },
    {
      id: "oap-project-report-2026-08-03",
      groupId: "ai-platform",
      title: "盈米 AI 开放平台项目汇报｜从势能走向经营闭环",
      url: "https://clairku.github.io/clair-ai-studio/reports/oap-project-report-2026-08-03/",
      preview: "oap-project-report-2026-08-03.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-02T16:30:00.000Z",
      source: "飞书 P1—P15｜项目进展、双模式四持续、新流量、三层能力、治理、商化与 90 天行动",
      access: "production",
      workType: "reporting",
      tags: ["AI 开放平台", "OAP", "MCP", "Skills", "Agent", "商业化", "老板汇报", "HTML", "生产"],
    },
    {
      id: "stargate-financial-institutions-2026-08-02",
      groupId: "ai-platform",
      title: "Stargate 金融机构使用统计｜488 家接入、需求聚焦基金 AI 投研",
      url: "https://clairku.github.io/clair-ai-studio/reports/stargate-financial-institutions-2026-08-02/",
      preview: "stargate-financial-institutions-2026-08-02.svg",
      pinned: false,
      position: 1,
      createdAt: "2026-08-02T14:30:00.000Z",
      source: "生产数仓实查（ying99_oap）｜剔除盈米口径、类型 TOP10、需求场景与重点机构",
      access: "production",
      workType: "reporting",
      tags: ["AI 开放平台", "OAP", "Stargate", "金融机构", "数据报告", "CLAIR", "公开", "HTML", "生产"],
    },
    {
      id: "ai-h1-review-h2-okr-2026",
      groupId: "ai-platform",
      title: "AI 产品上半年复盘｜下半年 OKR",
      url: "https://clairku.github.io/clair-ai-studio/reports/ai-h1-review-h2-okr-2026/",
      preview: "ai-h1-review-h2-okr-2026.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-02T09:55:00.000Z",
      source: "飞书源文档｜挑战、规模证据、千问/微信、小顾、顾问提效、开放生态与组织转型",
      access: "production",
      workType: "reporting",
      tags: ["AI 开放平台", "AI 小顾", "顾问工作台", "OKR", "经营汇报", "产品规划", "HTML", "生产"],
    },
    {
      id: "qieman-return-rate-incident-review-2026-08-04",
      groupId: "product-planning",
      title: "且慢累计收益率异常｜口径、边界与修复决策",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-return-rate-incident-review-2026-08-04/",
      preview: "qieman-return-rate-incident-review-2026-08-04.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-08-04T14:30:00.000Z",
      source: "QMRD-46867｜三页面同一收益额对应三种收益率；证据审计、算法有效域、指标治理与 PM 决策，公开直达",
      access: "production",
      workType: "data-analysis",
      tags: ["且慢", "累计收益率", "数据分析", "产品规划", "需求评审", "Modified Dietz", "TWR", "口径治理", "公开", "HTML", "生产"],
    },
    {
      id: "family-asset-report-five-visual-directions-2026-07-31",
      groupId: "product-planning",
      title: "家庭资产报告｜五套全新视觉方向",
      url: "https://clairku.github.io/clair-ai-studio/reports/family-asset-report-five-visual-directions-2026-07-31/",
      preview: "family-asset-report-five-visual-directions-2026-07-31.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-07-31T14:30:00.000Z",
      source: "五套 Figma 原生视觉系统｜30 张 A4 样张与选型建议",
      access: "production",
      workType: "requirement-review",
      tags: ["且慢", "需求评审", "产品规划", "投顾服务", "HTML", "生产"],
    },
    {
      id: "family-asset-report-visual-review-2026-07-31",
      groupId: "product-planning",
      title: "家庭资产报告｜旧版视觉评审（已迭代）",
      url: "https://clairku.github.io/clair-ai-studio/reports/family-asset-report-visual-review-2026-07-31/",
      preview: "family-asset-report-visual-review-2026-07-31.svg",
      pinned: false,
      position: 0,
      createdAt: "2026-07-31T13:30:00.000Z",
      source: "旧版 Figma 视觉方案评审｜已由五套全新视觉方向替代",
      access: "production",
      workType: "requirement-review",
      tags: ["且慢", "需求评审", "产品规划", "投顾服务", "HTML", "生产"],
    },
    {
      id: "content-classification-review-sop-2026-07-30",
      groupId: "knowledge",
      title: "宣传推介材料｜内容分层标准与审核 SOP",
      url: "https://clairku.github.io/clair-ai-studio/reports/content-classification-review-sop-2026-07-30/",
      preview: "content-classification-review-sop-2026-07-30.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-07-30T10:40:00.000Z",
      source: "盈米内容治理｜两级分类、事前审核、双轨巡检与记录留痕",
      access: "production",
      workType: "governance-review",
      tags: ["知识治理", "HTML", "生产"],
    },
    {
      id: "qieman-longwin-group-page-review-2026-07-30",
      groupId: "product-planning",
      title: "长赢同路人小组详情页｜双版产品评审",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-longwin-group-page-review-2026-07-30/",
      preview: "qieman-longwin-group-page-review-2026-07-30.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-07-30T08:57:42.000Z",
      source: "左右双版视觉稿｜信息层级、加入资格、协议状态与转化闭环",
      access: "production",
      workType: "requirement-review",
      tags: ["且慢", "需求评审", "投顾服务", "产品规划", "HTML", "生产"],
    },
    {
      id: "ai-xiaogu-personal-service-demo-2026-07-30",
      groupId: "xiaogu",
      title: "AI 小顾｜个人投资服务与卡片广场 Demo",
      url: "https://clairku.github.io/clair-ai-studio/reports/ai-xiaogu-personal-service-demo-2026-07-30/",
      preview: "ai-xiaogu-personal-service-demo-2026-07-30.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-07-30T18:00:00.000Z",
      source: "AI 小顾主动服务、追问归因、账户报告与卡片市场产品原型",
      access: "production",
      workType: "product-demo",
      tags: ["AI 小顾", "投顾服务", "产品规划", "HTML", "生产"],
    },
    {
      id: "ai-service-blueprint-serif-2026-07-30",
      groupId: "reporting",
      title: "盈米 AI 服务蓝图｜统一能力底座与三端业务",
      url: "https://clairku.github.io/clair-ai-studio/reports/ai-service-blueprint-serif-2026-07-30/",
      preview: "ai-service-blueprint-serif-2026-07-30.png",
      pinned: true,
      position: 0,
      createdAt: "2026-07-30T16:30:00.000Z",
      source: "两张业务蓝图视觉稿｜统一宋体版",
      access: "production",
    },
    {
      id: "ai-xiaogu-product-experience-2026-07-30",
      groupId: "xiaogu",
      title: "且慢 AI 小顾｜八条关键产品经验",
      url: "https://clairku.github.io/clair-ai-studio/reports/ai-xiaogu-product-experience-2026-07-30/",
      preview: "ai-xiaogu-product-experience-2026-07-30.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-07-30T12:00:00.000Z",
      source: "AI 小顾产品经验总结",
      access: "production",
    },
    {
      id: "workbench-quality-audit-2026-07-30",
      groupId: "ai-workbench",
      title: "Clair's Studio｜全站质量审计与修复报告",
      url: "https://clairku.github.io/clair-ai-studio/reports/workbench-quality-audit-2026-07-30/",
      preview: "workbench-quality-audit-2026-07-30.svg",
      pinned: true,
      position: 0,
      createdAt: "2026-07-29T18:20:00.000Z",
      source: "生产质量审计",
      access: "production",
    },
    {
      id: "yingmi-ai-materials-compendium-2026-07-30",
      groupId: "ai-platform",
      title: "盈米 AI 业务全景档案｜OAP × 小顾 × 顾问工作台",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-materials-compendium-2026-07-30/",
      pinned: true,
      position: 0,
      createdAt: "2026-07-30T06:30:00.000Z",
      source: "飞书根材料与 40 个档案节点",
      access: "production",
    },
    {
      id: "qieman-ai-product-practice-2026-07-30",
      groupId: "ai-platform",
      title: "盈米 AI 产品实践｜且慢产品团队",
      url: "https://clairku.github.io/clair-ai-studio/reports/qieman-ai-product-practice-2026-07-30/",
      preview: "qieman-ai-product-practice-2026-07-30.svg",
      pinned: true,
      position: 1,
      createdAt: "2026-07-30T10:30:00.000Z",
      source: "且慢产品团队｜业务蓝图 × 微信/千问外部入口 × 小顾全局规划 × 服务生态",
      access: "production",
    },
    {
      id: "ai-three-projects-management-deck-2026-07-30",
      groupId: "reporting",
      title: "盈米 AI 金融服务操作系统蓝图｜用 AI 重做服务生产",
      url: "https://clairku.github.io/clair-ai-studio/reports/ai-three-projects-management-deck-2026-07-30/",
      preview: "ai-three-projects-management-deck-2026-07-30.png",
      pinned: true,
      position: 0,
      createdAt: "2026-07-30T07:00:00.000Z",
      source: "飞书根材料与三个项目汇总",
      access: "production",
    },
    {
      id: "seed-mcp-benchmark",
      groupId: "ai-platform",
      title: "三家金融 MCP / Skills 服务最完整对比｜010350 同题实测",
      url: "https://clairku.github.io/skills/reports/eastmoney-mcp-skills-benchmark-2026-07-28/",
      pinned: true,
      position: 0,
      createdAt: "2026-07-28T10:00:00.000Z",
      source: "近月新增",
      access: "production",
    },
    {
      id: "seed-fund-report",
      groupId: "research",
      title: "东方财富妙想版｜010350 基金深度诊断",
      url: "https://clairku.github.io/skills/reports/eastmoney-fund-report-010350-2026-07-28/",
      pinned: false,
      position: 1,
      createdAt: "2026-07-28T09:30:00.000Z",
      source: "近月新增",
      access: "production",
    },
    {
      id: "storage-big-three-fund-screening",
      groupId: "research",
      title: "存储三巨头基金筛选｜境内 QDII 与港股通",
      url: "https://clairku.github.io/skills/reports/storage-big-three-fund-screening-2026-07-29/",
      pinned: true,
      position: 0,
      createdAt: "2026-07-29T04:49:24.000Z",
      source: "盈米 Skills / MCP",
      access: "production",
    },
    {
      id: "seed-agreement",
      groupId: "ai-platform",
      title: "盈米 MCP 协议审查台",
      url: "https://clairku.github.io/yingmi-mcp-agreement-review/",
      pinned: true,
      position: 0,
      createdAt: "2026-07-28T08:50:00.000Z",
      source: "近月新增",
      access: "production",
    },
    {
      id: "seed-xiaogu",
      groupId: "xiaogu",
      title: "且慢小顾介绍｜AI 投资助手",
      url: "https://clairku.github.io/qieman-mcp-subscription-prototype/xiaogu-intro/",
      pinned: false,
      position: 1,
      createdAt: "2026-07-27T07:40:00.000Z",
      source: "近月新增",
      access: "production",
    },
    {
      id: "seed-strategy",
      groupId: "research",
      title: "公募策略多指标双轴探索器｜四笔钱",
      url: "https://clairku.github.io/qieman-product-research-library/pages/product-research/four-money-metric-axis-explorer-2026-07-27.html",
      pinned: false,
      position: 0,
      createdAt: "2026-07-27T07:20:00.000Z",
      source: "近月新增",
      access: "production",
    },
    {
      id: "seed-ecosystem",
      groupId: "ai-platform",
      title: "盈米 AI 实验室｜服务组件编排 Demo",
      url: "https://clairku.github.io/qieman-product-research-library/pages/ai-lab-demo/",
      pinned: false,
      position: 2,
      createdAt: "2026-07-26T14:40:00.000Z",
      source: "近月新增",
      access: "production",
    },
    {
      id: "qieman-library-index",
      groupId: "knowledge",
      title: "且慢产品研究页面库｜原始总入口",
      url: "https://clairku.github.io/qieman-product-research-library/",
      pinned: true,
      position: 0,
      createdAt: "2026-07-26T09:23:00.000Z",
      source: "研究库",
      access: "production",
    },
    {
      id: "qieman-advisor-inventory",
      groupId: "product-planning",
      title: "且慢投顾模块现况盘点报告",
      url: "https://clairku.github.io/qieman-product-research-library/pages/advisor-revamp/01-投顾模块现况盘点报告.html",
      pinned: false,
      position: 0,
      createdAt: "2026-07-24T09:00:00.000Z",
      source: "研究库",
      access: "production",
    },
    {
      id: "qieman-advisor-direction-research",
      groupId: "product-planning",
      title: "且慢 APP 投顾模块｜现况盘点与改版方向",
      url: "https://clairku.github.io/qieman-product-research-library/pages/product-research/且慢APP投顾模块现况与改版方向-2026-07-23.html",
      pinned: false,
      position: 1,
      createdAt: "2026-07-23T09:00:00.000Z",
      source: "研究库",
      access: "production",
    },
    {
      id: "qieman-advisor-v09",
      groupId: "product-planning",
      title: "且慢投顾页改版｜方向与方案设计 V0.9",
      url: "https://clairku.github.io/qieman-product-research-library/pages/advisor-revamp/02-改版方向与方案设计.html",
      pinned: true,
      position: 2,
      createdAt: "2026-07-24T09:10:00.000Z",
      source: "研究库",
      access: "production",
    },
    {
      id: "qieman-network-research",
      groupId: "product-planning",
      title: "且慢产品现况网络调研报告",
      url: "https://clairku.github.io/qieman-product-research-library/pages/advisor-revamp/00-且慢产品现况网络调研报告.html",
      pinned: false,
      position: 3,
      createdAt: "2026-07-24T09:20:00.000Z",
      source: "研究库",
      access: "production",
    },
    {
      id: "qieman-advisor-final",
      groupId: "product-planning",
      title: "且慢投顾页改版｜推荐方案定稿与备选",
      url: "https://clairku.github.io/qieman-product-research-library/pages/advisor-revamp/03-推荐方案定稿与备选.html",
      pinned: false,
      position: 4,
      createdAt: "2026-07-24T09:30:00.000Z",
      source: "研究库",
      access: "production",
    },
    {
      id: "qieman-advisor-demo",
      groupId: "product-planning",
      title: "且慢投顾页改版交互 Demo｜方案 B",
      url: "https://clairku.github.io/qieman-product-research-library/pages/advisor-revamp/03-投顾页交互DEMO.html",
      pinned: false,
      position: 5,
      createdAt: "2026-07-24T09:40:00.000Z",
      source: "研究库",
      access: "production",
    },
    {
      id: "qieman-advisor-plan",
      groupId: "product-planning",
      title: "且慢投顾页改版｜产品规划与计划书",
      url: "https://clairku.github.io/qieman-product-research-library/pages/advisor-revamp/04-产品规划与计划书.html",
      pinned: false,
      position: 6,
      createdAt: "2026-07-24T09:50:00.000Z",
      source: "研究库",
      access: "production",
    },
    {
      id: "qieman-home-entry-analysis",
      groupId: "xiaogu",
      title: "且慢 App 首页金刚位分析报告｜修正版",
      url: "https://ontology.yingmi-inc.com/a/e5qhqu6j5p?k=1FyXYxD8FOybCMdrKX71uT8J5KtbJ0s8",
      pinned: false,
      position: 2,
      createdAt: "2026-07-23T10:00:00.000Z",
      source: "研究库",
      access: "org",
    },
    {
      id: "qieman-advisor-click-analysis",
      groupId: "product-planning",
      title: "且慢投顾页点击与转化分析",
      url: "https://clairku.github.io/qieman-product-research-library/pages/product-research/且慢投顾页点击与转化分析-2026-07-24.html",
      pinned: false,
      position: 7,
      createdAt: "2026-07-24T10:00:00.000Z",
      source: "研究库",
      access: "production",
    },
    {
      id: "qieman-app-map",
      groupId: "xiaogu",
      title: "且慢 APP 完整功能全景",
      url: "https://clairku.github.io/qieman-product-research-library/pages/qieman-app-panorama/map.html",
      pinned: false,
      position: 3,
      createdAt: "2026-07-24T10:10:00.000Z",
      source: "研究库",
      access: "production",
    },
    {
      id: "qieman-app-deep-analysis",
      groupId: "xiaogu",
      title: "且慢 App 深度产品分析报告",
      url: "https://ontology.yingmi-inc.com/a/634fdzap43?k=Uism1cxnNVIql-cZAw0OwQvbcWib_ghN",
      pinned: false,
      position: 4,
      createdAt: "2026-07-24T10:20:00.000Z",
      source: "研究库",
      access: "org",
    },
    {
      id: "qieman-app-usage",
      groupId: "xiaogu",
      title: "且慢 APP 使用情况与证据",
      url: "https://clairku.github.io/qieman-product-research-library/pages/qieman-app-panorama/usage.html",
      pinned: false,
      position: 5,
      createdAt: "2026-07-24T10:30:00.000Z",
      source: "研究库",
      access: "production",
    },
    {
      id: "qieman-app-roadmap",
      groupId: "xiaogu",
      title: "且慢 APP 深度产品判断与路线图",
      url: "https://clairku.github.io/qieman-product-research-library/pages/qieman-app-panorama/roadmap.html",
      pinned: false,
      position: 6,
      createdAt: "2026-07-24T10:40:00.000Z",
      source: "研究库",
      access: "production",
    },
    {
      id: "qieman-ai-native",
      groupId: "xiaogu",
      title: "且慢 APP AI 原生转型三案",
      url: "https://clairku.github.io/qieman-product-research-library/pages/product-research/且慢APP-AI原生转型三案-2026-07-24.html",
      pinned: true,
      position: 7,
      createdAt: "2026-07-24T10:50:00.000Z",
      source: "研究库",
      access: "production",
    },
    {
      id: "oap-progress-roadmap",
      groupId: "ai-platform",
      title: "OAP 进展与规划汇报",
      url: "https://clairku.github.io/qieman-product-research-library/pages/oap/oap-progress-and-roadmap-2026-07-24.html",
      pinned: false,
      position: 3,
      createdAt: "2026-07-24T11:00:00.000Z",
      source: "研究库",
      access: "production",
    },
    {
      id: "oap-metrics-trend",
      groupId: "ai-platform",
      title: "盈米 AI 开放平台｜上线以来运营趋势",
      url: "https://clairku.github.io/qieman-product-research-library/pages/oap/oap-metrics-trend-2026-07-28.html",
      pinned: true,
      position: 4,
      createdAt: "2026-07-28T10:11:00.000Z",
      source: "近月新增",
      access: "production",
    },
    {
      id: "oap-journey-metrics-2026-08-02",
      groupId: "ai-platform",
      title: "盈米 AI｜关键历程 × 用户增长",
      url: "https://clairku.github.io/qieman-product-research-library/pages/oap/oap-journey-metrics-2026-08-02.html",
      preview: "oap-journey-metrics-2026-08-02.svg",
      pinned: true,
      position: 5,
      createdAt: "2026-08-02T13:40:00.000Z",
      source: "16 个时间组 × 32 件事项 × 置顶联动 × 用户增长走势",
      access: "production",
    },
    {
      id: "oap-reporting-framework",
      groupId: "ai-platform",
      title: "盈米 AI 开放平台｜阶段复盘与 2026 下半年经营计划",
      url: "https://clairku.github.io/qieman-product-research-library/pages/oap/oap-reporting-framework-2026-07-28.html",
      pinned: true,
      position: 6,
      createdAt: "2026-07-30T08:00:00.000Z",
      source: "OAP 管理层汇报成稿",
      access: "production",
    },
    {
      id: "oap-h2-okr-iteration-review",
      groupId: "ai-platform",
      title: "盈米 AI 开放平台｜上线以来迭代复盘与下半年 OKR 汇报",
      url: "https://clairku.github.io/qieman-product-research-library/pages/oap/oap-h2-okr-iteration-review-2026-07-31.html",
      pinned: true,
      position: 7,
      createdAt: "2026-07-31T15:30:00.000Z",
      source: "OAP 管理层汇报",
      access: "production",
    },
    {
      id: "oap-traffic-analysis",
      groupId: "ai-platform",
      title: "盈米 AI 开放平台｜官网统计范围与访问走势",
      url: "https://clairku.github.io/qieman-product-research-library/pages/oap/oap-site-traffic-scope-and-trend-2026-08-27/",
      preview: "oap-site-traffic-scope-and-trend-2026-08-27.png",
      pinned: true,
      position: 8,
      createdAt: "2026-08-27T10:57:00.000Z",
      source: "生产神策 · 全站口径与趋势",
      access: "production",
    },
    {
      id: "eastmoney-platform",
      groupId: "ai-platform",
      title: "东方财富 AI Skills 平台深度竞品分析",
      url: "https://clairku.github.io/skills/reports/eastmoney-ai-skills-platform-analysis-2026-07-28/",
      pinned: false,
      position: 9,
      createdAt: "2026-07-28T08:57:00.000Z",
      source: "近月新增",
      access: "production",
    },
    {
      id: "qieman-strategy-explorer",
      groupId: "research",
      title: "四笔钱策略检视台｜筛选、对比与全指标分析",
      url: "https://clairku.github.io/qieman-strategy-explorer/",
      pinned: false,
      position: 2,
      createdAt: "2026-07-27T16:43:00.000Z",
      source: "近月新增",
      access: "production",
    },
    {
      id: "financial-planning-review",
      groupId: "research",
      title: "财务规划报告｜现金流与目标可达性改稿建议",
      url: "https://clairku.github.io/qieman-product-research-library/pages/financial-planning-report-review/",
      pinned: false,
      position: 3,
      createdAt: "2026-07-27T11:27:00.000Z",
      source: "近月新增",
      access: "production",
    },
    {
      id: "investment-behavior-report",
      groupId: "research",
      title: "投资行为画像｜行为金融洞察报告（脱敏版）",
      url: "https://clairku.github.io/my-investment-behavior-report/",
      pinned: false,
      position: 4,
      createdAt: "2026-07-16T14:56:00.000Z",
      source: "近月新增",
      access: "production",
    },
    {
      id: "product-review-workbench",
      groupId: "product-planning",
      title: "产品需求评审工作台",
      url: "https://clairku.github.io/product-review-workbench/",
      pinned: true,
      position: 8,
      createdAt: "2026-07-08T06:43:00.000Z",
      source: "近月新增",
      access: "production",
    },
    {
      id: "community-ai-review",
      groupId: "product-planning",
      title: "社区 AI 运营方案｜需求评审报告",
      url: "https://clairku.github.io/product-review-workbench/reviews/community-ai-operations-2026-07-28/",
      pinned: false,
      position: 9,
      createdAt: "2026-07-28T08:20:00.000Z",
      source: "近月新增",
      access: "production",
    },
    {
      id: "jinzhenzi-review",
      groupId: "reporting",
      title: "金榛子奖申报材料审查报告",
      url: "https://clairku.github.io/jinzhenzi-submission-review/",
      pinned: false,
      position: 0,
      createdAt: "2026-07-28T11:01:00.000Z",
      source: "近月新增",
      access: "production",
    },
    {
      id: "jinzhenzi-history",
      groupId: "reporting",
      title: "金榛子奖历届获奖项目档案",
      url: "https://clairku.github.io/jinzhenzi-submission-review/history.html",
      pinned: false,
      position: 1,
      createdAt: "2026-07-28T11:20:00.000Z",
      source: "近月新增",
      access: "production",
    },
    {
      id: "xiaogu-user-needs",
      groupId: "xiaogu",
      title: "小顾用户需求分析与关键钩子工具方案",
      url: "https://clairku.github.io/xiaogu-user-needs-report/",
      pinned: false,
      position: 8,
      createdAt: "2026-07-16T09:58:00.000Z",
      source: "近月新增",
      access: "production",
    },
    {
      id: "oap-h2-plan",
      groupId: "reporting",
      title: "2026 下半年 AI 开放平台目标计划与里程碑",
      url: "https://yingmi.feishu.cn/docx/QCTAd6QDTo6iKVxdA3LceZ4rnrf",
      pinned: false,
      position: 2,
      createdAt: "2026-07-26T09:00:00.000Z",
      source: "研究库",
      access: "org",
    },
    {
      id: "ai-productization-roadshow-2026-07-30",
      groupId: "reporting",
      title: "AI 产品化实践路演｜CEO / CTO",
      url: "https://clairku.github.io/clair-ai-studio/reports/ai-productization-roadshow-2026-07-30/",
      pinned: true,
      position: 0,
      createdAt: "2026-07-30T00:00:00.000Z",
      source: "CEO / CTO 路演材料",
      access: "production",
    },
    {
      id: "advisor-report-skill-ai-practice",
      groupId: "reporting",
      title: "AI 工具实践案例｜顾问报告 Skill",
      url: "https://clairku.github.io/clair-ai-studio/reports/advisor-report-skill-ai-practice-2026-07-29/",
      pinned: true,
      position: 0,
      createdAt: "2026-07-29T15:30:00.000Z",
      source: "顾问报告 Skill 材料",
      access: "production",
    },
    {
      id: "ai-weekly-2026-07-13",
      groupId: "reporting",
      title: "AI 项目周报｜2026-07-13",
      url: "https://clairku.github.io/clair-ai-studio/reports/ai-weekly-2026-07-13/",
      pinned: false,
      position: 3,
      createdAt: "2026-07-13T02:20:23.000Z",
      source: "近月补录",
      access: "production",
    },
    {
      id: "pension-business-analysis",
      groupId: "reporting",
      title: "盈米及且慢养老金业务分析",
      url: "https://clairku.github.io/clair-ai-studio/reports/pension-business-analysis-2026-07/",
      pinned: false,
      position: 4,
      createdAt: "2026-07-13T08:47:33.000Z",
      source: "近月补录",
      access: "production",
    },
    {
      id: "advisor-2-business-onboarding",
      groupId: "reporting",
      title: "盈米投顾 2.0｜新负责人业务入职报告",
      url: "https://clairku.github.io/clair-ai-studio/reports/advisor-2-business-onboarding-2026-07/",
      pinned: false,
      position: 5,
      createdAt: "2026-07-13T09:12:10.000Z",
      source: "近月补录",
      access: "production",
    },
    {
      id: "schwab-ria-benchmark",
      groupId: "reporting",
      title: "嘉信 2026 RIA 基准调研｜对盈米与且慢的启示",
      url: "https://clairku.github.io/clair-ai-studio/reports/schwab-ria-benchmark-2026/",
      pinned: false,
      position: 6,
      createdAt: "2026-07-22T02:40:53.000Z",
      source: "近月补录",
      access: "production",
    },
    {
      id: "skill-audit-2026-07-16",
      groupId: "ai-workbench",
      title: "25 项 Skills 可用性与一致性审查",
      url: "https://clairku.github.io/clair-ai-studio/reports/skill-audit-2026-07-16/",
      pinned: false,
      position: 0,
      createdAt: "2026-07-16T03:30:04.000Z",
      source: "近月补录",
      access: "production",
    },
    {
      id: "html-editor-guide",
      groupId: "ai-workbench",
      title: "Clair's Studio｜HTML 编辑器使用与安全说明",
      url: "https://clairku.github.io/clair-ai-studio/reports/html-editor-guide-2026-07-29/",
      pinned: true,
      position: 1,
      createdAt: "2026-07-29T16:00:00.000Z",
      source: "产品能力",
      access: "production",
    },
    {
      id: "yingmi-ai-capability-system",
      groupId: "ai-platform",
      title: "盈米 AI 能力体系专业报告｜2026.07",
      url: "https://clairku.github.io/clair-ai-studio/reports/yingmi-ai-capability-system-2026-07/",
      pinned: false,
      position: 8,
      createdAt: "2026-07-13T09:43:42.000Z",
      source: "近月补录",
      access: "production",
    },
  ],
};

const WORK_TYPE_BY_REPORT = {
  "life-okr-20270102": "reporting",
  "xiaogu-usage-20261223": "data-analysis",
  "institution-dialogues-2026": "reporting",
  "markdown-jsx-javascript-mdx": "competitive-research",
  "intelligent-ui-a2ui": "competitive-research",
  "yingwork-vs-workbuddy-vpc": "competitive-research",
  "product-team-annual-review-2026": "reporting",
  "global-ai-product-design-atlas": "competitive-research",
  "yingmi-ai-website-upgrade": "product-planning",
  "advisory-exit-review": "requirement-review",
  "product-hiring-market-2026": "data-analysis",
  "qieman-account-advisory-2": "product-planning",
  "yingmi-mcp-nav-fields": "requirement-review",
  "yingmi-mcp-skills-integration": "reporting",
  "yingmi-ai-lab-2027-plan": "product-planning",
  "qieman-2027-product-team-okr": "product-planning",
  "yingmi-2027-three-lines-plan": "product-planning",
  "a2ui-field-guide": "product-planning",
  "yingmi-institutional-ai-pricing": "reporting",
  "yingmi-ai-lab": "product-demo",
  "lodestar-launch-keynote-2026-12-01": "reporting",
  "yingmi-ai-product-evolution-2026-11-30": "product-demo",
  "yingmi-qieman-2027-ai-plan": "product-planning",
  "qieman-customer-360-service-plan": "product-planning",
  "qieman-lodestar-service-story": "reporting",
  "qieman-lodestar-advisor-workbench": "reporting",
  "mcp-strategy-detail-review": "product-demo",
  "qieman-advisor-workbench-roadmap-2026-11-27": "product-planning",
  "qieman-2027-ten-figures-2026-11-27": "product-planning",
  "qieman-advisory-service-framework-2026-11-26": "product-planning",
  "xiaogu-l3-service-diagrams-2026-11-26": "reporting",
  "qieman-2027-product-plan-2026-11-26": "product-planning",
  "vip-advisor-two-scenarios-2026-11-25": "product-planning",
  "global-tamp-business-model-landscape-2026-11-25": "competitive-research",
  "presentation-archive-2026-11-25": "reporting",
  "global-tamp-advisor-workspace-2026-11-25": "competitive-research",
  "investment-planning-agent-prd-2026-11-25": "requirement-review",
  "recent-reports-2026-11-24": "reporting",
  "pm-ecology-2026-11-24": "reporting",
  "qieman-2027-product-strategy-2026-11-23": "product-planning",
  "qieman-2027-advisory-ai-plan-2026-11-23": "product-planning",
  "qieman-wealth-dossier-proposal-2026-11-23": "product-planning",
  "qieman-2026-code-investment-review-2026-11-23": "data-analysis",
  "qieman-2026-product-review-2026-11-23": "reporting",
  "qieman-2026-review-2027-development-2026-11-23": "reporting",
  "qieman-2027-product-execution-plan-2026-11-23": "product-planning",
  "clair-2027-product-team-plan-2026-11-20": "product-planning",
  "qieman-team-capability-memo-2026-11-20": "reporting",
  "qieman-2027-team-work-plan-2026-11-20": "product-planning",
  "yingmi-ai-capability-standalone-2026-11-20": "product-demo",
  "dong-dezhi-investment-notes-2026-11-19": "investment-research",
  "r9aihub-product-review-2026-11-19": "competitive-research",
  "recent-task-closeout-snapshot-2026-11-19": "reporting",
  "yingmi-ai-build-report-2026-11-19": "reporting",
  "advisor-qualifications-exams-2026-11-19": "investment-research",
  "qwen-app-deep-research-2026-11-18": "competitive-research",
  "huatai-ai-research-2026-11-17": "competitive-research",
  "strategy-dossier-2026-11-24": "investment-research",
  "strategy-api-history-audit-2026-11-18": "governance-review",
  "qwen-first-investor-personas-2026-11-18": "data-analysis",
  "qieman-xiaogu-qwen-a2a-deck-2026-11-18": "reporting",
  "oap-strategy-groups-audit-2026-11-18": "governance-review",
  "qwen-cooperation-six-questions-2026-11-18": "data-analysis",
  "private-fund-single-page-series-2026-11-17": "product-demo",
  "private-fund-product-pages-2026-11-17": "product-demo",
  "pm-ai-transformation-2026-11-24": "reporting",
  "private-wealth-memory-2026-11-24": "product-planning",
  "qieman-companionship-wealth-memory-2026-11-23": "product-planning",
  "r9-site-study-2026-11-19": "competitive-research",
  "r9-full-results-2026-11-19": "product-demo",
  "product-team-progress": "reporting",
  "product-team-pulse-2026-11-19": "product-demo",
  "yingmi-token-usage-2026-11-19": "data-analysis",
  "qieman-money-planner-2026-11-19": "product-demo",
  "yingmi-qieman-casebook-2026-11-19": "product-planning",
  "qieman-strategy-catalog-2026-11-19": "investment-research",
  "qieman-strategy-risk-2026-11-19": "investment-research",
  "qieman-strategy-conformance-2026-11-19": "governance-review",
  "holdings-report-advisor-training-2026-11-12": "reporting",
  "pension-y-a-fund-comparison-2026-11-12": "investment-research",
  "yingmi-108-tool-prompts-2026-11-11": "product-demo",
  "financial-advisor-100-questions-2026-11-11": "product-demo",
  "finance-101-20261109": "investment-research",
  "yingmi-doubao-six-scenarios-2026-11-05": "product-demo",
  "doubao-yingmi-holdings-communication-2026-11-05": "product-planning",
  "yingmi-mcp-usage-evidence-2026-11-04": "data-analysis",
  "yingmi-ontology-model-audit-2026-11-04": "governance-review",
  "ai-commercialization-candidate-review-2026-11-04": "reporting",
  "oap-key-oauth-summary-2026-11-02": "data-analysis",
  "private-fund-mcp-guide-2026-10-30": "governance-review",
  "stargate-operations-dashboard-2026-10-30": "data-analysis",
  "kimi-yingmi-financial-research-2026-10-30": "reporting",
  "yingmi-tamp-content-study-2026-10-30": "investment-research",
  "yingmi-ccs-capability-audit-2026-10-28": "governance-review",
  "yingmi-ai-capabilities-two-templates-2026-10-28": "reporting",
  "hiring-review-2026-10-27": "reporting",
  "ai-strategy-cockpit-2026-10-27": "product-planning",
  "oap-oauth-dashboard-2026-10-26": "data-analysis",
  "qieman-retirement-recommendation-audit-2026-10-23": "data-analysis",
  "yingmi-ai-open-platform-feishu-2026-10-22": "reporting",
  "yingmi-ai-open-platform-intro-2026-10-22": "product-planning",
  "vip-advisor-report-project-audit-2026-10-22": "reporting",
  "aiwatch-l3-application-2026-10-21": "reporting",
  "uiheal-l3-application-2026-10-21": "reporting",
  "advisorflow-l3-application-2026-10-21": "reporting",
  "qieman-wechat-business-ai-trading-2026-10-21": "data-analysis",
  "qieman-feedback-resolution-l3-2026-10-20": "data-analysis",
  "e-da-longwin-follow-analysis-2026-10-16": "data-analysis",
  "yingmi-baixiaosheng-product-panorama-2026-10-16": "product-planning",
  "gpt-finance-capability-landscape-2026-10-10": "reporting",
  "knowledge-report-hub": "product-demo",
  "personal-agent-yingmi-executive-strategy-2026-10-10": "reporting",
  "personal-agent-market-atlas-2026-10-10": "competitive-research",
  "personal-agent-landscape-2026-10-10": "competitive-research",
  "saep-critical-analysis-2026-10-10": "governance-review",
  "personal-agent-strategy-2026-10-10": "reporting",
  "qieman-traffic-conversion-marketing-plan-2026": "product-planning",
  "oap-success-retrospective-2026-10-09": "data-analysis",
  "qieman-insurance-zone-compliance-brief-2026-10-09": "governance-review",
  "ifast-corporation-deep-dive-2026-09-28": "competitive-research",
  "peng-signals-learning-station-2026-09-28": "competitive-research",
  "altruist-hazel-agent-case-study-2026-09-28": "competitive-research",
  "investor-behavior-correction-system-2026-09-28": "data-analysis",
  "qieman-four-money-redesign-2026-09-24": "product-demo",
  "all-ai-output-publication-audit-2026-09-24": "reporting",
  "qieman-cashflow-product-holding-redesign-2026-09-22": "product-planning",
  "qieman-pension-product-analysis-2026-09-21": "data-analysis",
  "qieman-pension-unification-2026-09-22": "product-planning",
  "weekly-ai-output-audit-2026-09-22": "reporting",
  "ycc-oap-upgrade-package-2026-09-22": "product-planning",
  "qieman-dividend-holding-plan-2026-09-22": "product-planning",
  "dividend-income-product-competitive-research-2026-09-22": "competitive-research",
  "tmeet-cli-user-guide-2026-09-21": "product-demo",
  "xingyao-etf-skills-research-2026-09-11": "competitive-research",
  "wb-customer-360": "product-demo",
  "wb-customer-360-cockpit": "product-demo",
  "wb-qieman-market-signal": "product-demo",
  "wb-qieman-pension-planner": "product-demo",
  "wb-qieman-pension-dashboard": "product-demo",
  "wb-qieman-pension-strategy-brief": "product-demo",
  "wb-vesta-pension-engine-analysis": "product-demo",
  "wb-wechat-ai-dashboard": "product-demo",
  "wb-ontology-explorer": "product-demo",
  "wb-index-dark": "product-demo",
  "doubao-user-conversion-cases-2026-09-20": "analysis",
  "qianwen-first-investor-cases-2026-09-17": "analysis",
  "qianwen-user-question-detail-2026-09-05": "analysis",
  "qieman-ai-practice-sharing-blue-2026-08-13": "analysis",
  "yingmi-oap-project-report-2026-08-03": "analysis",
  "qieman-mcp-account-lite-2026-09-21": "product-demo",
  "qieman-mcp-account-redesign-2026-09-21": "product-demo",
  "qieman-pension-planner-2026-09-21": "product-planning",
  "qieman-ai-user-attribution-2026-09-07": "data-analysis",
  "oap-command-deck-2026-09-05": "data-analysis",
  "doubao-mcp-user-panorama-2026-09-05": "data-analysis",
  "qianwen-user-question-analysis-2026-09-05": "data-analysis",
  "baidu-dumate-review-2026-09-01": "competitive-research",
  "qieman-cashflow-strategies-audit-2026-08-28": "investment-research",
  "yingmiwork-product-brief-2026-08-20": "reporting",
  "qieman-selfservice-vs-advisory-cohorts-2026-08-19": "data-analysis",
  "qieman-goal-account-longterm-value-2026-08-19": "data-analysis",
  "qieman-advisor-value-ca-compare-2026-08-19": "data-analysis",
  "qieman-dual-account-cohort-comparison-2026-08-19": "data-analysis",
  "qieman-risk-comfort-match-2026-08-19": "data-analysis",
  "qieman-advisory-value-key-charts-2026-08-19": "data-analysis",
  "qieman-business-trends-2026-08-19": "data-analysis",
  "qieman-multi-account-performance-2026-08-19": "data-analysis",
  "qieman-selffund-vs-advisor-ca-2026-08-19": "data-analysis",
  "qieman-vip-fee-service-results-2026-08-19": "data-analysis",
  "qieman-goal-account-value-chart-2026-08-19": "data-analysis",
  "qieman-goal-account-user-value-2026-08-18": "data-analysis",
  "auto-follow-requirement-review-2026-08-10": "requirement-review",
  "clair-product-design-reviewer-2026-08-06": "requirement-review",
  "ai-xiaogu-product-experience-2026-07-30": "product-planning",
  "workbench-quality-audit-2026-07-30": "governance-review",
  "yingmi-ai-materials-compendium-2026-07-30": "reporting",
  "qieman-ai-product-practice-2026-07-30": "product-planning",
  "seed-mcp-benchmark": "competitive-research",
  "seed-fund-report": "investment-research",
  "storage-big-three-fund-screening": "investment-research",
  "seed-agreement": "governance-review",
  "seed-xiaogu": "product-planning",
  "seed-strategy": "investment-research",
  "seed-ecosystem": "product-demo",
  "qieman-library-index": "governance-review",
  "qieman-advisor-inventory": "product-planning",
  "qieman-advisor-direction-research": "product-planning",
  "qieman-advisor-v09": "product-planning",
  "qieman-network-research": "competitive-research",
  "qieman-advisor-final": "product-planning",
  "qieman-advisor-demo": "product-demo",
  "qieman-advisor-plan": "product-planning",
  "qieman-home-entry-analysis": "data-analysis",
  "qieman-advisor-click-analysis": "data-analysis",
  "qieman-app-map": "product-planning",
  "qieman-app-deep-analysis": "data-analysis",
  "qieman-app-usage": "data-analysis",
  "qieman-app-roadmap": "product-planning",
  "qieman-ai-native": "product-planning",
  "oap-progress-roadmap": "reporting",
  "oap-metrics-trend": "data-analysis",
  "oap-reporting-framework": "reporting",
  "oap-h2-okr-iteration-review": "reporting",
  "oap-traffic-analysis": "data-analysis",
  "eastmoney-platform": "competitive-research",
  "qieman-strategy-explorer": "investment-research",
  "financial-planning-review": "requirement-review",
  "investment-behavior-report": "data-analysis",
  "product-review-workbench": "product-demo",
  "community-ai-review": "requirement-review",
  "jinzhenzi-review": "governance-review",
  "jinzhenzi-history": "competitive-research",
  "xiaogu-user-needs": "product-planning",
  "oap-h2-plan": "reporting",
  "ai-productization-roadshow-2026-07-30": "reporting",
  "advisor-report-skill-ai-practice": "reporting",
  "ai-weekly-2026-07-13": "reporting",
  "pension-business-analysis": "reporting",
  "advisor-2-business-onboarding": "reporting",
  "schwab-ria-benchmark": "competitive-research",
  "skill-audit-2026-07-16": "governance-review",
  "html-editor-guide": "product-demo",
  "yingmi-ai-capability-system": "reporting",
};

const TOPIC_BY_REPORT = {
  "life-okr-20270102": "ai-workbench",
  "xiaogu-usage-20261223": "xiaogu",
  "institution-dialogues-2026": "ai-platform",
  "markdown-jsx-javascript-mdx": "ai-platform",
  "intelligent-ui-a2ui": "ai-platform",
  "yingwork-vs-workbuddy-vpc": "ai-platform",
  "product-team-annual-review-2026": "product-planning",
  "global-ai-product-design-atlas": "ai-platform",
  "yingmi-ai-website-upgrade": "ai-platform",
  "advisory-exit-review": "product-planning",
  "product-hiring-market-2026": "knowledge",
  "qieman-account-advisory-2": "product-planning",
  "yingmi-mcp-nav-fields": "ai-platform",
  "yingmi-mcp-skills-integration": "ai-platform",
  "yingmi-ai-lab-2027-plan": "product-planning",
  "qieman-2027-product-team-okr": "product-planning",
  "yingmi-2027-three-lines-plan": "product-planning",
  "a2ui-field-guide": "ai-platform",
  "yingmi-institutional-ai-pricing": "ai-platform",
  "yingmi-ai-lab": "ai-platform",
  "lodestar-launch-keynote-2026-12-01": "advisor-workbench",
  "yingmi-ai-product-evolution-2026-11-30": "ai-platform",
  "qieman-2027-product-plan": "product-planning",
  "yingmi-qieman-2027-ai-plan": "ai-platform",
  "qieman-customer-360-service-plan": "product-planning",
  "qieman-lodestar-service-story": "advisor-workbench",
  "qieman-lodestar-advisor-workbench": "advisor-workbench",
  "mcp-strategy-detail-review": "ai-platform",
  "qieman-advisor-workbench-roadmap-2026-11-27": "advisor-workbench",
  "qieman-2027-ten-figures-2026-11-27": "product-planning",
  "qieman-advisory-service-framework-2026-11-26": "product-planning",
  "xiaogu-l3-service-diagrams-2026-11-26": "xiaogu",
  "qieman-2027-product-plan-2026-11-26": "product-planning",
  "qas-advisor-workbench-90s-film-script-2026-11-25": "advisor-workbench",
  "vip-advisor-two-scenarios-2026-11-25": "advisor-workbench",
  "global-tamp-business-model-landscape-2026-11-25": "advisor-workbench",
  "presentation-archive-2026-11-25": "reporting",
  "global-tamp-advisor-workspace-2026-11-25": "advisor-workbench",
  "investment-planning-agent-prd-2026-11-25": "advisor-workbench",
  "recent-reports-2026-11-24": "reporting",
  "pm-ecology-2026-11-24": "product-planning",
  "qieman-2027-product-strategy-2026-11-23": "product-planning",
  "qieman-2027-advisory-ai-plan-2026-11-23": "product-planning",
  "qieman-wealth-dossier-proposal-2026-11-23": "product-planning",
  "qieman-2026-code-investment-review-2026-11-23": "reporting",
  "qieman-2026-product-review-2026-11-23": "reporting",
  "qieman-2026-review-2027-development-2026-11-23": "reporting",
  "qieman-2027-product-execution-plan-2026-11-23": "product-planning",
  "clair-2027-product-team-plan-2026-11-20": "reporting",
  "qieman-team-capability-memo-2026-11-20": "knowledge",
  "qieman-2027-team-work-plan-2026-11-20": "product-planning",
  "yingmi-ai-capability-standalone-2026-11-20": "ai-platform",
  "dong-dezhi-investment-notes-2026-11-19": "research",
  "r9aihub-product-review-2026-11-19": "ai-workbench",
  "recent-task-closeout-snapshot-2026-11-19": "reporting",
  "yingmi-ai-build-report-2026-11-19": "ai-platform",
  "advisor-qualifications-exams-2026-11-19": "advisor-workbench",
  "qwen-app-deep-research-2026-11-18": "ai-platform",
  "huatai-ai-research-2026-11-17": "ai-platform",
  "strategy-dossier-2026-11-24": "research",
  "strategy-api-history-audit-2026-11-18": "ai-platform",
  "qwen-first-investor-personas-2026-11-18": "growth-insights",
  "qieman-xiaogu-qwen-a2a-deck-2026-11-18": "xiaogu",
  "oap-strategy-groups-audit-2026-11-18": "ai-platform",
  "qwen-cooperation-six-questions-2026-11-18": "growth-insights",
  "private-fund-single-page-series-2026-11-17": "advisor-workbench",
  "private-fund-product-pages-2026-11-17": "advisor-workbench",
  "pm-ai-transformation-2026-11-24": "product-planning",
  "private-wealth-memory-2026-11-24": "product-planning",
  "qieman-companionship-wealth-memory-2026-11-23": "product-planning",
  "r9-site-study-2026-11-19": "ai-workbench",
  "r9-full-results-2026-11-19": "advisor-workbench",
  "product-team-progress": "ai-workbench",
  "product-team-pulse-2026-11-19": "ai-workbench",
  "yingmi-token-usage-2026-11-19": "ai-platform",
  "qieman-money-planner-2026-11-19": "advisor-workbench",
  "yingmi-qieman-casebook-2026-11-19": "advisor-workbench",
  "qieman-strategy-catalog-2026-11-19": "research",
  "qieman-strategy-risk-2026-11-19": "research",
  "qieman-strategy-conformance-2026-11-19": "research",
  "holdings-report-advisor-training-2026-11-12": "advisor-workbench",
  "pension-y-a-fund-comparison-2026-11-12": "pension-planning",
  "yingmi-108-tool-prompts-2026-11-11": "ai-platform",
  "financial-advisor-100-questions-2026-11-11": "ai-platform",
  "advisor-console-demo-2026-11-11": "advisor-workbench",
  "rebalance-threshold-replay-2026-11-11": "product-planning",
  "rebalance-threshold-decision-2026-11-11": "product-planning",
  "pension-fixed-income-plus-copy-classification-2026-11-10": "pension-planning",
  "pension-y-catalog-qieman-2026-11-10": "pension-planning",
  "yingmi-ai-capability-catalog-2026-11-10": "ai-platform",
  "qiming-h2-product-review-2026-11-09": "reporting",
  "finance-101-20261109": "research",
  "yingmi-ai-partner-kit-2026-11-09": "ai-platform",
  "qiqi-wechat-stickers-2026-11-08": "ai-workbench",
  "qieman-advisor-studio-2026-11-08": "advisor-workbench",
  "yingmi-platform-content-analysis-2026-11-06": "knowledge",
  "mcp-market-pricing-materials-2026-11-05": "ai-platform",
  "qieman-pension-111-guide-2026-11-05": "pension-planning",
  "qieman-pension-ai-materials-2026-11-05": "pension-planning",
  "yingmi-doubao-advisor-cases-2026-11-05": "ai-platform",
  "yingmi-doubao-six-scenarios-2026-11-05": "ai-platform",
  "doubao-yingmi-holdings-communication-2026-11-05": "ai-platform",
  "yingmi-mcp-usage-evidence-2026-11-04": "growth-insights",
  "qieman-independent-blueprint-designs-2026-11-04": "advisor-workbench",
  "qieman-product-master-blueprint-2026-11-04": "advisor-workbench",
  "qieman-product-blueprint-industry-2026-11-04": "advisor-workbench",
  "yingmi-ontology-model-audit-2026-11-04": "knowledge",
  "ai-commercialization-candidate-review-2026-11-04": "knowledge",
  "qieman-product-relationship-map-2026-11-04": "advisor-workbench",
  "qieman-business-product-blueprint-2026-11-03": "advisor-workbench",
  "oap-key-oauth-summary-2026-11-02": "growth-insights",
  "private-fund-mcp-guide-2026-10-30": "ai-platform",
  "stargate-operations-dashboard-2026-10-30": "growth-insights",
  "kimi-yingmi-financial-research-2026-10-30": "ai-platform",
  "qieman-ai-xiaogu-intro-2026-10-30": "xiaogu",
  "yingmi-tamp-content-study-2026-10-30": "research",
  "sidi-yingmi-deep-research-2026-10-29": "ai-platform",
  "candidate-evaluator-2026-10-29": "ai-workbench",
  "ai-tools-yingmi-links-2026-10-28": "ai-workbench",
  "fund-risk-score-rules-2026-10-30": "ai-platform",
  "ai-wealth-interaction-deep-dive-2026-10-22": "xiaogu",
  "feidi-yingmi-cooperation-value-2026-10-28": "ai-platform",
  "composer-predictions-deep-dive-2026-10-28": "ai-workbench",
  "yingmi-ai-asset-atlas-2026-10-28": "ai-platform",
  "yingmi-ccs-capability-audit-2026-10-28": "knowledge",
  "yingmi-ai-capabilities-two-templates-2026-10-28": "ai-platform",
  "wecom-ai-research-2026-10-28": "ai-workbench",
  "yingmi-ai-capabilities-2026-10-27": "ai-platform",
  "hiring-review-2026-10-27": "knowledge",
  "ai-strategy-cockpit-2026-10-27": "ai-platform",
  "oap-oauth-dashboard-2026-10-26": "growth-insights",
  "xiaogu-personal-agent-framework-2026-10-23": "xiaogu",
  "qieman-retirement-recommendation-audit-2026-10-23": "pension-planning",
  "yingmi-ai-open-platform-feishu-2026-10-22": "ai-platform",
  "yingmi-ai-open-platform-intro-2026-10-22": "ai-platform",
  "vip-advisor-report-project-audit-2026-10-22": "advisor-workbench",
  "ai-wealth-products-2026-10-22": "xiaogu",
  "fund-execution-revenue-sharing-2026-10-22": "reporting",
  "yingmi-oap-customer-strategy-2026-10-22": "ai-platform",
  "financial-internet-marketing-disclosures-2026-10-22": "growth-insights",
  "yingmi-internet-ai-business-panorama-2026-10-22": "ai-platform",
  "aiwatch-l3-application-2026-10-21": "ai-workbench",
  "uiheal-l3-application-2026-10-21": "ai-workbench",
  "advisorflow-l3-application-2026-10-21": "advisor-workbench",
  "qieman-wechat-business-ai-trading-2026-10-21": "growth-insights",
  "qiming-results-audit-2026-10-21": "research",
  "product-design-ai-workflow-maturity-2026-10-21": "product-planning",
  "qieman-feedback-resolution-l3-2026-10-20": "product-planning",
  "product-design-l3-eight-proposals-2026-10-20": "product-planning",
  "l3-application-portfolio-2026-10-20": "advisor-workbench",
  "qieman-advisor-l3-project-proposals-2026-10-20": "advisor-workbench",
  "qianwen-xiaogu-l3-l4-conversion-2026-10-20": "xiaogu",
  "qieman-private-client-services-2026-10-20": "product-planning",
  "yingmi-oap-dashboard-templates-2026-10-18": "ai-platform",
  "workbuddy-capability-inventory-2026-10-16": "ai-platform",
  "e-da-longwin-follow-analysis-2026-10-16": "growth-insights",
  "yingmi-baixiaosheng-product-panorama-2026-10-16": "xiaogu",
  "baixiaosheng-demo-2026-08-20": "ai-platform",
  "bytedance-group-map-2026-10-16": "ai-platform",
  "ai-office-platform-financial-ecosystem-2026-10-14": "ai-platform",
  "nasdaq-butler-version-growth-audit-2026-10-14": "growth-insights",
  "baidu-xiaogu-fund-operations-2026-10-13": "growth-insights",
  "ai-xiaogu-product-handbook-2026-10-13": "xiaogu",
  "xiaogu-dialogue-four-dimensions-since-launch-2026-10-13": "xiaogu",
  "gpt-finance-capability-landscape-2026-10-10": "ai-platform",
  "personal-agent-yingmi-executive-strategy-2026-10-10": "reporting",
  "san-junipero-creator-footprint-2026-10-10": "knowledge",
  "knowledge-report-hub": "ai-platform",
  "personal-agent-market-atlas-2026-10-10": "ai-platform",
  "personal-agent-landscape-2026-10-10": "ai-platform",
  "saep-critical-analysis-2026-10-10": "ai-platform",
  "personal-agent-strategy-2026-10-10": "reporting",
  "qieman-ceo-battle-map-2026-10-09": "reporting",
  "qieman-platform-organization-diagnosis-2026-10-09": "growth-insights",
  "qieman-traffic-conversion-marketing-plan-2026": "growth-insights",
  "qieman-insurance-zone-compliance-brief-2026-10-09": "knowledge",
  "l3-product-operating-plan-2026-10-09": "product-planning",
  "ai-service-website-design-benchmark-2026-10-08": "ai-platform",
  "ifast-corporation-deep-dive-2026-09-28": "reporting",
  "peng-signals-learning-station-2026-09-28": "knowledge",
  "altruist-hazel-agent-case-study-2026-09-28": "product-planning",
  "investor-behavior-correction-system-2026-09-28": "growth-insights",
  "qieman-four-money-redesign-2026-09-24": "product-planning",
  "all-ai-output-publication-audit-2026-09-24": "reporting",
  "qieman-cashflow-product-holding-redesign-2026-09-22": "product-planning",
  "qieman-pension-product-analysis-2026-09-21": "growth-insights",
  "qieman-pension-unification-2026-09-22": "pension-planning",
  "weekly-ai-output-audit-2026-09-22": "reporting",
  "ycc-oap-upgrade-package-2026-09-22": "ai-platform",
  "qieman-dividend-holding-plan-2026-09-22": "product-planning",
  "dividend-income-product-competitive-research-2026-09-22": "product-planning",
  "tmeet-cli-user-guide-2026-09-21": "ai-workbench",
  "xingyao-etf-skills-research-2026-09-11": "research",
  "wb-customer-360": "advisor-workbench",
  "wb-customer-360-cockpit": "advisor-workbench",
  "wb-qieman-market-signal": "market-signals",
  "wb-qieman-pension-planner": "pension-planning",
  "wb-qieman-pension-dashboard": "pension-planning",
  "wb-qieman-pension-strategy-brief": "pension-planning",
  "wb-vesta-pension-engine-analysis": "pension-planning",
  "wb-wechat-ai-dashboard": "advisor-workbench",
  "wb-ontology-explorer": "advisor-workbench",
  "wb-index-dark": "advisor-workbench",
  "doubao-user-conversion-cases-2026-09-20": "growth-insights",
  "qianwen-first-investor-cases-2026-09-17": "growth-insights",
  "qianwen-user-question-detail-2026-09-05": "growth-insights",
  "qieman-ai-practice-sharing-blue-2026-08-13": "xiaogu",
  "yingmi-oap-project-report-2026-08-03": "ai-platform",
  "qieman-mcp-account-lite-2026-09-21": "ai-platform",
  "qieman-mcp-account-redesign-2026-09-21": "ai-platform",
  "qieman-pension-planner-2026-09-21": "pension-planning",
  "ai-native-advisor-workbench-v1-2-review-2026-09-17": "advisor-workbench",
  "pms-system-deep-dive-2026-09-16": "research",
  "global-ai-advice-advisor-copilot-cases-2026-09-16": "research",
  "vesta-system-deep-dive-2026-09-16": "research",
  "coral-investment-research-system-deep-dive-2026-09-16": "research",
  "tws-advisor-workbench-deep-dive-2026-09-16": "advisor-workbench",
  "qieman-llm-trading-path-2026-09-15": "xiaogu",
  // 战略经营与项目复盘
  "yuyue-internship-portfolio-2026-09-03": "reporting",
  "yingmi-ai-financial-innovation-public-overview-2026-08-17": "reporting",
  "qieman-ai-growth-oap-integrated-2026-08-14": "reporting",
  "qieman-ai-practice-sharing-visual-2026-08-14": "reporting",
  "yingmi-ai-oap-growth-showcase-2026-08-14": "reporting",
  "qieman-ai-growth-practice-2026-08-14": "reporting",
  "yingmi-oap-report-2026-08-03": "reporting",
  "oap-executive-report-2026-08-03": "reporting",
  "oap-project-report-feishu-framework-2026-08-03": "reporting",
  "yingmi-ai-oap-h2-2026-08-03": "reporting",
  "yingmi-ai-open-platform-progress-2026-08-03": "reporting",
  "oap-project-review-2026-08-03": "reporting",
  "yingmi-oap-project-briefing-2026-08-03": "reporting",
  "oap-report-collaboration-retrospective-2026-08-04": "reporting",
  "qieman-ai-practice-sharing-2026-08-13": "reporting",
  "xiaogu-oap-practice-results-2026-08-10": "reporting",
  "qieman-ai-product-practice-oap-edition-2026-08-04": "reporting",
  "yingmi-ai-oap-outline-concepts-2026-08-04": "reporting",
  "yingmi-ai-oap-framework-2026-08-03": "reporting",
  "yingmi-ai-bottom-up-architecture-2026-08-03": "reporting",
  "yingmi-ai-brand-building-effects-2026-08-03": "reporting",
  "yingmi-ai-two-modes-four-continuous-2026-08-02": "reporting",
  "yingmi-ai-communications-evidence-report-2026-07-31": "reporting",
  "oap-project-report-2026-08-03": "reporting",
  "ai-h1-review-h2-okr-2026": "reporting",
  "ai-service-blueprint-serif-2026-07-30": "reporting",
  "yingmi-ai-materials-compendium-2026-07-30": "reporting",
  "ai-three-projects-management-deck-2026-07-30": "reporting",
  "oap-progress-roadmap": "reporting",
  "oap-reporting-framework": "reporting",
  "oap-h2-okr-iteration-review": "reporting",
  "oap-h2-plan": "reporting",
  "ai-productization-roadshow-2026-07-30": "reporting",
  "advisor-report-skill-ai-practice": "reporting",
  "ai-weekly-2026-07-13": "reporting",
  "advisor-2-business-onboarding": "reporting",
  // AI 产品与顾问服务
  "tongzhou-workbench-brief-2026-09-11": "advisor-workbench",
  "tongzhou-advisor-workbench-demo-2026-09-10": "advisor-workbench",
  "tongzhou-product-blueprint-2026-09-11": "advisor-workbench",
  "yingmi-advisor-workbench-2026-09-10": "advisor-workbench",
  "yingmi-portfolio-optimizer-2026-09-10": "xiaogu",
  "longterm-account-post-investment-analysis-2026-09-10": "xiaogu",
  "next-gen-vip-advisor-workbench-demo-2026-09-09": "advisor-workbench",
  "xiaogu-usage-trends-2024": "xiaogu",
  "xiaogu-since-launch-usage-question-dashboard-2026-10-10": "xiaogu",
  "xiaogu-service-trade-conversion-2026-09-15": "xiaogu",
  "xiaogu-3-investment-review-2026-09-04": "xiaogu",
  "xiaogu-buyer-advisor-evidence-2026-09-03": "xiaogu",
  "ai-xiaogu-impact-evolution-2026-09-03": "xiaogu",
  "xiaogu-technical-evolution-2026-09-03": "xiaogu",
  "qieman-xiaogu-service-card-landscape-2026-08-13": "xiaogu",
  "ai-trading-capability-plan-2026-08-11": "xiaogu",
  "qieman-advisor-service-redesign-2026-08-07": "xiaogu",
  "ai-xiaogu-personal-service-demo-2026-07-30": "xiaogu",
  "ai-xiaogu-product-experience-2026-07-30": "xiaogu",
  "seed-xiaogu": "xiaogu",
  "qieman-ai-native": "xiaogu",
  "financial-planning-review": "xiaogu",
  "xiaogu-user-needs": "xiaogu",
  // AI 开放平台与生态
  "vesta-mcp-capability-validation-2026-09-15": "ai-platform",
  "vesta-mcp-caliber-audit-2026-09-02": "ai-platform",
  "yingmi-mcp-metrics-caliber-2026-08-31": "ai-platform",
  "doubao-oauth-mcp-radar-2026-09-02": "ai-platform",
  "agent-harness-executive-2026-09-02": "ai-platform",
  "agent-harness-architecture-2026-09-02": "ai-platform",
  "getlatestquotations-market-temperature-2026-08-30": "market-signals",
  "fund-data-mcp-capability-audit-2026-08-24": "ai-platform",
  "qianwen-qieman-task-assistant-demo-2026-08-07": "ai-platform",
  "seed-mcp-benchmark": "ai-platform",
  "eastmoney-platform": "ai-platform",
  "yingmi-ai-capability-system": "ai-platform",
  // AI 生产力与工作台
  "ai-operating-system-control-center-2026-09-11": "ai-workbench",
  "personal-ai-token-usage-audit-2026-09-10": "ai-workbench",
  "raft-human-ai-group-chat-research-2026-09-02": "ai-workbench",
  "baidu-dumate-review-2026-09-01": "ai-workbench",
  "yingmiwork-product-brief-2026-08-20": "advisor-workbench",
  "individual-finance-agent-evaluation-2026-08-10": "ai-workbench",
  "clair-product-design-reviewer-2026-08-06": "ai-workbench",
  "gpt-codex-plan-analysis-2026-08-04": "ai-workbench",
  "clair-executive-visual-report-template-2026-08-02": "ai-workbench",
  "workbench-quality-audit-2026-07-30": "ai-workbench",
  "seed-ecosystem": "ai-workbench",
  "product-review-workbench": "ai-workbench",
  "community-ai-review": "ai-workbench",
  "html-editor-guide": "ai-workbench",
  // 用户增长与数据洞察
  "oap-success-retrospective-2026-10-09": "reporting",
  "wechat-ai-agent-usage-dashboard-2026-09-10": "growth-insights",
  "wechat-agent-user-behavior-analysis-2026-09-10": "growth-insights",
  "oap-command-deck-2026-09-05": "growth-insights",
  "qieman-three-user-lifecycle-audit-2026-09-05": "growth-insights",
  "yingmi-qieman-geo-effect-audit-2026-08-26": "growth-insights",
  "qieman-selfservice-vs-advisory-cohorts-2026-08-19": "growth-insights",
  "qieman-goal-account-longterm-value-2026-08-19": "growth-insights",
  "qieman-advisor-value-ca-compare-2026-08-19": "growth-insights",
  "qieman-dual-account-cohort-comparison-2026-08-19": "growth-insights",
  "qieman-risk-comfort-match-2026-08-19": "growth-insights",
  "qieman-business-trends-2026-08-19": "growth-insights",
  "qieman-advisory-value-key-charts-2026-08-19": "growth-insights",
  "qieman-pension-user-growth-2026-08-19": "pension-planning",
  "qieman-multi-account-performance-2026-08-19": "growth-insights",
  "qieman-selffund-vs-advisor-ca-2026-08-19": "growth-insights",
  "qieman-vip-fee-service-results-2026-08-19": "growth-insights",
  "qieman-goal-account-value-chart-2026-08-19": "growth-insights",
  "qieman-goal-account-user-value-2026-08-18": "growth-insights",
  "oap-qieman-user-dashboard": "growth-insights",
  "qieman-ai-user-attribution-2026-09-07": "growth-insights",
  "oap-channel-attribution-dashboard-2026-09-04": "growth-insights",
  "qianwen-user-question-analysis-2026-09-05": "growth-insights",
  "doubao-bound-qieman-users-2026-09-05": "growth-insights",
  "doubao-seven-inflow-paths-2026-09-05": "growth-insights",
  "doubao-qieman-user-dashboard": "growth-insights",
  "doubao-mcp-user-panorama-2026-09-05": "growth-insights",
  "doubao-user-acquisition-dashboard": "growth-insights",
  "qianwen-user-acquisition-dashboard": "growth-insights",
  "qianwen-impact-showcase-2026-08-13": "growth-insights",
  "yingmi-qianwen-launch-media-monitor-2026-08-12": "growth-insights",
  "qieman-mcp-top20-2026-08-03": "growth-insights",
  "stargate-financial-institutions-2026-08-02": "growth-insights",
  "qieman-home-entry-analysis": "growth-insights",
  "qieman-advisor-click-analysis": "growth-insights",
  "qieman-app-deep-analysis": "growth-insights",
  "qieman-app-usage": "growth-insights",
  "oap-metrics-trend": "growth-insights",
  "oap-journey-metrics-2026-08-02": "growth-insights",
  "oap-traffic-analysis": "growth-insights",
  "investment-behavior-report": "growth-insights",
  // 且慢产品与客户体验
  "qieman-risk-scope-2026-08-27": "product-planning",
  "qieman-risk-lens-2026-08-27": "product-planning",
  "qieman-cap-product-paradigm-2026-08-14": "product-planning",
  "fund-benchmark-display-audit-2026-08-12": "product-planning",
  "product-demand-pulse-2026-08-11": "product-planning",
  "qieman-mcp-account-username-bug-2026-08-11": "product-planning",
  "auto-follow-requirement-review-2026-08-10": "product-planning",
  "qieman-advisor-page-redesign-2026-08-07": "product-planning",
  "qieman-return-rate-incident-review-2026-08-04": "product-planning",
  "family-asset-report-five-visual-directions-2026-07-31": "product-planning",
  "family-asset-report-visual-review-2026-07-31": "product-planning",
  "qieman-longwin-group-page-review-2026-07-30": "product-planning",
  "qieman-ai-product-practice-2026-07-30": "product-planning",
  "qieman-advisor-inventory": "product-planning",
  "qieman-advisor-direction-research": "product-planning",
  "qieman-advisor-v09": "product-planning",
  "qieman-network-research": "product-planning",
  "qieman-advisor-final": "product-planning",
  "qieman-advisor-demo": "product-planning",
  "qieman-advisor-plan": "product-planning",
  "qieman-app-map": "product-planning",
  "qieman-app-roadmap": "product-planning",
  // 投研与资产配置
  "qieman-cashflow-strategies-audit-2026-08-28": "research",
  "seed-fund-report": "research",
  "storage-big-three-fund-screening": "research",
  "seed-strategy": "research",
  "qieman-strategy-explorer": "research",
  "pension-business-analysis": "pension-planning",
  "schwab-ria-benchmark": "research",
  // 组织能力与知识治理
  "qieman-wechat-agent-demo-2026-09-13": "xiaogu",
  "clair-studio-catalog-audit-2026-09-13": "knowledge",
  "yingmi-deviation-rules-panorama-2026-09-10": "knowledge",
  "yingmi-ontology-explorer-2026-09-10": "knowledge",
  "product-ai-role-ladder-benchmark-2026-09-10": "knowledge",
  "qieman-skill-library-install-audit-2026-09-09": "knowledge",
  "advisor-operations-workbench-deep-audit-2026-09-16": "advisor-workbench",
  "designer-ontology-insurance-delivery-2026-09-07": "knowledge",
  "oap-tool-governance-audit-2026-08-11": "knowledge",
  "yingmi-skill-stability-eval-2026-08-09": "knowledge",
  "skill-governance-audit-2026-08-09": "knowledge",
  "obsidian-agent-stack-install-2026-08-09": "knowledge",
  "third-party-platform-regulatory-filing-2026-08-08": "knowledge",
  "content-classification-review-sop-2026-07-30": "knowledge",
  "seed-agreement": "knowledge",
  "qieman-library-index": "knowledge",
  "jinzhenzi-review": "knowledge",
  "jinzhenzi-history": "knowledge",
  "skill-audit-2026-07-16": "knowledge",
};

function inferWorkType(report) {
  const text = `${report.title || ""} ${report.source || ""} ${report.savedContent || ""} ${report.detectedDescription || ""}`;
  if (/需求评审|评审工作台/.test(text)) return "requirement-review";
  if (/竞品|对比|调研|研究/.test(text)) return "competitive-research";
  if (/周报|汇报|进展|规划|里程碑|业务分析/.test(text)) return "reporting";
  if (/数据|趋势|点击|转化|画像|使用/.test(text)) return "data-analysis";
  if (/基金|策略|投研|资产配置/.test(text)) return "investment-research";
  if (/审查|治理|知识/.test(text)) return "governance-review";
  if (/Demo|Studio|工作台|原型/i.test(text)) return "product-demo";
  return "product-planning";
}

function inferTags(report, workType = inferWorkType(report)) {
  const text = `${report.id || ""} ${report.groupId || ""} ${report.title || ""} ${report.url || ""} ${report.savedContent || ""} ${report.detectedDescription || ""}`;
  const tags = [];
  const add = (tag) => {
    if (!tags.includes(tag)) tags.push(tag);
  };
  if (report.isProduction) add("生产");
  if (report.isPersonal) add("个人");
  if (/ontology\.yingmi-inc\.com|本体/.test(text)) add("本体");
  if (/feishu\.cn|飞书|community-ai-review|oap-h2-plan/.test(text)) add("飞书");
  if (workType === "competitive-research" || /调研|研究|盘点/.test(text)) add("调研");
  if (workType === "product-planning") add("产品规划");
  if (report.groupId === "advisor-workbench") add("投顾工作台");
  if (report.groupId === "pension-planning") add("养老规划");
  if (report.groupId === "market-signals") add("市场信号");
  if (/xiaogu|小顾|财务规划|投资行为/.test(text) || report.groupId === "xiaogu") add("AI 小顾");
  if (/studio|workbench|工作台|skill-audit/i.test(text) || report.groupId === "ai-workbench") add("AI 工作台");
  if (/ai-platform|开放平台|OAP|MCP|Skills|能力体系/.test(text) || report.groupId === "ai-platform") add("AI 开放平台");
  if (/且慢|qieman/.test(text)) add("且慢");
  if (/投顾|advisor|财务规划/.test(text)) add("投顾服务");
  if (/OAP|oap-/.test(text)) add("OAP");
  if (/MCP|mcp-/.test(text)) add("MCP");
  if (/Skills|skill-/.test(text)) add("Skills");
  if (workType === "investment-research" || report.groupId === "research") add("投研");
  if (workType === "data-analysis") add("数据分析");
  if (workType === "requirement-review") add("需求评审");
  if (workType === "reporting") add("经营汇报");
  if (workType === "governance-review" || report.groupId === "knowledge") add("知识治理");
  return tags.slice(0, 5);
}

function inferGroupId(report) {
  const text = `${report.title || ""} ${report.url || ""} ${report.savedContent || ""} ${report.detectedDescription || ""}`;
  if (/顾问工作台|客户\s*360|Customer\s*360|TWS|同舟/.test(text)) return "advisor-workbench";
  if (/养老|颐养天年|pension|退休规划/i.test(text)) return "pension-planning";
  if (/市场信号|市场温度|宏观信号|market[- ]signal/i.test(text)) return "market-signals";
  if (/小顾|财务规划|投顾服务|客户陪伴/.test(text)) return "xiaogu";
  if (/OAP|MCP|Skills?|开放平台|API|Agent|智能体/.test(text)) return "ai-platform";
  if (/Studio|工作台|生产力|Copilot|编辑器/i.test(text)) return "ai-workbench";
  if (/基金|投研|策略|资产配置|股票|债券/.test(text)) return "research";
  if (/汇报|周报|月报|经营|进展|里程碑/.test(text)) return "reporting";
  if (/知识|SOUL|飞书|治理|本体|文档库/.test(text)) return "knowledge";
  if (/且慢|产品|需求|方案|原型|体验|PRD/i.test(text)) return "product-planning";
  return {
    "requirement-review": "product-planning",
    "competitive-research": "product-planning",
    reporting: "reporting",
    "data-analysis": "reporting",
    "investment-research": "research",
    "governance-review": "knowledge",
    "product-demo": "ai-workbench",
    "product-planning": "product-planning",
  }[report.workType] || "product-planning";
}

const FEATURED_REPORT_IDS = new Set(DEFAULT_FEATURED_REPORT_IDS);

initialState.reports = initialState.reports.map((report) => {
  const groupId = TOPIC_BY_REPORT[report.id] || report.groupId;
  const workType = WORK_TYPE_BY_REPORT[report.id] ||
    (WORK_TYPES.some((item) => item.id === report.workType) ? report.workType : inferWorkType(report));
  const next = {
    ...report,
    groupId,
    workType,
    pinned: FEATURED_REPORT_IDS.has(report.id),
  };
  return { ...next, tags: inferTags(next, workType) };
});

for (const group of initialState.groups) {
  initialState.reports
    .filter((report) => report.groupId === group.id)
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .forEach((report, index) => {
      report.position = index;
    });
}

let state = loadState();
let bucketOrder = loadBucketOrder();
let reportOrder = loadReportOrder();
let query = "";
let readerId = "";
let archiveView = false;
// Both previously published view links now land on the same workspace.
const workspaceUrl = new URL(location.href);
if (workspaceUrl.searchParams.has("view")) {
  workspaceUrl.searchParams.delete("view");
  history.replaceState(null, "", workspaceUrl);
}

let catalogView = ["topic", "type", "tag", "time"].includes(localStorage.getItem(VIEW_KEY))
  ? localStorage.getItem(VIEW_KEY)
  : "topic";
let reportTimeSort = ["created", "modified"].includes(localStorage.getItem(TIME_SORT_KEY))
  ? localStorage.getItem(TIME_SORT_KEY)
  : "created";
let draggingId = "";
let movingReportId = "";
let dragDropTarget = null;
let dragPlaceholder = null;
let modal = null;
let toastTimer = 0;
let modalFocusReturn = null;
let modalOpenScrollY = 0;
let controlledScrollFrame = 0;
let pendingScrollFrame = 0;
let viewportRestoreFrame = 0;
let suppressReportOpenId = "";
let suppressReportOpenUntil = 0;
let suppressBucketNavigationUntil = 0;
let catalogViewportSnapshot = null;
let modalViewportSnapshot = null;
let searchContentIndex = {};
let searchIndexPromise = null;
let searchDimensionFilters = new Set();
let searchInputCommitTimer = 0;
let pendingSearchViewportSnapshot = null;
let applicationUpdateCheckPromise = null;
let applicationUpdateLastCheckedAt = 0;
let applicationUpdateAvailable = false;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function searchIndexKey(report) {
  try {
    const parts = new URL(report.url).pathname.split("/").filter(Boolean);
    const reportsIndex = parts.indexOf("reports");
    return reportsIndex >= 0 ? parts[reportsIndex + 1] || report.id : report.id;
  } catch {
    return report.id;
  }
}

function indexedReport(report) {
  return {
    ...report,
    searchContent: searchContentIndex[report.id] || searchContentIndex[searchIndexKey(report)] || "",
  };
}

const SEARCH_DIMENSIONS = [
  { id: "title", label: "标题" },
  { id: "category", label: "分类" },
  { id: "tags", label: "标签" },
  { id: "content", label: "内容" },
];

function ensureSearchIndex() {
  if (searchIndexPromise) return searchIndexPromise;
  searchIndexPromise = fetch("./search-index.json", { cache: "no-store" })
    .then((response) => response.ok ? response.json() : {})
    .then((index) => {
      searchContentIndex = index && typeof index === "object" ? index : {};
      if (query && !readerId && !archiveView && !searchInputCommitTimer) {
        const selection = document.getElementById("search-input")?.selectionStart ?? query.length;
        renderSearchAtCurrentScroll();
        const input = document.getElementById("search-input");
        input?.focus({ preventScroll: true });
        input?.setSelectionRange(selection, selection);
      }
      return searchContentIndex;
    })
    .catch(() => {
      searchContentIndex = {};
      return searchContentIndex;
    });
  return searchIndexPromise;
}

function loadBucketOrder() {
  try {
    const saved = JSON.parse(localStorage.getItem(BUCKET_ORDER_KEY));
    if (saved && typeof saved === "object") {
      return Object.fromEntries(
        Object.entries(saved).map(([kind, ids]) => [
          kind,
          Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [],
        ]),
      );
    }
  } catch {
    // Fall back to the default order when saved data is invalid.
  }
  return {};
}

function loadReportOrder() {
  try {
    const saved = JSON.parse(localStorage.getItem(REPORT_ORDER_KEY));
    if (saved && typeof saved === "object") return saved;
  } catch {
    // Keep the catalog's default order when local ordering data is invalid.
  }
  return {};
}

function saveReportOrder() {
  localStorage.setItem(REPORT_ORDER_KEY, JSON.stringify(reportOrder));
}

function saveBucketOrder() {
  localStorage.setItem(BUCKET_ORDER_KEY, JSON.stringify(bucketOrder));
}

function loadState() {
  let saved = null;
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(parsed?.groups) && Array.isArray(parsed?.reports)) saved = parsed;
  } catch {
    // The independent ledger below still recovers archive/delete decisions.
  }
  const dispositionLedger = loadDispositionLedger(localStorage);
  const source = saved || clone(initialState);
  source.reportDispositions = mergeReportDispositions(
    source.reportDispositions,
    dispositionLedger,
  );
  return migrateState(source);
}

function migrateState(saved) {
  const catalog = clone(initialState);
  const featuredReportIds = new Set(loadFeaturedReportIds(localStorage, saved));
  const reportDispositions = seedLegacyArchiveDispositions(
    mergeReportDispositions(saved.reportDispositions, loadDispositionLedger(localStorage)),
    saved.reports,
  );
  const catalogGroupIds = new Set(catalog.groups.map((group) => group.id));
  const oldDefaultIds = new Set(["inbox", "today", "product", "research"]);
  const savedGroupsById = new Map(saved.groups.map((group) => [group.id, group]));
  const groups = catalog.groups.map((group) => {
    const savedGroup = savedGroupsById.get(group.id);
    if (!savedGroup || saved.version < DATA_VERSION) return group;
    return {
      ...group,
      name: savedGroup.name || group.name,
      description: savedGroup.description || group.description,
      position: Number.isFinite(savedGroup.position) ? savedGroup.position : group.position,
    };
  });
  saved.groups
    .filter((group) => !catalogGroupIds.has(group.id) && !oldDefaultIds.has(group.id))
    .forEach((group, index) => {
      groups.push({
        ...group,
        description: group.description || "自定义工作分组",
        position: Number.isFinite(group.position)
          ? group.position
          : initialState.groups.length + index,
      });
    });
  const uniqueGroups = groups.filter(
    (group, index, list) => list.findIndex((item) => item.id === group.id) === index,
  );
  uniqueGroups.sort((a, b) => (a.position || 0) - (b.position || 0));

  const knownReportGroups = {
    "seed-mcp-benchmark": "ai-platform",
    "seed-fund-report": "research",
    "seed-agreement": "ai-platform",
    "seed-xiaogu": "xiaogu",
    "seed-strategy": "research",
    "seed-ecosystem": "ai-platform",
    "storage-big-three-fund-screening": "research",
  };
  const oldGroupFallback = {
    inbox: "product-planning",
    today: "product-planning",
    product: "xiaogu",
    research: "research",
  };
  const normalizedSavedReports = saved.reports.map((report) => ({
    ...report,
    groupId:
      TOPIC_BY_REPORT[report.id] ||
      knownReportGroups[report.id] ||
      (report.groupId === "inbox" ? inferGroupId(report) : oldGroupFallback[report.groupId]) ||
      report.groupId ||
      inferGroupId(report),
    workType: report.workType || WORK_TYPE_BY_REPORT[report.id] || inferWorkType(report),
    tags: Array.isArray(report.tags) && report.tags.length
      ? report.tags
      : inferTags(report, report.workType || WORK_TYPE_BY_REPORT[report.id]),
  }));
  const savedById = new Map(normalizedSavedReports.map((report) => [report.id, report]));
  const savedByUrl = new Map(
    normalizedSavedReports.map((report) => [normalizedUrl(report.url), report]),
  );
  const catalogUrls = new Set();
  const catalogReportIds = new Set();
  const reports = catalog.reports.map((report) => {
    const reportUrl = normalizedUrl(report.url);
    const refreshCatalogMetadata = (report.id === "candidate-evaluator-2026-10-29" &&
      savedById.get(report.id)?.title === "候选人评价器与招聘复盘") ||
      report.id === "qieman-xiaogu-service-card-landscape-2026-08-13" ||
      (report.id === "yingmi-ai-capabilities-two-templates-2026-10-28" &&
        savedById.get(report.id)?.title === "盈米 AI 能力全景｜战略叙事 × 场景探索 · 双模板");
    catalogUrls.add(reportUrl);
    catalogReportIds.add(report.id);
    const disposition = reportDisposition(reportDispositions, report);
    if (disposition?.status === "deleted") return null;
    const savedReport = savedById.get(report.id) || savedByUrl.get(reportUrl);
    if (!savedReport) {
      return disposition?.status === "archived"
        ? { ...report, archived: true, archivedAt: disposition.changedAt || "" }
        : report;
    }
    return {
      ...report,
      title: refreshCatalogMetadata || (report.id === "yingmi-108-tool-prompts-2026-11-11" &&
        savedReport.title === "盈米108项能力 · 324问与演示素材库")
        ? report.title
        : saved.version >= DATA_VERSION
        ? savedReport.title || report.title
        : report.title,
      groupId: saved.version >= DATA_VERSION &&
        uniqueGroups.some((group) => group.id === savedReport.groupId)
        ? savedReport.groupId
        : report.groupId,
      workType: saved.version >= DATA_VERSION && savedReport.workType
        ? savedReport.workType
        : report.workType,
      tags: saved.version >= DATA_VERSION &&
        Array.isArray(savedReport.tags) &&
        savedReport.tags.length
        ? savedReport.tags
        : report.tags,
      pinned: featuredReportIds.has(report.id),
      modifiedAt: refreshCatalogMetadata
        ? report.modifiedAt || report.createdAt
        : savedReport.modifiedAt || report.modifiedAt || report.createdAt,
      position: saved.version >= DATA_VERSION && Number.isFinite(savedReport.position)
        ? savedReport.position
        : report.position,
      archived: disposition?.status === "archived" ||
        (!disposition && Boolean(savedReport.archived)),
      archivedAt: disposition?.status === "archived"
        ? disposition.changedAt || savedReport.archivedAt || ""
        : disposition?.status === "active"
        ? ""
        : savedReport.archivedAt || "",
    };
  }).filter(Boolean);
  normalizedSavedReports.forEach((report) => {
    const reportUrl = normalizedUrl(report.url);
    if (reportDisposition(reportDispositions, report)?.status === "deleted") return;
    if (catalogReportIds.has(report.id) || (reportUrl && catalogUrls.has(reportUrl))) {
      return;
    }
    catalogReportIds.add(report.id);
    if (reportUrl) catalogUrls.add(reportUrl);
    reports.push(...applyReportDispositions([{
      ...report,
      pinned: featuredReportIds.has(report.id),
    }], reportDispositions));
  });
  const migrated = {
    version: DATA_VERSION,
    reportDispositions,
    groups: uniqueGroups,
    reports,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
    saveFeaturedReportIds(localStorage, migrated.reports);
  } catch {
    // A catalog migration must never discard a valid in-memory state merely
    // because the legacy all-in-one localStorage record reached its quota.
  }
  return migrated;
}

function saveState() {
  state.reportDispositions = mergeReportDispositions(
    state.reportDispositions,
    loadDispositionLedger(localStorage),
  );
  state.reports = applyReportDispositionsInPlace(state.reports, state.reportDispositions);
  state.version = DATA_VERSION;
  state.groups.forEach((group, index) => {
    group.position = index;
  });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  saveFeaturedReportIds(localStorage, state.reports);
}

function commitReportDisposition(report, status, changedAt = new Date().toISOString()) {
  return commitReportDispositions([report], status, changedAt);
}

function commitReportDispositions(reports, status, changedAt = new Date().toISOString()) {
  const next = setReportsDisposition(
    mergeReportDispositions(state.reportDispositions, loadDispositionLedger(localStorage)),
    reports,
    status,
    changedAt,
  );
  try {
    state.reportDispositions = saveDispositionLedger(localStorage, next, changedAt);
  } catch {
    state.reportDispositions = next;
  }
  state.reports = applyReportDispositionsInPlace(state.reports, state.reportDispositions);
  void backupDispositionLedger(state.reportDispositions);
  void requestPersistentWorkbenchStorage();
  return state.reportDispositions;
}

function applyReportDispositionsInPlace(reports, entries) {
  return reports.filter((report) => {
    const disposition = reportDisposition(entries, report);
    if (disposition?.status === "deleted") return false;
    if (disposition?.status === "archived") {
      report.archived = true;
      report.archivedAt = disposition.changedAt || report.archivedAt || "";
    } else if (disposition?.status === "active") {
      report.archived = false;
      report.archivedAt = "";
    }
    return true;
  });
}

function reconcileDispositionLedger(entries = loadDispositionLedger(localStorage)) {
  const before = dispositionFingerprint(state.reportDispositions);
  const merged = mergeReportDispositions(state.reportDispositions, entries);
  state = migrateState({ ...clone(state), reportDispositions: merged });
  return before !== dispositionFingerprint(state.reportDispositions);
}

function loadPreviewCovers() {
  try {
    const saved = JSON.parse(localStorage.getItem(PREVIEW_COVER_KEY));
    if (saved && typeof saved === "object" && !Array.isArray(saved)) return saved;
  } catch {
    // Ignore invalid cover data and fall back to original previews.
  }
  return {};
}

const previewCovers = loadPreviewCovers();

function previewCoverVariant(reportId) {
  const variant = Number(previewCovers[reportId]);
  return Number.isInteger(variant) && variant >= 1 && variant <= COVER_VARIANT_COUNT
    ? variant
    : 0;
}

function setPreviewCoverVariant(reportId, variant) {
  if (variant) previewCovers[reportId] = variant;
  else delete previewCovers[reportId];
  localStorage.setItem(PREVIEW_COVER_KEY, JSON.stringify(previewCovers));
}

function firstHttpUrl(text = "") {
  const matches = String(text).match(/https?:\/\/[^\s<>"'）)]+/gi) || [];
  return matches.find(validUrl) || "";
}

function titleFromIntake(material, files, url) {
  const localHtml = htmlFromIntake(material, files);
  const htmlTitle = localHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]
    ?.replace(/\s+/g, " ")
    .trim();
  if (htmlTitle) return htmlTitle.slice(0, 100);
  const textTitle = String(material)
    .split(/\n/)
    .map((line) => line.trim().replace(/^#+\s*/, ""))
    .find((line) => line && !/^https?:\/\//i.test(line));
  if (textTitle) return textTitle.replace(/[。；;！!？?]+$/, "").slice(0, 100);
  if (files[0]?.name) return files[0].name.replace(/\.[^.]+$/, "").slice(0, 100);
  return url ? domainOf(url) : "未命名成果";
}

function normalizedSavedContent(value = "") {
  return String(value)
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase();
}

function savedFilesFingerprint(files = []) {
  return files
    .map((file) => `${String(file.name || "").trim().toLocaleLowerCase()}:${file.size || 0}:${file.type || ""}`)
    .sort()
    .join("|");
}

function findDuplicateReport({ material, files, url, excludeId = "" }) {
  const normalizedIntakeUrl = url ? normalizedUrl(url) : "";
  const normalizedContent = normalizedSavedContent(material);
  const filesFingerprint = savedFilesFingerprint(files);

  return state.reports.find((report) => {
    if (report.id === excludeId) return false;
    if (normalizedIntakeUrl && normalizedUrl(report.url) === normalizedIntakeUrl) {
      return true;
    }
    if (normalizedContent &&
      normalizedSavedContent(report.savedContent) === normalizedContent) {
      return true;
    }
    return !normalizedContent && Boolean(filesFingerprint) &&
      savedFilesFingerprint(report.savedFiles) === filesFingerprint;
  }) || null;
}

function personalGithubUrl(url = "") {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const firstPath = parsed.pathname.split("/").filter(Boolean)[0]?.toLowerCase();
    return host === "clairku.github.io" ||
      ((host === "github.com" || host === "raw.githubusercontent.com") &&
        firstPath === "clairku");
  } catch {
    return false;
  }
}

function htmlUrl(url = "") {
  try {
    return /\.html?$/i.test(new URL(url).pathname);
  } catch {
    return false;
  }
}

function htmlFromIntake(material = "", files = []) {
  if (/<!doctype\s+html|<html[\s>]/i.test(material)) return material.trim();
  const htmlFile = files.length === 1 && /\.html?$/i.test(files[0]?.name)
    ? files[0]
    : null;
  return htmlFile?.content || htmlFile?.excerpt || "";
}

function permissionTarget(url = "") {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (/(^|\.)feishu\.cn$|(^|\.)larksuite\.com$/.test(host)) {
      return { access: "org", provider: "飞书组织帐号" };
    }
    if (/(^|\.)docs\.qq\.com$|(^|\.)doc\.weixin\.qq\.com$/.test(host)) {
      return { access: "account", provider: "腾讯文档帐号" };
    }
    if (/(^|\.)yingmi-inc\.com$/.test(host)) {
      return { access: "org", provider: "盈米组织帐号" };
    }
    if (host === "github.com" && /^\/login(?:\/|$)/.test(new URL(url).pathname)) {
      return { access: "account", provider: "GitHub 帐号" };
    }
  } catch {
    return null;
  }
  return null;
}

async function fetchPageMetadata(url) {
  if (!validUrl(url)) {
    return { title: "", description: "", reachable: false, checked: true };
  }
  const parsed = new URL(url);
  if (parsed.origin !== window.location.origin) {
    return {
      title: "",
      description: "",
      reachable: false,
      checked: false,
    };
  }
  try {
    const response = await fetch(parsed.href, {
      headers: { Accept: "text/html" },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      return {
        title: "",
        description: "",
        reachable: false,
        checked: true,
      };
    }
    const html = await response.text();
    const document = new DOMParser().parseFromString(html, "text/html");
    return {
      title: document.title.trim().slice(0, 180),
      description: document
        .querySelector('meta[name="description"]')
        ?.getAttribute("content")
        ?.trim()
        .slice(0, 500) || "",
      reachable: true,
      checked: true,
    };
  } catch {
    return {
      title: "",
      description: "",
      reachable: false,
      checked: false,
    };
  }
}

async function inspectSaveTarget({ material = "", files = [], url = "" }, onProgress = () => {}) {
  const localHtml = htmlFromIntake(material, files);
  const hasHtmlFile = files.some((file) => /\.html?$/i.test(file.name));
  if (!url) {
    if (!localHtml && !files.length) {
      return {
        allowed: false,
        reason: hasHtmlFile
          ? "HTML 文件过大或无法读取，未保存；请上传 1MB 以内的 HTML"
          : "请上传支持的档案、粘贴内容，或输入可正常访问的网址",
      };
    }
    return {
      allowed: true,
      access: "local",
      metadata: { title: "", description: "", reachable: true, checked: true },
      isHtml: Boolean(localHtml),
      savedHtml: localHtml,
      loginProvider: "",
    };
  }

  const permission = permissionTarget(url);
  onProgress(
    permission
      ? "正在识别权限页面与登录入口…"
      : "正在检查页面是否可正常访问…",
  );
  const metadata = permission
    ? { title: "", description: "", reachable: true, checked: true }
    : await fetchPageMetadata(url);
  if (!permission && metadata.checked && !metadata.reachable) {
    return {
      allowed: false,
      reason: "页面无法正常访问，且不是可读取的 HTML，未保存",
    };
  }

  return {
    allowed: true,
    access: permission?.access || "production",
    metadata,
    isHtml: htmlUrl(url),
    savedHtml: "",
    loginProvider: permission?.provider || "",
  };
}

async function saveIntakeToLibrary({ material, files }, onProgress = () => {}) {
  const url = firstHttpUrl(material);
  onProgress("正在检查成果库是否已有相同内容…");
  const duplicate = findDuplicateReport({ material, files, url });
  if (duplicate) {
    return {
      ...duplicate,
      duplicate: true,
      groupName: state.groups.find((group) => group.id === duplicate.groupId)?.name || "未归类",
      workTypeName: workTypeName(duplicate.workType),
    };
  }

  const inspected = await inspectSaveTarget({ material, files, url }, onProgress);
  if (!inspected.allowed) {
    return {
      rejected: true,
      duplicate: false,
      reason: inspected.reason,
    };
  }

  const textTitle = titleFromIntake(material, files, url);
  const metadata = inspected.metadata;
  onProgress("正在识别标题、分组、类型与标签…");
  const now = new Date().toISOString();
  const report = {
    id: id("report"),
    groupId: "product-planning",
    title: metadata.title || textTitle,
    url,
    pinned: false,
    position: 0,
    createdAt: now,
    modifiedAt: now,
    source: url ? "快捷保存" : "本地保存",
    access: inspected.access,
    archived: false,
    archivedAt: "",
    savedContent: material,
    savedFiles: [],
    detectedDescription: metadata.description,
    manualSaved: true,
    isProduction: inspected.access === "production",
    isPersonal: personalGithubUrl(url),
    isHtml: inspected.isHtml,
    savedHtml: inspected.savedHtml,
    loginProvider: inspected.loginProvider,
  };
  try {
    report.savedFiles = await persistUploadedFiles(report.id, files);
  } catch {
    return {
      rejected: true,
      duplicate: false,
      reason: "档案无法写入浏览器文件库，请检查浏览器储存空间后重试",
    };
  }
  report.workType = inferWorkType(report);
  report.groupId = inferGroupId(report);
  report.tags = inferTags(report, report.workType);
  onProgress("正在保存到成果库…");
  report.position = state.reports.filter((item) =>
    !item.archived && item.groupId === report.groupId).length;

  const beforeDispositions = clone(state.reportDispositions || []);
  commitReportDisposition(report, "active", now);
  state.reports.push(report);
  try {
    saveState();
  } catch {
    state.reports.pop();
    state.reportDispositions = beforeDispositions;
    await deleteStoredFilesForReport(report.id);
    return {
      rejected: true,
      duplicate: false,
      reason: "成果资料超过当前浏览器可保存容量，请先精简内容后重试",
    };
  }
  archiveView = false;
  if (catalogView !== "time") catalogView = "topic";
  query = "";
  localStorage.setItem(VIEW_KEY, catalogView);
  return {
    ...report,
    duplicate: false,
    groupName: state.groups.find((group) => group.id === report.groupId)?.name || "未归类",
    workTypeName: workTypeName(report.workType),
  };
}

function orderBuckets(buckets, kind) {
  if (kind === "topic") return buckets;
  const saved = bucketOrder[kind] || [];
  if (!saved.length) return buckets;
  const rank = new Map(saved.map((id, index) => [id, index]));
  return [...buckets].sort((a, b) => {
    const aRank = rank.has(a.id) ? rank.get(a.id) : Number.MAX_SAFE_INTEGER;
    const bRank = rank.has(b.id) ? rank.get(b.id) : Number.MAX_SAFE_INTEGER;
    return aRank - bRank;
  });
}

function moveBucketByCommand(sourceId, direction, kind = catalogView) {
  if (!sourceId || !["top", "up", "down", "bottom"].includes(direction)) return false;
  if (kind === "time" || kind === "featured") return false;
  const ids = kind === "topic"
    ? state.groups.map((group) => group.id)
    : classificationBuckets(state.reports.filter((report) => !report.archived))
      .filter((bucket) => bucket.kind === kind)
      .map((bucket) => bucket.id);
  const fromIndex = ids.indexOf(sourceId);
  if (fromIndex < 0) return false;
  const toIndex = direction === "top"
    ? 0
    : direction === "up"
      ? fromIndex - 1
      : direction === "down"
        ? fromIndex + 1
        : ids.length - 1;
  if (toIndex < 0 || toIndex >= ids.length || toIndex === fromIndex) return false;
  const [movedId] = ids.splice(fromIndex, 1);
  ids.splice(toIndex, 0, movedId);
  if (kind === "topic") {
    const rank = new Map(ids.map((id, index) => [id, index]));
    state.groups.sort((a, b) => rank.get(a.id) - rank.get(b.id));
    state.groups.forEach((group, index) => {
      group.position = index;
    });
    saveState();
    return true;
  }
  bucketOrder[kind] = ids;
  saveBucketOrder();
  return true;
}

function moveBucketToTarget(sourceId, targetId, placeAfter = false, kind = catalogView) {
  if (!sourceId || !targetId || sourceId === targetId) return false;
  if (!["topic", "type", "tag"].includes(kind)) return false;
  const ids = kind === "topic"
    ? state.groups.map((group) => group.id)
    : classificationBuckets(state.reports.filter((report) => !report.archived))
      .filter((bucket) => bucket.kind === kind)
      .map((bucket) => bucket.id);
  const nextIds = reorderItemIds(ids, sourceId, targetId, placeAfter);
  if (nextIds.join("\n") === ids.join("\n")) return false;
  if (kind === "topic") {
    const rank = new Map(nextIds.map((id, index) => [id, index]));
    state.groups.sort((a, b) => rank.get(a.id) - rank.get(b.id));
    state.groups.forEach((group, index) => {
      group.position = index;
    });
    saveState();
    return true;
  }
  bucketOrder[kind] = nextIds;
  saveBucketOrder();
  return true;
}

function touchReport(report) {
  report.modifiedAt = new Date().toISOString();
}

function reportOrderKey(kind, bucketId) {
  return `${kind}:${bucketId}`;
}

function orderReports(reports, kind, bucketId, fallbackSort) {
  const ordered = typeof fallbackSort === "function" ? [...reports].sort(fallbackSort) : [...reports];
  const saved = reportOrder[reportOrderKey(kind, bucketId)] ||
    (kind === "featured" ? DEFAULT_FEATURED_REPORT_IDS : []);
  if (!saved.length) return ordered;
  const rank = new Map(saved.map((id, index) => [id, index]));
  return ordered.sort((a, b) => {
    const aRank = rank.has(a.id) ? rank.get(a.id) : Number.MAX_SAFE_INTEGER;
    const bRank = rank.has(b.id) ? rank.get(b.id) : Number.MAX_SAFE_INTEGER;
    return aRank - bRank;
  });
}

function rememberReportOrder(kind, bucketId, reportId, targetReportId = "", placeAfter = false) {
  if (!["type", "tag", "featured"].includes(kind) || !bucketId) return;
  const reports = kind === "featured"
    ? state.reports.filter((item) => !item.archived && item.pinned)
    : kind === "type"
      ? state.reports.filter((item) => !item.archived && item.workType === bucketId)
      : state.reports.filter((item) => !item.archived && (item.tags || []).includes(bucketId));
  const ids = orderReports(reports, kind, bucketId, (a, b) => reportCreatedTime(b) - reportCreatedTime(a))
    .map((item) => item.id)
    .filter((id) => id !== reportId);
  let index = targetReportId ? ids.indexOf(targetReportId) : ids.length;
  if (index < 0) index = ids.length;
  if (targetReportId && placeAfter) index += 1;
  ids.splice(index, 0, reportId);
  reportOrder[reportOrderKey(kind, bucketId)] = ids;
  saveReportOrder();
}

function moveReport(reportId, targetGroupId, targetReportId = "", placeAfter = false) {
  const report = state.reports.find((item) => item.id === reportId);
  if (!report || report.archived) return false;
  const targetGroup = state.groups.find((group) => group.id === targetGroupId);
  if (!targetGroup) return false;
  const ordered = state.reports
    .filter((item) => !item.archived && item.groupId === targetGroupId && item.id !== reportId)
    .sort((a, b) => (a.position || 0) - (b.position || 0));
  let targetIndex = targetReportId
    ? ordered.findIndex((item) => item.id === targetReportId)
    : ordered.length;
  if (targetIndex >= 0 && targetReportId && placeAfter) targetIndex += 1;
  report.groupId = targetGroupId;
  touchReport(report);
  ordered.splice(targetIndex < 0 ? ordered.length : targetIndex, 0, report);
  ordered.forEach((item, index) => {
    item.position = index;
  });
  saveState();
  return true;
}

function workTypeName(workTypeId) {
  return WORK_TYPES.find((item) => item.id === workTypeId)?.name || "产品规划";
}

function reportCreatedTime(report) {
  const timestamp = new Date(report.createdAt || 0).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function reportModifiedTime(report) {
  const timestamp = new Date(report.modifiedAt || report.createdAt || 0).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function localDateKey(value) {
  const date = new Date(value || 0);
  if (!Number.isFinite(date.getTime())) return "unknown";
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function dateBucketLabel(key) {
  if (key === "unknown") return "时间待补";
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  const today = new Date();
  const todayKey = localDateKey(today);
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const dateLabel = new Intl.DateTimeFormat("zh-CN", {
    month: "numeric",
    day: "numeric",
    weekday: "short",
  }).format(date);
  if (key === todayKey) return `今天 · ${dateLabel}`;
  if (key === localDateKey(yesterday)) return `昨天 · ${dateLabel}`;
  return year === today.getFullYear()
    ? dateLabel
    : `${year}年 · ${dateLabel}`;
}

function addedTimeLabel(value, mode = "created") {
  const date = new Date(value || 0);
  if (!Number.isFinite(date.getTime())) return "新增时间待补";
  return `${mode === "modified" ? "修改" : "创建"}于 ${new Intl.DateTimeFormat("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date)}`;
}

function classificationBuckets(reports, normalizedQuery = "") {
  const matchesName = (name) =>
    !normalizedQuery || normalizeSearchText(name).includes(normalizedQuery);
  if (catalogView === "time") {
    const sortedReports = [...reports]
      .sort((a, b) => reportTimeSort === "modified"
        ? reportModifiedTime(b) - reportModifiedTime(a)
        : reportCreatedTime(b) - reportCreatedTime(a));
    return [{
      id: reportTimeSort,
      name: reportTimeSort === "modified" ? "Modified" : "Created",
      kind: "time",
      accent: "slate",
      reports: sortedReports,
    }];
  }
  if (catalogView === "type") {
    return orderBuckets(WORK_TYPES
      .map((type) => ({
        id: type.id,
        name: type.name,
        kind: "type",
        accent: "blue",
        reports: orderReports(
          reports.filter((report) => report.workType === type.id),
          "type",
          type.id,
          (a, b) =>
            Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
            new Date(b.createdAt) - new Date(a.createdAt),
        ),
      }))
      .filter((bucket) => !normalizedQuery || bucket.reports.length || matchesName(bucket.name)), "type");
  }
  if (catalogView === "tag") {
    const knownTags = new Set(TAG_ORDER);
    state.reports.forEach((report) => {
      (report.tags || []).forEach((tag) => knownTags.add(tag));
    });
    const tags = [...knownTags].sort((a, b) => {
      const ai = TAG_ORDER.indexOf(a);
      const bi = TAG_ORDER.indexOf(b);
      if (ai >= 0 || bi >= 0) {
        return (ai < 0 ? Number.MAX_SAFE_INTEGER : ai) -
          (bi < 0 ? Number.MAX_SAFE_INTEGER : bi);
      }
      return a.localeCompare(b, "zh-CN");
    });
    return orderBuckets(tags
      .map((tag) => ({
        id: tag,
        name: tag,
        kind: "tag",
        accent: "violet",
        reports: orderReports(
          reports.filter((report) => (report.tags || []).includes(tag)),
          "tag",
          tag,
          (a, b) =>
            Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
            new Date(b.createdAt) - new Date(a.createdAt),
        ),
      }))
      .filter((bucket) => bucket.reports.length && (!normalizedQuery || matchesName(bucket.name) || bucket.reports.length)), "tag");
  }
  return state.groups
    .map((group) => ({
      ...group,
      kind: "topic",
      reports: reports
        .filter((report) => report.groupId === group.id)
        .sort((a, b) => (a.position || 0) - (b.position || 0)),
    }))
    .filter((bucket) =>
      !normalizedQuery ||
      bucket.reports.length ||
      matchesName(`${bucket.name} ${bucket.description || ""}`));
}

function assignReportToBucket(reportId, bucketKind, bucketId, targetReportId = "", placeAfter = false) {
  const report = state.reports.find((item) => item.id === reportId);
  if (!report || report.archived) return false;
  if (bucketKind === "topic") {
    return moveReport(reportId, bucketId, targetReportId, placeAfter);
  }
  if (bucketKind === "type") {
    if (!WORK_TYPES.some((item) => item.id === bucketId)) return false;
    report.workType = bucketId;
    touchReport(report);
    saveState();
    rememberReportOrder("type", bucketId, reportId, targetReportId, placeAfter);
    return true;
  }
  if (bucketKind === "tag") {
    report.tags = Array.isArray(report.tags) ? report.tags : [];
    if (!report.tags.includes(bucketId)) report.tags.push(bucketId);
    touchReport(report);
    saveState();
    rememberReportOrder("tag", bucketId, reportId, targetReportId, placeAfter);
    return true;
  }
  if (bucketKind === "featured") {
    report.pinned = true;
    touchReport(report);
    saveState();
    rememberReportOrder("featured", "featured", reportId, targetReportId, placeAfter);
    return true;
  }
  return false;
}

function currentBucketLabel() {
  return catalogView === "type"
    ? "工作类型"
    : catalogView === "tag"
      ? "标签"
      : catalogView === "time"
        ? "新增时间"
        : "主题";
}

function buildSearchHits(reports, normalizedQuery) {
  return reports
    .map((report) => {
      const context = {
        group: state.groups.find((group) => group.id === report.groupId),
        workTypeName: workTypeName(report.workType),
      };
      const searchableReport = indexedReport(report);
      const searchDetails = reportSearchDetails(searchableReport, normalizedQuery, context);
      const dimensions = searchDetails.fields;
      return {
        report,
        dimensions,
        dimensionRank: Math.min(...dimensions.map((dimension) =>
          SEARCH_DIMENSIONS.findIndex((item) => item.id === dimension))),
        score: searchDetails.score,
      };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) =>
      a.dimensionRank - b.dimensionRank ||
      compareSearchHitRelevance(a, b));
}

function compareSearchHitRelevance(a, b) {
  return b.score - a.score ||
    reportModifiedTime(b.report) - reportModifiedTime(a.report) ||
    String(a.report.title).localeCompare(b.report.title, "zh-CN");
}

function searchDimensionControlsMarkup(hits, visibleCount) {
  const countFor = (dimension) => hits.filter((hit) => hit.dimensions.includes(dimension)).length;
  const option = (id, label, count) => {
    const selected = id === "all"
      ? searchDimensionFilters.size === 0
      : searchDimensionFilters.has(id);
    const disabled = id !== "all" && count === 0 && !selected;
    return `<button type="button" data-action="toggle-search-dimension" data-id="${id}"
      class="${selected ? "active" : ""}" aria-pressed="${selected}"
      ${disabled ? "disabled" : ""} title="${label}匹配 ${count} 份">${label}<em>${count}</em></button>`;
  };
  return `<div class="search-toolbar-dimensions" aria-label="按匹配维度筛选，可多选">
    <div class="search-dimension-options">
      ${option("all", "全部", hits.length)}
      ${SEARCH_DIMENSIONS.map(({ id, label }) => option(id, label, countFor(id))).join("")}
    </div>
    <span class="sr-only search-results-announcement" role="status" aria-live="polite">匹配到了 ${visibleCount} 份</span>
  </div>`;
}

function searchPriorityGroupsMarkup(hits) {
  const enabledDimensions = searchDimensionFilters.size
    ? new Set(searchDimensionFilters)
    : new Set(SEARCH_DIMENSIONS.map((dimension) => dimension.id));
  const groupedHits = new Map(SEARCH_DIMENSIONS.map(({ id }) => [id, []]));
  hits.forEach((hit) => {
    const primary = SEARCH_DIMENSIONS.find(({ id }) =>
      enabledDimensions.has(id) && hit.dimensions.includes(id));
    if (primary) groupedHits.get(primary.id).push(hit);
  });
  const groups = SEARCH_DIMENSIONS
    .map((dimension, index) => ({
      ...dimension,
      priority: String(index + 1).padStart(2, "0"),
      hits: groupedHits.get(dimension.id).sort(compareSearchHitRelevance),
    }))
    .filter(({ id }) => enabledDimensions.has(id))
    .filter((group) => group.hits.length);
  return `<div class="search-priority-groups" aria-label="按最高匹配优先级排列的搜索结果">
    ${groups.map((group) => `<section class="search-priority-group" data-search-dimension="${group.id}">
      <header class="search-priority-header">
        <div><span>${group.priority}</span><strong>${group.label}匹配</strong></div>
        <em>${group.hits.length} 份</em>
      </header>
      <div class="group-cards search-results-cards">
        ${group.hits.map(({ report }) => cardMarkup(report)).join("")}
      </div>
    </section>`).join("")}
  </div>`;
}

function id(prefix) {
  return `${prefix}-${crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`}`;
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const READER_ACTION_ICONS = {
  back: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M19 12H5M11 6l-6 6 6 6"></path>
    </svg>`,
  edit: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m4 20 4.2-1 10.6-10.6a2 2 0 0 0 0-2.8l-.4-.4a2 2 0 0 0-2.8 0L5 15.8z"></path>
      <path d="m14.5 6.5 3 3"></path>
    </svg>`,
  copy: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="8" y="8" width="11" height="11" rx="2"></rect>
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"></path>
    </svg>`,
  download: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 4v11M8 11l4 4 4-4"></path>
      <path d="M5 18v2h14v-2"></path>
    </svg>`,
  external: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M13 5h6v6M19 5l-9 9"></path>
      <path d="M17 13v6H5V7h6"></path>
    </svg>`,
};

function readerActionIcon(name) {
  return READER_ACTION_ICONS[name] || "";
}

function domainOf(value) {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
}

function validUrl(value) {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function parseTags(value = "") {
  return [...new Set(
    String(value)
      .split(/[、,，;；\n]+/)
      .map((tag) => tag.trim())
      .filter(Boolean)
      .map((tag) => tag.slice(0, 20)),
  )].slice(0, 8);
}

function availableReportTags() {
  const tags = new Set(TAG_ORDER);
  state.reports.forEach((report) => {
    (report.tags || []).forEach((tag) => tags.add(tag));
  });
  return [...tags].filter((tag) => !["HTML", "手动保存", "生产"].includes(tag));
}

function showToast(message, { duration = 2600, actionLabel = "", onAction = null } = {}) {
  document.querySelector(".toast")?.remove();
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.setAttribute("role", "status");
  const copy = document.createElement("span");
  copy.textContent = message;
  toast.append(copy);
  if (actionLabel && typeof onAction === "function") {
    const action = document.createElement("button");
    action.type = "button";
    action.className = "toast-action";
    action.textContent = actionLabel;
    action.addEventListener("click", () => {
      clearTimeout(toastTimer);
      toast.remove();
      onAction();
    });
    toast.append(action);
  }
  document.body.append(toast);
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.remove(), duration);
}

function showUndoToast(message, onUndo) {
  showToast(message, {
    duration: 8000,
    actionLabel: "撤销",
    onAction: () => {
      onUndo();
      showToast("已撤销刚才的操作");
    },
  });
}

function currentApplicationAssetUrl() {
  const script = document.querySelector('script[type="module"][src*="/assets/index-"]');
  return script?.src ? new URL(script.src, location.href) : null;
}

function applicationAssetUrlFromHtml(html) {
  const documentCopy = new DOMParser().parseFromString(html, "text/html");
  const script = documentCopy.querySelector('script[type="module"][src*="/assets/index-"]');
  const source = script?.getAttribute("src") || "";
  return source ? new URL(source, location.href) : null;
}

function showApplicationUpdateNotice() {
  if (document.querySelector(".app-update-notice")) return;
  const notice = document.createElement("div");
  notice.className = "app-update-notice";
  notice.setAttribute("role", "status");
  const message = document.createElement("span");
  message.textContent = "Studio 已更新，刷新后使用最新修复";
  const action = document.createElement("button");
  action.type = "button";
  action.textContent = "立即刷新";
  action.addEventListener("click", () => {
    const latestUrl = new URL(location.href);
    latestUrl.searchParams.set("v", Date.now().toString(36));
    location.replace(latestUrl);
  });
  notice.append(message, action);
  document.body.append(notice);
}

function checkForApplicationUpdate({ force = false } = {}) {
  if (applicationUpdateAvailable) {
    showApplicationUpdateNotice();
    return Promise.resolve(true);
  }
  const currentAsset = currentApplicationAssetUrl();
  if (!currentAsset) return Promise.resolve(false);
  const now = Date.now();
  if (!force && now - applicationUpdateLastCheckedAt < APPLICATION_UPDATE_CHECK_INTERVAL_MS) {
    return applicationUpdateCheckPromise || Promise.resolve(false);
  }
  if (applicationUpdateCheckPromise) return applicationUpdateCheckPromise;
  applicationUpdateLastCheckedAt = now;
  const indexUrl = new URL("./", location.href);
  indexUrl.searchParams.set("studio-update-check", now.toString(36));
  applicationUpdateCheckPromise = fetch(indexUrl, { cache: "no-store" })
    .then((response) => response.ok ? response.text() : "")
    .then((html) => {
      const latestAsset = applicationAssetUrlFromHtml(html);
      applicationUpdateAvailable = Boolean(
        latestAsset && latestAsset.pathname !== currentAsset.pathname,
      );
      if (applicationUpdateAvailable) showApplicationUpdateNotice();
      return applicationUpdateAvailable;
    })
    .catch(() => false)
    .finally(() => {
      applicationUpdateCheckPromise = null;
    });
  return applicationUpdateCheckPromise;
}

function bindApplicationUpdateChecks() {
  if (document.documentElement.dataset.studioUpdateBound === "true") return;
  document.documentElement.dataset.studioUpdateBound = "true";
  window.addEventListener("focus", () => checkForApplicationUpdate({ force: true }));
  window.addEventListener("pageshow", () => checkForApplicationUpdate({ force: true }));
  window.addEventListener("online", () => checkForApplicationUpdate({ force: true }));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") checkForApplicationUpdate({ force: true });
  });
  window.setTimeout(() => checkForApplicationUpdate({ force: true }), 1200);
  window.setInterval(() => {
    if (document.visibilityState === "visible") checkForApplicationUpdate();
  }, APPLICATION_UPDATE_CHECK_INTERVAL_MS);
}

function focusReturnIdentity(element) {
  const action = element?.closest?.("[data-action]");
  if (!action) return null;
  return {
    action: action.dataset.action || "",
    id: action.dataset.id || "",
    bucketKind: action.dataset.bucketKind || "",
    direction: action.dataset.direction || "",
  };
}

function resolveFocusReturn(identity) {
  if (!identity?.action) return null;
  const attributes = [
    `[data-action="${CSS.escape(identity.action)}"]`,
    identity.id ? `[data-id="${CSS.escape(identity.id)}"]` : "",
    identity.bucketKind ? `[data-bucket-kind="${CSS.escape(identity.bucketKind)}"]` : "",
    identity.direction ? `[data-direction="${CSS.escape(identity.direction)}"]` : "",
  ].join("");
  return document.querySelector(attributes);
}

function openAppModal(nextModal, snapshot, trigger) {
  modalViewportSnapshot = snapshot || captureViewportSnapshot();
  modalFocusReturn = focusReturnIdentity(trigger || document.activeElement);
  modalOpenScrollY = window.scrollY;
  modal = nextModal;
  renderWithViewportSnapshot(modalViewportSnapshot);
}

function closeAppModal({ fallbackSelector = ".results-toolbar, .archive-search, .reader-header" } = {}) {
  if (!modal) return;
  const snapshot = modalViewportSnapshot || { scrollY: modalOpenScrollY };
  const focusIdentity = modalFocusReturn;
  modal = null;
  renderWithViewportSnapshot(snapshot);
  modalViewportSnapshot = null;
  modalFocusReturn = null;
  requestAnimationFrame(() => {
    const fallbackContainer = document.querySelector(fallbackSelector);
    const focusTarget = resolveFocusReturn(focusIdentity)
      || fallbackContainer?.querySelector("button, input, [tabindex]:not([tabindex='-1'])")
      || fallbackContainer;
    focusTarget?.focus?.({ preventScroll: true });
  });
}

function bindAppModal() {
  const backdrop = document.querySelector(".app-shell > .dialog-backdrop");
  if (backdrop) document.body.style.setProperty("--studio-modal-scroll-top", `${-modalOpenScrollY}px`);
  else document.body.style.removeProperty("--studio-modal-scroll-top");
  document.body.classList.toggle("studio-modal-open", Boolean(backdrop));
  if (!backdrop) return;
  [...backdrop.parentElement.children].forEach((element) => {
    if (element === backdrop) return;
    element.inert = true;
    element.setAttribute("aria-hidden", "true");
  });
  const dialog = backdrop.querySelector('[role="dialog"]');
  if (!dialog) return;
  const focusable = () => [...dialog.querySelectorAll([
    "a[href]",
    "button:not([disabled])",
    "input:not([disabled]):not([type='hidden'])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    "[tabindex]:not([tabindex='-1'])",
  ].join(","))].filter((element) => !element.hidden && element.getClientRects().length);
  backdrop.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeAppModal();
      return;
    }
    if (event.key !== "Tab") return;
    const targets = focusable();
    if (!targets.length) {
      event.preventDefault();
      dialog.focus({ preventScroll: true });
      return;
    }
    const first = targets[0];
    const last = targets.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  });
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) closeAppModal();
  });
  requestAnimationFrame(() => {
    (dialog.querySelector("[autofocus]") || focusable()[0] || dialog)
      ?.focus?.({ preventScroll: true });
  });
}

function scrollPageTop(behavior = "auto") {
  cancelControlledScroll();
  pendingScrollFrame = requestAnimationFrame(() => {
    pendingScrollFrame = 0;
    window.scrollTo({ top: 0, left: 0, behavior });
  });
}

function cancelControlledScroll() {
  if (controlledScrollFrame) cancelAnimationFrame(controlledScrollFrame);
  if (pendingScrollFrame) cancelAnimationFrame(pendingScrollFrame);
  if (viewportRestoreFrame) cancelAnimationFrame(viewportRestoreFrame);
  controlledScrollFrame = 0;
  pendingScrollFrame = 0;
  viewportRestoreFrame = 0;
}

function contentStartOffset() {
  const topbarBottom = document.querySelector(".topbar")?.getBoundingClientRect().bottom || 0;
  const nav = document.querySelector(".topic-nav");
  const navStyle = nav ? getComputedStyle(nav) : null;
  const navRect = nav?.getBoundingClientRect();
  if (!window.matchMedia("(max-width: 840px)").matches) {
    const navStickyTop = navStyle?.position === "sticky"
      ? Number.parseFloat(navStyle.top) || 0
      : 0;
    return Math.max(topbarBottom + 22, navStickyTop);
  }
  const navBottom = navStyle?.position === "sticky" && navRect?.bottom > 0
    ? navRect.bottom
    : 0;
  return Math.max(topbarBottom, navBottom) + 10;
}

function scrollElementToStart(element, behavior = "smooth") {
  if (!element) return;
  cancelControlledScroll();
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const destination = Math.max(0, Math.min(
    maxScroll,
    window.scrollY + element.getBoundingClientRect().top - contentStartOffset(),
  ));
  const origin = window.scrollY;
  let distance = destination - origin;
  if (Math.abs(distance) < 2) return;
  if (behavior !== "smooth" || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.scrollTo({ top: destination, left: 0, behavior: "auto" });
    return;
  }
  const duration = Math.min(360, Math.max(180, Math.abs(distance) * 0.22));
  const startedAt = performance.now();
  const tick = (now) => {
    if (!element.isConnected) {
      controlledScrollFrame = 0;
      return;
    }
    const progress = Math.min(1, (now - startedAt) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const liveDestination = Math.max(0, Math.min(
      Math.max(0, document.documentElement.scrollHeight - window.innerHeight),
      window.scrollY + element.getBoundingClientRect().top - contentStartOffset(),
    ));
    distance = liveDestination - origin;
    window.scrollTo(0, origin + distance * eased);
    if (progress < 1) {
      controlledScrollFrame = requestAnimationFrame(tick);
    } else {
      controlledScrollFrame = 0;
      window.scrollTo(0, liveDestination);
    }
  };
  controlledScrollFrame = requestAnimationFrame(tick);
}

function bucketElement(bucketKind, bucketId) {
  return document.querySelector(
    `.group-column[data-bucket-kind="${CSS.escape(bucketKind)}"][data-bucket-id="${CSS.escape(bucketId)}"]`,
  );
}

function reportElement(reportId) {
  return document.querySelector(`.board .report-card[data-report-id="${CSS.escape(reportId)}"]`);
}

function viewportAnchorIdentity(element) {
  if (!element) return null;
  const report = element.closest?.(".report-card[data-report-id]");
  if (report) {
    const reportBucket = report.closest(".group-column[data-bucket-kind][data-bucket-id]");
    return {
      type: "report",
      id: report.dataset.reportId,
      bucketKind: reportBucket?.dataset.bucketKind || "",
      bucketId: reportBucket?.dataset.bucketId || "",
    };
  }
  const bucket = element.closest?.(".group-column[data-bucket-kind][data-bucket-id]");
  if (bucket) {
    return {
      type: "bucket",
      kind: bucket.dataset.bucketKind,
      id: bucket.dataset.bucketId,
    };
  }
  const stableElement = element.closest?.(
    ".results-toolbar, .archive-search, .prompt-composer, .groups-section, .library-layout",
  );
  if (!stableElement) return null;
  return {
    type: "selector",
    selector: stableElement.classList.contains("results-toolbar")
      ? ".results-toolbar"
      : stableElement.classList.contains("archive-search")
        ? ".archive-search"
        : stableElement.classList.contains("prompt-composer")
        ? ".prompt-composer"
        : stableElement.classList.contains("groups-section")
          ? ".groups-section"
          : ".library-layout",
  };
}

function resolveViewportAnchor(identity) {
  if (!identity) return null;
  if (identity.type === "report") {
    const bucket = identity.bucketKind && identity.bucketId
      ? bucketElement(identity.bucketKind, identity.bucketId)
      : null;
    return bucket?.querySelector(`.report-card[data-report-id="${CSS.escape(identity.id)}"]`)
      || reportElement(identity.id);
  }
  if (identity.type === "bucket") return bucketElement(identity.kind, identity.id);
  if (identity.type === "selector") return document.querySelector(identity.selector);
  return null;
}

function firstVisibleViewportAnchor() {
  const top = contentStartOffset();
  const firstVisible = (selector) => [...document.querySelectorAll(selector)].filter((element) => {
    const rect = element.getBoundingClientRect();
    return rect.bottom > top && rect.top < window.innerHeight;
  }).sort((left, right) => (
    Math.abs(left.getBoundingClientRect().top - top)
    - Math.abs(right.getBoundingClientRect().top - top)
  ))[0];
  return firstVisible(".board .report-card[data-report-id]")
    || firstVisible(".group-column[data-bucket-id]")
    || firstVisible(".results-toolbar, .archive-search, .prompt-composer")
    || document.querySelector(".results-toolbar, .archive-search, .groups-section, .library-layout");
}

function captureViewportSnapshot(preferredElement = null) {
  cancelControlledScroll();
  const element = preferredElement || firstVisibleViewportAnchor();
  const identity = viewportAnchorIdentity(element);
  const anchor = resolveViewportAnchor(identity) || element;
  return {
    scrollY: window.scrollY,
    identity,
    viewportTop: anchor?.getBoundingClientRect().top ?? null,
  };
}

function restoreViewportSnapshot(snapshot) {
  if (!snapshot) return;
  cancelControlledScroll();
  const startedAt = performance.now();
  const restore = () => {
    const anchor = resolveViewportAnchor(snapshot.identity);
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const target = anchor && Number.isFinite(snapshot.viewportTop)
      ? window.scrollY + anchor.getBoundingClientRect().top - snapshot.viewportTop
      : snapshot.scrollY;
    window.scrollTo({ top: Math.max(0, Math.min(maxScroll, target)), left: 0, behavior: "auto" });
  };
  restore();
  const settle = (now) => {
    restore();
    if (now - startedAt >= VIEWPORT_RESTORE_SETTLE_MS) {
      viewportRestoreFrame = 0;
      return;
    }
    viewportRestoreFrame = requestAnimationFrame(settle);
  };
  viewportRestoreFrame = requestAnimationFrame(settle);
}

function renderWithViewportSnapshot(snapshot) {
  render();
  restoreViewportSnapshot(snapshot);
}

function adjacentReportSnapshot(reportId, preferredCard = null) {
  const card = preferredCard || reportElement(reportId);
  let sibling = card?.nextElementSibling?.matches?.(".report-card[data-report-id]")
    ? card.nextElementSibling
    : card?.previousElementSibling?.matches?.(".report-card[data-report-id]")
      ? card.previousElementSibling
      : null;
  if (!sibling) {
    const bucket = card?.closest(".group-column[data-bucket-id]");
    const adjacentBucket = bucket?.nextElementSibling?.matches?.(".group-column[data-bucket-id]")
      ? bucket.nextElementSibling
      : bucket?.previousElementSibling?.matches?.(".group-column[data-bucket-id]")
        ? bucket.previousElementSibling
        : null;
    sibling = adjacentBucket?.querySelector(".report-card[data-report-id]") || adjacentBucket || card;
  }
  return captureViewportSnapshot(sibling);
}

function adjacentBucketSnapshot(bucketKind, bucketId) {
  const bucket = bucketElement(bucketKind, bucketId);
  const sibling = bucket?.nextElementSibling?.matches?.(".group-column[data-bucket-id]")
    ? bucket.nextElementSibling
    : bucket?.previousElementSibling?.matches?.(".group-column[data-bucket-id]")
      ? bucket.previousElementSibling
      : bucket;
  return captureViewportSnapshot(sibling);
}

function scheduleElementAlignment(resolveElement, behavior = "smooth") {
  cancelControlledScroll();
  pendingScrollFrame = requestAnimationFrame(() => {
    pendingScrollFrame = requestAnimationFrame(() => {
      pendingScrollFrame = 0;
      scrollElementToStart(resolveElement(), behavior);
    });
  });
}

function renderAtCurrentScroll(resolvePreferredElement = null) {
  const preferredElement = typeof resolvePreferredElement === "function"
    ? resolvePreferredElement()
    : resolvePreferredElement;
  renderWithViewportSnapshot(captureViewportSnapshot(preferredElement));
}

function renderSearchResultsInPlace() {
  if (readerId || archiveView || modal) return false;
  const currentToolbarSide = document.querySelector(".results-toolbar-side");
  const currentSearch = currentToolbarSide?.querySelector(".results-search");
  const currentGroups = document.querySelector(".groups-section");
  if (!currentToolbarSide || !currentSearch || !currentGroups) return false;

  const template = document.createElement("template");
  template.innerHTML = workbenchMarkup();
  const nextToolbarSide = template.content.querySelector(".results-toolbar-side");
  const nextSearch = nextToolbarSide?.querySelector(".results-search");
  const nextGroups = template.content.querySelector(".groups-section");
  if (!nextToolbarSide || !nextSearch || !nextGroups) return false;

  currentSearch.querySelector(".search-clear-button")?.remove();
  const nextClear = nextSearch.querySelector(".search-clear-button");
  if (nextClear) currentSearch.append(nextClear);
  [...currentToolbarSide.children]
    .filter((element) => element !== currentSearch)
    .forEach((element) => element.remove());
  [...nextToolbarSide.children]
    .filter((element) => !element.classList.contains("results-search"))
    .forEach((element) => currentToolbarSide.append(element));
  currentToolbarSide.className = nextToolbarSide.className;
  currentGroups.replaceWith(nextGroups);
  bindApp();
  hydrateSavedFilePreviews();
  return true;
}

function renderWorkbenchWithViewportSnapshot(snapshot) {
  if (!renderSearchResultsInPlace()) render();
  restoreViewportSnapshot(snapshot);
}

function renderSearchAtCurrentScroll(resolvePreferredElement = null, viewportSnapshot = null) {
  const preferredElement = typeof resolvePreferredElement === "function"
    ? resolvePreferredElement()
    : resolvePreferredElement;
  const stableElement = preferredElement || document.querySelector(".results-toolbar");
  renderWorkbenchWithViewportSnapshot(
    viewportSnapshot || captureViewportSnapshot(stableElement),
  );
}

["wheel", "touchstart", "pointerdown"].forEach((eventName) => {
  window.addEventListener(eventName, cancelControlledScroll, { passive: true });
});

let fileDatabasePromise = null;
let persistentStorageRequested = false;
const activeFileObjectUrls = new Set();

const FILE_DATABASE_TIMEOUT_MS = 10000;

function withTimeout(promise, ms, message) {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), ms);
    promise.then((value) => {
      window.clearTimeout(timer);
      resolve(value);
    }, (error) => {
      window.clearTimeout(timer);
      reject(error);
    });
  });
}

function openFileDatabase() {
  if (fileDatabasePromise) return fileDatabasePromise;
  let settled = false;
  let timer = 0;
  let openAttempt;
  openAttempt = new Promise((resolve, reject) => {
    const finish = (callback, value) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      callback(value);
    };
    if (!window.indexedDB) {
      finish(reject, new Error("IndexedDB unavailable"));
      return;
    }
    timer = window.setTimeout(() => {
      finish(reject, new Error("IndexedDB open timed out"));
    }, FILE_DATABASE_TIMEOUT_MS);
    const request = indexedDB.open(FILE_DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(FILE_STORE_NAME)) {
        const store = database.createObjectStore(FILE_STORE_NAME, { keyPath: "id" });
        store.createIndex("reportId", "reportId", { unique: false });
      }
    };
    request.onsuccess = () => finish(resolve, request.result);
    request.onerror = () => finish(reject, request.error || new Error("File database failed"));
    request.onblocked = () => finish(reject, new Error("IndexedDB blocked"));
  }).then(
    (database) => database,
    (error) => {
      if (fileDatabasePromise === openAttempt) fileDatabasePromise = null;
      throw error;
    },
  );
  fileDatabasePromise = openAttempt;
  return openAttempt;
}

async function requestPersistentWorkbenchStorage() {
  if (persistentStorageRequested || !navigator.storage?.persist) return;
  persistentStorageRequested = true;
  try {
    if (!await navigator.storage.persisted?.()) await navigator.storage.persist();
  } catch {
    // The redundant ledger and IndexedDB snapshot still protect the state.
  }
}

async function backupDispositionLedger(entries) {
  try {
    const database = await openFileDatabase();
    await new Promise((resolve, reject) => {
      const transaction = database.transaction(FILE_STORE_NAME, "readwrite");
      transaction.objectStore(FILE_STORE_NAME).put({
        id: DISPOSITION_BACKUP_DATABASE_ID,
        reportId: "__workbench_system__",
        entries: mergeReportDispositions(entries),
        updatedAt: new Date().toISOString(),
      });
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error || new Error("Disposition backup failed"));
      transaction.onabort = () => reject(transaction.error || new Error("Disposition backup aborted"));
    });
  } catch {
    // localStorage has two independent ledger copies; IndexedDB is a third layer.
  }
}

async function readDispositionLedgerBackup() {
  try {
    const database = await openFileDatabase();
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(FILE_STORE_NAME, "readonly");
      const request = transaction.objectStore(FILE_STORE_NAME).get(DISPOSITION_BACKUP_DATABASE_ID);
      request.onsuccess = () => resolve(request.result?.entries || []);
      request.onerror = () => reject(request.error || new Error("Disposition backup read failed"));
    });
  } catch {
    return [];
  }
}

async function restoreDispositionLedgerBackup() {
  const backup = await readDispositionLedgerBackup();
  if (!backup.length) return false;
  let merged = mergeReportDispositions(state.reportDispositions, backup);
  try {
    merged = saveDispositionLedger(localStorage, merged);
  } catch {
    // IndexedDB remains the authoritative recovery layer.
  }
  return reconcileDispositionLedger(merged);
}

function fileHasInlineContent(file) {
  return typeof file?.content === "string" && file.content.length > 0;
}

async function writeStoredFiles(reportId, binaryFiles) {
  const database = await openFileDatabase();
  await withTimeout(new Promise((resolve, reject) => {
    const transaction = database.transaction(FILE_STORE_NAME, "readwrite");
    const store = transaction.objectStore(FILE_STORE_NAME);
    binaryFiles.forEach((file) => {
      store.put({
        id: file.storageId,
        reportId,
        name: file.name,
        type: file.type,
        size: file.size,
        blob: file.blob,
        updatedAt: new Date().toISOString(),
      });
    });
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error("File save failed"));
    transaction.onabort = () => reject(transaction.error || new Error("File save aborted"));
  }), FILE_DATABASE_TIMEOUT_MS, "File save timed out");
}

async function persistUploadedFiles(reportId, files = []) {
  const storedFiles = files.map((file) => {
    const { blob, ...metadata } = file;
    // HTML is already held as text. Do not wait on IndexedDB for it: a blocked
    // or stalled file database otherwise leaves the save spinner running.
    const keepInline = fileHasInlineContent(file);
    return {
      ...metadata,
      storageId: !keepInline && blob instanceof Blob ? `${reportId}:${file.id}` : "",
      blob: keepInline ? null : blob,
    };
  });
  const binaryFiles = storedFiles.filter((file) => file.blob instanceof Blob && file.storageId);
  if (binaryFiles.length) await writeStoredFiles(reportId, binaryFiles);
  return storedFiles.map(({ blob, ...metadata }) => metadata);
}

async function storedFileBlob(file) {
  if (file?.storageId) {
    try {
      const database = await openFileDatabase();
      const stored = await new Promise((resolve, reject) => {
        const request = database.transaction(FILE_STORE_NAME, "readonly")
          .objectStore(FILE_STORE_NAME)
          .get(file.storageId);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error("File read failed"));
      });
      if (stored?.blob instanceof Blob) return stored.blob;
    } catch {
      return null;
    }
  }
  const fallback = file?.content || file?.excerpt;
  return fallback
    ? new Blob([fallback], { type: file.type || "text/plain;charset=utf-8" })
    : null;
}

async function deleteStoredFilesForReport(reportId) {
  try {
    const database = await openFileDatabase();
    await withTimeout(new Promise((resolve, reject) => {
      const transaction = database.transaction(FILE_STORE_NAME, "readwrite");
      const store = transaction.objectStore(FILE_STORE_NAME);
      const request = store.index("reportId").openKeyCursor(IDBKeyRange.only(reportId));
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        store.delete(cursor.primaryKey);
        cursor.continue();
      };
      request.onerror = () => reject(request.error || new Error("File cleanup failed"));
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error || new Error("File cleanup failed"));
    }), FILE_DATABASE_TIMEOUT_MS, "File cleanup timed out");
  } catch {
    // A missing browser file database should not block catalog cleanup.
  }
}

function revokeFileObjectUrls() {
  activeFileObjectUrls.forEach((url) => URL.revokeObjectURL(url));
  activeFileObjectUrls.clear();
}

function fileObjectUrl(blob) {
  const url = URL.createObjectURL(blob);
  activeFileObjectUrls.add(url);
  return url;
}

async function hydrateSavedFilePreviews() {
  const previews = [...document.querySelectorAll("[data-saved-file-preview]")];
  await Promise.all(previews.map(async (preview) => {
    const report = state.reports.find((item) => item.id === preview.dataset.reportId);
    const file = report?.savedFiles?.find((item) => item.id === preview.dataset.fileId);
    if (!file) return;
    preview.classList.add("is-loading");
    preview.setAttribute("aria-busy", "true");
    const blob = await storedFileBlob(file);
    if (!blob || !preview.isConnected) {
      preview.classList.remove("is-loading");
      preview.setAttribute("aria-busy", "false");
      return;
    }
    const mode = preview.dataset.previewMode;
    try {
      if (mode === "image") {
        const image = document.createElement("img");
        image.src = fileObjectUrl(blob);
        image.alt = file.name || "图片预览";
        image.draggable = false;
        preview.replaceChildren(image);
      } else if (mode === "html") {
        const frame = document.createElement("iframe");
        const url = fileObjectUrl(blob);
        frame.src = url;
        frame.title = `${file.name || "HTML"}内容`;
        frame.setAttribute("sandbox", "allow-forms allow-modals allow-popups allow-scripts");
        preview.replaceChildren(frame);
      } else {
        await renderRichFile(preview, blob, file, mode);
      }
      preview.classList.add("is-ready");
    } catch (error) {
      const fallback = document.createElement("div");
      fallback.className = "saved-file-render-error";
      const title = document.createElement("strong");
      title.textContent = "暂时无法直接显示这个文件";
      const detail = document.createElement("p");
      detail.textContent = error?.message || "请下载原文件后使用对应应用打开";
      fallback.append(title, detail);
      preview.replaceChildren(fallback);
      preview.classList.add("has-error");
    } finally {
      preview.classList.remove("is-loading");
      preview.setAttribute("aria-busy", "false");
    }
  }));
}

async function downloadSavedFile(file) {
  const blob = await storedFileBlob(file);
  if (!blob) return false;
  const url = fileObjectUrl(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.name || "download";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
    activeFileObjectUrls.delete(url);
  }, 1000);
  return true;
}

async function openSavedFile(file) {
  const popup = window.open("", "_blank");
  const blob = await storedFileBlob(file);
  if (!blob) {
    popup?.close();
    return false;
  }
  const url = fileObjectUrl(blob);
  if (popup) popup.location.href = url;
  else window.open(url, "_blank", "noopener,noreferrer");
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
    activeFileObjectUrls.delete(url);
  }, 60000);
  return true;
}

function localHtmlForReport(report) {
  return report.savedHtml || htmlFromIntake(
    report.savedContent,
    report.savedFiles,
  );
}

function htmlFilename(report) {
  const safeTitle = String(report.title || "report")
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return `${safeTitle || "report"}.html`;
}

function localHtmlUrl(report) {
  const html = localHtmlForReport(report);
  return html
    ? URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }))
    : "";
}

function downloadLocalHtml(report) {
  const blobUrl = localHtmlUrl(report);
  if (!blobUrl) return false;
  const anchor = document.createElement("a");
  anchor.href = blobUrl;
  anchor.download = htmlFilename(report);
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  return true;
}

function triggerDownload(blobUrl, filename) {
  const anchor = document.createElement("a");
  anchor.href = blobUrl;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
}

/*
 * 打包一份线上报告要抓几十项资源、大报告能到几十兆，必须给出可见进度和一个
 * 退出口，否则用户只会看到浏览器毫无反应。这个面板独立挂在 body 上，不进
 * render() 的模板，免得中途被整页重绘冲掉。
 */
function showArchiveProgress(title) {
  document.querySelector(".archive-progress")?.remove();
  const controller = new AbortController();
  const panel = document.createElement("div");
  panel.className = "archive-progress";
  panel.setAttribute("role", "status");
  panel.innerHTML = `
    <div class="archive-progress-body">
      <strong>正在打包单文件档案</strong>
      <span class="archive-progress-title"></span>
      <span class="archive-progress-detail">读取报告…</span>
    </div>
    <button type="button" class="archive-progress-cancel">取消</button>`;
  panel.querySelector(".archive-progress-title").textContent = title;
  const detail = panel.querySelector(".archive-progress-detail");
  panel.querySelector(".archive-progress-cancel").addEventListener("click", () => {
    controller.abort();
  });
  document.body.append(panel);
  return {
    signal: controller.signal,
    update({ resources = 0, bytes = 0, label = "" } = {}) {
      detail.textContent = resources
        ? `已打包 ${resources} 项 · ${formatBytes(bytes)}${label ? ` · ${label}` : ""}`
        : label || "读取报告…";
    },
    close() {
      panel.remove();
    },
  };
}

async function downloadReportArchive(report) {
  const progress = showArchiveProgress(report.title);
  try {
    const { html, stats } = await packReportArchive(report.url, {
      onProgress: progress.update,
      signal: progress.signal,
    });
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    triggerDownload(URL.createObjectURL(blob), archiveFilename(report.title));
    const missing = stats.skipped.length + stats.failed.length;
    showToast(
      `单文件档案已下载 · ${stats.resources} 项资源 · ${formatBytes(blob.size)}`
        + (missing ? ` · ${missing} 项过大或抓取失败，仅保留原链接` : ""),
      { duration: missing ? 5200 : 3600 },
    );
  } catch (error) {
    if (error?.name === "AbortError") {
      showToast("已取消打包");
      return;
    }
    /* 打包失败时退回原来的行为：至少让人拿到那份 index.html。 */
    showToast("打包失败，改为下载原始 HTML");
    await downloadPublishedReport(report, showToast);
  } finally {
    progress.close();
  }
}

function registeredHostedApplication(report) {
  return Boolean(report && (reportRegistry.hostedApplications || []).some((entry) =>
    entry.access === "owner-private" && entry.id === report.id && entry.url === report.url));
}

function openHostedApplication(report) {
  if (!registeredHostedApplication(report)) return false;
  rememberPersonalVisit(localStorage, report.id);
  if (!openReportInBrowser(report)) showToast("请允许浏览器打开这份工作台。");
  return true;
}

function isClairSelectHostedApplication(report) {
  return registeredHostedApplication(report)
    && report.id === "candidate-evaluator-2026-10-29"
    && report.url === "https://clair-select.pages.dev/";
}

function openClairSelectFromStudio() {
  // Open synchronously during the click so the browser can allow this tab.
  const name = "clair-select-" + (globalThis.crypto?.randomUUID?.()
    || Date.now().toString(36) + "-" + Math.random().toString(36).slice(2));
  const nextWindow = window.open("", name);
  if (!nextWindow) return false;
  nextWindow.opener = null;
  void issueClairSelectEntry().then(({ ticket, entryUrl }) => {
    if (nextWindow.closed) return;
    nextWindow.opener = null;
    nextWindow.location.replace(entryUrl + "#ticket=" + encodeURIComponent(ticket));
  }).catch((error) => {
    try { nextWindow.close(); } catch {}
    if (error?.code === "studio_session_required") {
      showToast("工作台登录已过期，请重新进入 Clair Studio。", {
        duration: 6000,
        actionLabel: "重新进入工作台",
        onAction: () => window.location.reload(),
      });
      return;
    }
    showToast(error?.message || "暂时未能打开招聘工作台，请稍后重试。", { duration: 5200 });
  });
  return true;
}

function openReportInBrowser(report) {
  const target = report.url || localHtmlUrl(report);
  if (!target) return false;
  if (isClairSelectHostedApplication(report)) return openClairSelectFromStudio();
  let studioReport = false;
  try {
    const targetUrl = new URL(target, window.location.href);
    // 站内成果页（reports/ 与 apps/）都在工作台根路径下：新标签页预置访问会话，避免二次输密码。
    const studioRoot = new URL("./", window.location.href);
    studioReport = targetUrl.origin === studioRoot.origin
      && targetUrl.pathname.startsWith(studioRoot.pathname)
      && targetUrl.pathname !== studioRoot.pathname;
  } catch {
    studioReport = false;
  }

  if (studioReport) {
    const nextWindow = window.open("", "_blank");
    if (!nextWindow) return false;
    try {
      nextWindow.sessionStorage.setItem(
        WORKSPACE_ACCESS_SESSION_KEY,
        WORKSPACE_ACCESS_SESSION_VALUE,
      );
      for (const key of REPORT_ACCESS_SESSION_KEYS) {
        const value = window.sessionStorage.getItem(key);
        if (value) nextWindow.sessionStorage.setItem(key, value);
      }
      nextWindow.opener = null;
      nextWindow.location.replace(target);
    } catch {
      nextWindow.opener = null;
      nextWindow.location.replace(target);
    }
  } else {
    window.open(target, "_blank", "noopener,noreferrer");
  }
  if (!report.url) window.setTimeout(() => URL.revokeObjectURL(target), 60000);
  return true;
}

function workbenchReaderUrl(value) {
  try {
    const target = new URL(value, window.location.href);
    const isStudioPage = target.hostname === "clairku.github.io"
      && target.pathname.startsWith("/clair-ai-studio/")
      && target.pathname !== "/clair-ai-studio/";
    if (!isStudioPage) return value;
    target.searchParams.set(WORKBENCH_EMBED_PARAMETER, "1");
    target.searchParams.set("clair-access-revision", REPORT_ACCESS_REVISION);
    const randomWords = crypto.getRandomValues(new Uint32Array(4));
    target.searchParams.set(
      "clair-reader-token",
      Array.from(randomWords, (word) => word.toString(36)).join("-"),
    );
    return target.href;
  } catch {
    return value;
  }
}

function bindReportReaderAccessBridge(report) {
  const frame = document.querySelector('.reader-frame[src]');
  if (!frame || !report?.url) return;
  let target;
  try {
    target = new URL(frame.src, window.location.href);
  } catch {
    return;
  }
  const isStudioReport = target.hostname === "clairku.github.io"
    && target.pathname.startsWith("/clair-ai-studio/")
    && target.pathname !== "/clair-ai-studio/";
  if (!isStudioReport) return;

  const credentials = {};
  try {
    for (const key of REPORT_ACCESS_SESSION_KEYS) {
      const value = window.sessionStorage.getItem(key);
      if (value) credentials[key] = value;
    }
  } catch {
    return;
  }
  if (!credentials["clair-ai-studio-report-credential-v1"]) return;

  const readerToken = target.searchParams.get("clair-reader-token");
  if (!readerToken) return;
  const grantAccess = (event) => {
    if (event.source !== frame.contentWindow
      || event.data?.type !== REPORT_ACCESS_REQUEST_MESSAGE_TYPE
      || event.data?.token !== readerToken) return;
    event.source.postMessage(
      { type: REPORT_ACCESS_MESSAGE_TYPE, token: readerToken, credentials },
      "*",
    );
    window.removeEventListener("message", grantAccess);
  };
  window.addEventListener("message", grantAccess);
}

function savedFilePreviewMarkup(report, file, compact = false) {
  const presentation = filePresentation(file);
  const format = file.format || presentation.label;
  const canHydrate = Boolean(file.storageId && ["image", "pdf", "html"].includes(presentation.preview));
  const previewMode = compact && presentation.preview === "pdf"
    ? "pdf-thumb"
    : presentation.preview;
  const previewAttributes = canHydrate
    ? `data-saved-file-preview data-report-id="${escapeHtml(report.id)}" data-file-id="${escapeHtml(file.id)}" data-preview-mode="${previewMode}"`
    : "";
  const textPreview = presentation.preview === "text" && (file.excerpt || file.content)
    ? `<pre>${escapeHtml((file.excerpt || file.content).slice(0, compact ? 280 : 8000))}</pre>`
    : "";
  return `
    <div class="saved-file-visual file-kind-${presentation.kind} ${compact ? "compact" : ""}" ${previewAttributes}>
      <span class="saved-file-format">${escapeHtml(format)}</span>
      ${textPreview || `<div class="saved-file-fallback">
        <strong>${escapeHtml(format)}</strong>
        <small>${escapeHtml(file.name || "未命名文件")}</small>
      </div>`}
    </div>`;
}

function savedFileEmbeddedMarkup(report, file, index, total) {
  const presentation = filePresentation(file);
  const format = file.format || presentation.label;
  const canHydrate = Boolean(file.storageId || file.content || file.excerpt);
  const previewAttributes = canHydrate
    ? `data-saved-file-preview data-report-id="${escapeHtml(report.id)}" data-file-id="${escapeHtml(file.id)}" data-preview-mode="${escapeHtml(presentation.preview)}"`
    : "";
  return `<article class="saved-file-embed file-kind-${presentation.kind}">
    <header class="saved-file-embed-header">
      <div class="saved-file-identity">
        <span class="saved-file-format">${escapeHtml(format)}</span>
        <div><b>${escapeHtml(file.name || "未命名文件")}</b><small>${escapeHtml(file.sizeLabel || "")} · ${index + 1}/${total}</small></div>
      </div>
      <button type="button" class="saved-file-download" data-action="download-saved-file" data-id="${escapeHtml(report.id)}" data-file-id="${escapeHtml(file.id)}">下载原文件</button>
    </header>
    <div class="saved-file-embedded-content" ${previewAttributes}>
      <div class="saved-file-loading" aria-hidden="true"><span></span><strong>正在展开 ${escapeHtml(format)} 内容</strong></div>
    </div>
  </article>`;
}

function savedFilesReaderMarkup(report) {
  const files = report.savedFiles || [];
  if (!files.length) return "";
  return `<section class="saved-file-list embedded-file-list" aria-label="档案正文">
    <div class="embedded-file-list-heading"><strong>档案正文</strong><span>${files.length} 个文件 · 已直接展开</span></div>
    ${files.map((file, index) => savedFileEmbeddedMarkup(report, file, index, files.length)).join("")}
  </section>`;
}

function relatedReportLinksMarkup(report) {
  const links = [];
  if (validUrl(report.internalReportUrl) && permissionTarget(report.internalReportUrl)?.provider === "盈米组织帐号") {
    links.push({ url: report.internalReportUrl, label: report.internalReportLabel || "本体动态报告 · 需盈米登录" });
  }
  for (const link of Array.isArray(report.relatedLinks) ? report.relatedLinks : []) {
    if (!validUrl(link?.url)) continue;
    const url = new URL(link.url);
    const isPublicReport = url.origin === "https://clairku.github.io" && url.pathname.startsWith("/clair-ai-studio/");
    const isInternalReport = url.origin === "https://ontology-dashboard.yingmi-inc.com" && /^\/r\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(url.pathname) && !url.username && !url.password && !url.search && !url.hash;
    const isPartnerFocus = ["https://clairku.github.io/yingmi-ai-partner-kit/directions/focus.html", "https://clairku.github.io/yingmi-ai-partner-kit/directions/k.html"].includes(link.url);
    if (!isPublicReport && !isInternalReport && !isPartnerFocus) continue;
    links.push({ url: link.url, label: link.label || "关联报告" });
  }
  return links.map(({ url, label }) => `<a class="report-related-link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)} ↗</a>`).join("");
}

function cardMarkup(report, archivedView = false) {
  const localSaved = !report.url &&
    (Boolean(report.savedContent) || Boolean((report.savedFiles || []).length));
  const restricted = ["org", "account"].includes(report.access);
  const accessLabel = report.access === "org"
    ? "需组织登录"
    : report.access === "account"
      ? "需账号登录"
      : "生产可访问";
  const localHtml = localHtmlForReport(report);
  const isPinned = Boolean(report.pinned);
  const accessSetting = reportAccessStatus(report);
  const accessActionLabel = accessSetting.immutable
    ? "固定密码保护，不能取消"
    : accessSetting.locked
      ? "取消独立访问密码"
      : "设置独立访问密码";
  const groupLabel = state.groups.find((group) => group.id === report.groupId)?.name || "未归类";
  const hiddenCardTags = new Set(["HTML", "手动保存", "生产"]);
  const contextualTags = [...new Set([
    groupLabel,
    workTypeName(report.workType),
    ...(report.tags || []),
  ])].filter((tag) => !hiddenCardTags.has(tag));
  const hasPreview = !restricted && initialState.reports.some((item) => item.id === report.id);
  const previewAsset = report.preview || `${report.id}.png`;
  const primarySavedFile = (report.savedFiles || [])[0];
  const coverVariant = previewCoverVariant(report.id);
  const preview = coverVariant
    ? `<img src="${coverThumbnailDataUri(report, coverVariant, {
        workTypeLabel: workTypeName(report.workType),
        groupLabel,
      })}" alt="" loading="lazy" decoding="async" draggable="false" />`
    : localHtml && report.isHtml
    ? `<iframe class="local-html-preview-frame" title="${escapeHtml(report.title)}视觉预览"
        srcdoc="${escapeHtml(localHtml)}" sandbox="allow-scripts" loading="lazy"
        tabindex="-1" aria-hidden="true"></iframe>`
    : hasPreview
    ? `<img src="./previews/${escapeHtml(previewAsset)}" alt="" loading="lazy" decoding="async" draggable="false" />`
    : localSaved && primarySavedFile
    ? savedFilePreviewMarkup(report, primarySavedFile, true)
    : `
      <div class="preview-placeholder ${restricted ? "preview-restricted" : ""}">
        <span>${restricted ? "ACCESS" : escapeHtml(report.title.slice(0, 2))}</span>
        <strong>${restricted ? accessLabel : localSaved ? "本地内容" : "预览待补充"}</strong>
      </div>`;
  return `
    <article class="report-card ${restricted ? "restricted-card" : ""} ${archivedView ? "archived-card" : ""} ${isPinned ? "is-featured" : ""} ${movingReportId === report.id ? "is-move-selected" : ""}"
      data-report-id="${escapeHtml(report.id)}" ${archivedView || catalogView === "time" ? "" : 'data-report-draggable="true"'}>
      <button class="card-main" type="button" data-action="open" data-id="${escapeHtml(report.id)}" aria-label="打开${escapeHtml(report.title)}">
        <span class="report-preview">
          ${preview}
        </span>
        <span class="report-copy">
          <strong>${escapeHtml(report.title)}</strong>
          <span class="report-tags">${contextualTags.map((tag, index) => `<span class="${index < 2 ? "report-context-tag" : ""}">${escapeHtml(tag)}</span>`).join("")}</span>
          ${restricted ? `<span class="report-access-note">${escapeHtml(accessLabel)}</span>` : ""}
        </span>
      </button>
      ${relatedReportLinksMarkup(report)}
      <div class="card-actions">
        ${archivedView
          ? `
            <button type="button" data-action="restore" data-id="${escapeHtml(report.id)}">Restore</button>
            <button type="button" data-action="delete" data-id="${escapeHtml(report.id)}">Delete permanently</button>`
          : `
            ${report.url || localHtml ? `
              <button type="button" class="studio-icon-button card-icon-action" data-action="open-browser" data-id="${escapeHtml(report.id)}"
                title="在新浏览器页面打开" aria-label="在新浏览器页面打开${escapeHtml(report.title)}">
                ${UI_ICONS.external}
              </button>` : ""}
            <button type="button" class="studio-icon-button card-icon-action" data-action="refresh-thumbnail" data-id="${escapeHtml(report.id)}" title="刷新缩图" aria-label="刷新缩图">
              ${UI_ICONS.refreshImage}
            </button>
            ${accessSetting.managed ? `
              <button type="button" class="studio-icon-button card-icon-action report-access-toggle ${accessSetting.locked ? "is-report-locked" : "is-report-public"} ${accessSetting.loaded ? "" : "is-access-loading"}"
                data-action="toggle-report-access" data-id="${escapeHtml(report.id)}"
                aria-pressed="${accessSetting.locked}" title="${accessActionLabel}" aria-label="${accessActionLabel}：${escapeHtml(report.title)}">
                ${accessSetting.locked ? UI_ICONS.lock : UI_ICONS.unlock}
              </button>` : ""}
            <button type="button" class="studio-icon-button card-icon-action" data-action="archive" data-id="${escapeHtml(report.id)}" title="归档成果" aria-label="归档成果">
              ${UI_ICONS.archive}
            </button>
            <button type="button" class="studio-icon-button card-icon-action" data-action="edit" data-id="${escapeHtml(report.id)}" title="编辑成果" aria-label="编辑成果">
              ${UI_ICONS.edit}
            </button>
            <button type="button" class="studio-icon-button feature-action" data-action="toggle-pin" data-id="${escapeHtml(report.id)}"
              title="${isPinned ? "取消精选" : "设为精选"}" aria-label="${isPinned ? "取消精选" : "设为精选"}">${UI_ICONS.star}</button>`}
      </div>
    </article>`;
}

async function updateReportAccess(report, locked, { trigger = null } = {}) {
  const button = trigger?.closest?.('[data-action="toggle-report-access"]') || null;
  if (button) {
    button.disabled = true;
    button.classList.add("is-publishing");
    button.setAttribute("aria-busy", "true");
  }
  try {
    return await publishReportAccessSetting(report, { locked });
  } finally {
    if (button?.isConnected) {
      button.disabled = false;
      button.classList.remove("is-publishing");
      button.removeAttribute("aria-busy");
    }
  }
}

function reportAccessToast(locked) {
  showToast(
    locked
      ? "已开启密码保护 · 生产环境即时生效"
      : "已取消密码保护 · 生产环境即时生效",
    { duration: 4600 },
  );
}

function modalMarkup() {
  if (!modal) return "";
  if (modal.type === "clear-archive") {
    const archivedCount = state.reports.filter((report) => report.archived).length;
    if (!archivedCount) return "";
    return `
      <div class="dialog-backdrop">
        <section class="dialog compact-dialog destructive-dialog" role="dialog" aria-modal="true"
          aria-labelledby="clear-archive-dialog-title" aria-describedby="clear-archive-dialog-description" tabindex="-1">
          <div class="dialog-title-row">
            <div>
              <span class="section-kicker">CLEAR ARCHIVE</span>
              <h2 id="clear-archive-dialog-title">清空全部归档成果？</h2>
            </div>
            <button type="button" class="studio-icon-button dialog-close-button" data-action="close-modal" title="关闭" aria-label="关闭">${UI_ICONS.close}</button>
          </div>
          <p id="clear-archive-dialog-description" class="destructive-dialog-copy">
            将永久删除归档区中的 <strong>${archivedCount} 份成果</strong>及其保存在本机的附件。此操作无法撤销，删除后也不会因刷新或升级重新出现。
          </p>
          <div class="dialog-actions">
            <button type="button" class="quiet-button" data-action="close-modal" autofocus>取消</button>
            <button type="button" class="danger-button" data-action="confirm-clear-archive">确认清空全部</button>
          </div>
        </section>
      </div>`;
  }
  if (modal.type === "delete-report") {
    const deletingReport = state.reports.find((report) => report.id === modal.reportId);
    if (!deletingReport) return "";
    return `
      <div class="dialog-backdrop">
        <section class="dialog compact-dialog destructive-dialog" role="dialog" aria-modal="true"
          aria-labelledby="delete-report-dialog-title" aria-describedby="delete-report-dialog-description" tabindex="-1">
          <div class="dialog-title-row">
            <div>
              <span class="section-kicker">PERMANENT DELETE</span>
              <h2 id="delete-report-dialog-title">永久删除这份成果？</h2>
            </div>
            <button type="button" class="studio-icon-button dialog-close-button" data-action="close-modal" title="关闭" aria-label="关闭">${UI_ICONS.close}</button>
          </div>
          <p id="delete-report-dialog-description" class="destructive-dialog-copy">
            将永久删除“<strong>${escapeHtml(deletingReport.title)}</strong>”。此操作完成后无法从归档区恢复。
          </p>
          <div class="dialog-actions">
            <button type="button" class="quiet-button" data-action="close-modal" autofocus>Cancel</button>
            <button type="button" class="danger-button" data-action="confirm-delete" data-id="${escapeHtml(deletingReport.id)}">Delete permanently</button>
          </div>
        </section>
      </div>`;
  }
  if (modal.type === "group") {
    const editingGroup = modal.mode === "edit"
      ? state.groups.find((group) => group.id === modal.groupId)
      : null;
    return `
      <div class="dialog-backdrop">
        <form class="dialog compact-dialog" id="group-form" role="dialog" aria-modal="true"
          aria-labelledby="group-dialog-title" tabindex="-1">
          <div class="dialog-title-row">
            <div>
              <span class="section-kicker">WORK TOPIC / GROUP</span>
              <h2 id="group-dialog-title">${editingGroup ? "编辑工作主题" : "新建工作主题"}</h2>
            </div>
            <button type="button" class="studio-icon-button dialog-close-button" data-action="close-modal" title="关闭" aria-label="关闭">${UI_ICONS.close}</button>
          </div>
          <label>主题 / 分组名称
            <input name="name" value="${escapeHtml(editingGroup?.name || "")}" placeholder="例如：AI 产品、投研报告" maxlength="60" required autofocus />
          </label>
          <label>主题说明
            <input name="description" value="${escapeHtml(editingGroup?.description || "")}" placeholder="这个主题主要收纳什么" maxlength="80" />
          </label>
          <div class="dialog-actions">
            <button type="button" class="quiet-button" data-action="close-modal">Cancel</button>
            <button type="submit" class="primary-button">${editingGroup ? "Save changes" : "Create topic"}</button>
          </div>
        </form>
      </div>`;
  }

  const editing = modal.mode === "edit"
    ? state.reports.find((report) => report.id === modal.reportId)
    : null;
  const groupId = editing?.groupId || modal.groupId || state.groups[0]?.id || "";
  const selectedTags = parseTags((editing?.tags || []).join("、"))
    .filter((tag) => !["HTML", "手动保存", "生产"].includes(tag));
  return `
    <div class="dialog-backdrop">
      <form class="dialog" id="report-form" role="dialog" aria-modal="true"
        aria-labelledby="report-dialog-title" tabindex="-1">
        <div class="dialog-title-row">
          <div>
            <span class="section-kicker">${editing ? "EDIT REPORT" : "NEW REPORT"}</span>
            <h2 id="report-dialog-title">${editing ? "编辑服务报告" : "新增服务报告"}</h2>
          </div>
          <button type="button" class="studio-icon-button dialog-close-button" data-action="close-modal" title="关闭" aria-label="关闭">${UI_ICONS.close}</button>
        </div>
        <label>网站地址
          <div class="url-input-row">
            <input name="url" type="url" value="${escapeHtml(editing?.url || "")}" placeholder="https://..." ${!editing || editing.url ? "required" : ""} autofocus />
            <button type="button" class="detect-button" data-action="detect-title">Detect title</button>
          </div>
          <small class="field-hint">${editing ? "修改网址后可重新识别" : "保存时会自动识别网页标题"}</small>
        </label>
        <label>报告标题
          <input name="title" value="${escapeHtml(editing?.title || "")}" placeholder="保存时自动识别，也可手动输入" maxlength="180" />
        </label>
        <label>放入分组
          <select name="groupId">
            ${state.groups.map((group) => `<option value="${escapeHtml(group.id)}" ${group.id === groupId ? "selected" : ""}>${escapeHtml(group.name)}</option>`).join("")}
          </select>
        </label>
        <label>工作类型
          <select name="workType">
            ${WORK_TYPES.map((type) => `<option value="${escapeHtml(type.id)}" ${type.id === (editing?.workType || "product-planning") ? "selected" : ""}>${escapeHtml(type.name)}</option>`).join("")}
          </select>
        </label>
        <fieldset class="report-tag-field">
          <legend>关键标签</legend>
          <input type="hidden" name="tags" value="${escapeHtml(selectedTags.join("、"))}" />
          <div class="report-tag-picker" aria-label="选择关键标签">
            ${availableReportTags().map((tag) => `<button type="button" class="${selectedTags.includes(tag) ? "selected" : ""}"
              data-report-tag="${escapeHtml(tag)}" aria-pressed="${selectedTags.includes(tag)}">${escapeHtml(tag)}</button>`).join("")}
            <button type="button" class="add-report-tag" data-add-report-tag aria-label="新增标签" title="新增标签">＋</button>
          </div>
          <div class="new-report-tag-row" hidden>
            <input type="text" data-new-report-tag maxlength="20" placeholder="输入新的标签名称" />
            <button type="button" data-confirm-report-tag>添加</button>
          </div>
          <small class="field-hint">选择已有标签，或点＋新增；最多 8 个</small>
        </fieldset>
        <div class="dialog-actions">
          <button type="button" class="quiet-button" data-action="close-modal">Cancel</button>
          <button type="submit" class="primary-button">Save</button>
        </div>
      </form>
    </div>`;
}

function readerMarkup(report) {
  if (isEditingReport(report.id)) return reportEditorMarkup(report, escapeHtml);
  const localSaved = !report.url &&
    (Boolean(report.savedContent) || Boolean((report.savedFiles || []).length));
  const restricted = ["org", "account"].includes(report.access);
  const accessLabel = report.loginProvider || permissionTarget(report.url)?.provider ||
    (report.access === "org" ? "组织帐号" : "站点帐号");
  const localHtml = report.savedHtml || htmlFromIntake(
    report.savedContent,
    report.savedFiles,
  );
  const editAction = localHtml
    ? "edit-local-document"
    : report.url
    ? restricted
      ? "edit"
      : "edit-document"
    : "";
  const readerBody = localHtml
    ? `
      <div class="reader-frame-wrap">
        <iframe class="reader-frame" title="${escapeHtml(report.title)}"
          srcdoc="${escapeHtml(localHtml)}"
          sandbox="allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-scripts"></iframe>
      </div>`
    : localSaved
    ? `
      <div class="saved-material-wrap">
        <article class="saved-material-card">
          <span class="section-kicker">LOCAL FILE · INLINE READER</span>
          <h1>${escapeHtml(report.title)}</h1>
          ${report.savedContent
            ? `<div class="saved-material-content">${escapeHtml(report.savedContent).replaceAll("\n", "<br />")}</div>`
            : ""}
          ${savedFilesReaderMarkup(report)}
          <p class="saved-material-note">档案正文已在本页直接展开；原文件仍完整保存在当前浏览器的专用文件库，不会上传到 GitHub Pages。</p>
        </article>
      </div>`
    : restricted
    ? `
      <div class="login-handoff-wrap">
        <section class="login-handoff-card" aria-labelledby="login-handoff-title">
          <div class="login-handoff-icon" aria-hidden="true">↗</div>
          <span class="section-kicker">${report.access === "org" ? "ORGANIZATION SIGN-IN" : "ACCOUNT SIGN-IN"}</span>
          <h1 id="login-handoff-title">请在新窗口完成登录</h1>
          <p>该页面需要${accessLabel}验证。登录页受浏览器安全策略保护，不能嵌入工作台，因此这里不再显示空白页面。</p>
          <ol class="login-handoff-steps">
            <li><span>1</span><div><strong>打开登录页</strong><small>点击下方按钮，会进入浏览器顶层新窗口。</small></div></li>
            <li><span>2</span><div><strong>手动完成验证</strong><small>使用你的${accessLabel}登录，验证码与授权只在原网站处理。</small></div></li>
            <li><span>3</span><div><strong>继续查看报告</strong><small>登录成功后留在新窗口阅读，工作台仍保留在当前页。</small></div></li>
          </ol>
          <div class="login-handoff-actions">
            <a class="primary-button" href="${escapeHtml(report.url)}" target="_blank" rel="noreferrer">打开${escapeHtml(accessLabel)}登录页 ↗</a>
            <button class="quiet-button" type="button" data-action="back">Back</button>
          </div>
          <p class="login-handoff-domain">${escapeHtml(domainOf(report.url))}</p>
        </section>
      </div>`
    : `
      <div class="reader-frame-wrap">
        <iframe class="reader-frame" title="${escapeHtml(report.title)}" src="${escapeHtml(workbenchReaderUrl(report.url))}"
          sandbox="allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-scripts allow-downloads"></iframe>
      </div>`;
  return `
    <main class="reader-shell compact-reader-shell">
      <header class="reader-header compact-reader-header">
        <button class="reader-icon-button back-button" type="button" data-action="back"
          aria-label="返回工作台" title="返回工作台">${readerActionIcon("back")}</button>
        <div class="reader-title">
          <strong>${escapeHtml(report.title)}</strong>
          <span>${localSaved ? "本地保存" : escapeHtml(domainOf(report.url))}</span>
        </div>
        <div class="reader-actions compact-reader-actions" aria-label="报告操作">
          ${editAction ? `
            <button class="reader-icon-button" type="button" data-action="${editAction}"
              data-id="${escapeHtml(report.id)}" aria-label="编辑" title="编辑">
              ${readerActionIcon("edit")}
            </button>` : ""}
          ${report.url && report.access === "production" ? `
            <button class="reader-icon-button" type="button" data-action="copy-production-url"
              data-id="${escapeHtml(report.id)}" aria-label="复制生产 URL" title="复制生产 URL">
              ${readerActionIcon("copy")}
            </button>` : ""}
          ${!restricted && (report.url || localHtml) ? `
            <button class="reader-icon-button" type="button" data-action="download-report"
              data-id="${escapeHtml(report.id)}" aria-label="下载单文件 HTML 档案"
              title="下载单文件 HTML 档案（含图片、样式、数据）">
              ${readerActionIcon("download")}
            </button>` : ""}
          ${report.url || localHtml ? `
            <button class="reader-icon-button" type="button" data-action="open-browser"
              data-id="${escapeHtml(report.id)}"
              aria-label="${restricted ? `打开${escapeHtml(accessLabel)}登录页` : "在浏览器打开"}"
              title="${restricted ? `打开${escapeHtml(accessLabel)}登录页` : "在浏览器打开"}">
              ${readerActionIcon("external")}
            </button>` : ""}
        </div>
      </header>
      ${readerBody}
      ${modalMarkup()}
    </main>`;
}

function studioTopbarMarkup(archiveCount) {
  return `
    <header class="topbar">
      <div class="studio-header-inner">
      <button class="brand topbar-home" type="button" data-action="scroll-top"
        aria-label="Back to top" title="Back to top">
        <div class="brand-mark small">C</div>
        <div><strong>Clair's Studio</strong></div>
      </button>
      ${archiveView ? '<button class="studio-header-back" type="button" data-action="show-catalog">← 返回工作台</button>' : ""}
      </div>
    </header>`;
}

function archiveMarkup() {
  const archivedReports = state.reports
    .filter((report) => report.archived)
    .filter((report) => reportArchiveMatchesQuery(report, query, {
      group: state.groups.find((group) => group.id === report.groupId),
      workTypeName: workTypeName(report.workType),
    }))
    .sort((a, b) => new Date(b.archivedAt || 0) - new Date(a.archivedAt || 0));
  const archiveCount = state.reports.filter((report) => report.archived).length;
  return `
    <main class="app-shell archive-shell unified-studio-shell">
      ${studioTopbarMarkup(archiveCount)}
      <section class="workspace archive-workspace">
        <div class="archive-hero">
          <div>
            <span class="eyebrow">SAFE ARCHIVE · REVERSIBLE</span>
            <h1>先收起来，<br />随时找回来。</h1>
            <p>归档只会让报告离开主目录，不会删除内容。预览、主题和原始入口都会保留，也可以随时恢复。</p>
          </div>
          <div class="archive-total">
            <strong>${archiveCount}</strong>
            <span>份已归档</span>
            ${archiveCount ? '<button type="button" class="archive-clear-button" data-action="clear-archive">清空全部</button>' : ""}
          </div>
        </div>
        <label class="search archive-search">
          <span aria-hidden="true">⌕</span>
          <input id="search-input" value="${escapeHtml(query)}"
            placeholder="搜索归档标题、来源或网址" aria-label="搜索归档" />
          ${query ? `<button type="button" class="studio-icon-button search-clear-button" data-action="clear-search" title="清除搜索" aria-label="清除搜索">${UI_ICONS.close}</button>` : ""}
        </label>
        ${archivedReports.length ? `
          <section class="archive-results">
            <div class="archive-heading">
              <div><h2>${query ? "搜索结果" : "归档内容"}</h2><p>按最近归档时间排列</p></div>
              <span>${archivedReports.length} 份</span>
            </div>
            <div class="archive-grid">${archivedReports.map((report) => cardMarkup(report, true)).join("")}</div>
          </section>` : `
          <section class="archive-empty">
            <span>ARCHIVE</span>
            <h2>${query ? "没有找到相关归档" : "归档区还是空的"}</h2>
            <p>${query ? "换个关键词，或返回查看全部归档内容。" : "在主目录的报告卡片上选择“归档”，内容就会安全收纳在这里。"}</p>
            <button class="quiet-button" type="button" data-action="${query ? "clear-search" : "show-catalog"}">${query ? "Clear search" : "Back to library"}</button>
          </section>`}
        <div class="archive-safety-note">
          <strong>不会自动删除</strong>
          <span>只有在归档区主动选择“永久删除”，报告才会从当前浏览器清单移除。</span>
        </div>
      </section>
      <footer><span>CLAIR'S STUDIO</span><span>Safe archive</span></footer>
      ${modalMarkup()}
    </main>`;
}

function bucketReorderMarkup(bucket, buckets) {
  if (!["topic", "type", "tag"].includes(bucket.kind)) return "";
  const ordered = buckets.filter((item) => item.kind === bucket.kind);
  const index = ordered.findIndex((item) => item.id === bucket.id);
  if (index < 0) return "";
  const atStart = index === 0;
  const atEnd = index === ordered.length - 1;
  const button = (direction, label, icon, disabled) => `
    <button type="button" class="studio-icon-button group-order-button" data-action="move-group"
      data-id="${escapeHtml(bucket.id)}" data-bucket-kind="${escapeHtml(bucket.kind)}" data-direction="${direction}"
      title="${label}" aria-label="${label}" ${disabled ? "disabled" : ""}>${icon}</button>`;
  return [
    button("top", "置顶", UI_ICONS.top, atStart),
    button("up", "上移", UI_ICONS.up, atStart),
    button("down", "下移", UI_ICONS.down, atEnd),
    button("bottom", "置底", UI_ICONS.bottom, atEnd),
  ].join("");
}

function workbenchMarkup() {
  if (archiveView) return archiveMarkup();
  const normalized = normalizeSearchText(query);
  const activeReports = state.reports.filter((report) => !report.archived);
  const allSearchHits = normalized
    ? buildSearchHits(activeReports, normalized)
    : [];
  const visibleSearchHits = searchDimensionFilters.size
    ? allSearchHits.filter((hit) => hit.dimensions.some((dimension) =>
        searchDimensionFilters.has(dimension)))
    : allSearchHits;
  const featuredReports = orderReports(
    activeReports.filter((report) => report.pinned),
    "featured",
    "featured",
    (a, b) => reportModifiedTime(b) - reportModifiedTime(a),
  );
  const featuredBucket = {
    id: "featured",
    name: "精选成果",
    kind: "featured",
    accent: "violet",
    reports: featuredReports,
  };
  const archiveCount = state.reports.filter((report) => report.archived).length;
  const productionCount = activeReports.filter((report) => report.access === "production").length;
  const restrictedCount = activeReports.filter((report) => report.access !== "production").length;
  const catalogBuckets = classificationBuckets(activeReports, "");
  const navBuckets = catalogView === "topic" && featuredReports.length
    ? [featuredBucket, ...catalogBuckets]
    : catalogBuckets;
  const timeReports = catalogView === "time" ? catalogBuckets[0]?.reports || [] : [];
  const visibleBuckets = normalized
    ? []
    : (catalogView === "topic" && featuredReports.length ? [featuredBucket, ...catalogBuckets] : catalogBuckets)
      .filter((bucket) =>
        bucket.reports.length ||
        movingReportId ||
        catalogView === "topic");
  const viewName = catalogView === "type"
    ? "工作类型"
    : catalogView === "tag"
      ? "关键标签"
      : catalogView === "time"
        ? "新增时间"
        : "工作主题";
  return `
    <main class="app-shell unified-studio-shell">
      ${studioTopbarMarkup(archiveCount)}
      <section class="workspace">
        ${taskWorkspaceMarkup(escapeHtml)}
        <div class="results-toolbar unified-results-toolbar">
          <h2 class="sr-only">Clair's Studio 成果库</h2>
          <div class="results-toolbar-side ${normalized ? "has-search-results" : ""}">
            <label class="search results-search">
              <span aria-hidden="true">⌕</span>
              <input id="search-input" type="search" value="${escapeHtml(query)}"
                placeholder="Rediscover your work" aria-label="找到一个成果"
                autocomplete="off" spellcheck="false" enterkeyhint="search" />
              ${query ? `<button type="button" class="studio-icon-button search-clear-button" data-action="clear-search" title="清除搜索" aria-label="清除搜索">${UI_ICONS.close}</button>` : ""}
            </label>
            ${normalized
              ? searchDimensionControlsMarkup(allSearchHits, visibleSearchHits.length)
              : `<div class="studio-summary compact-summary" aria-label="成果统计">
                  <strong>${activeReports.length}</strong><span>成果</span>
                  <i></i>
                  <strong>${state.groups.length}</strong><span>主题</span>
                  <i></i>
                  <strong>${productionCount}</strong><span>直达</span>
                </div>`}
          </div>
        </div>
        <section class="groups-section">
          ${movingReportId ? `
            <div class="move-mode-banner" role="status">
              <div><strong>正在整理报告</strong><span>选择目标${currentBucketLabel()}的“移到这里”，或直接拖动卡片。</span></div>
              <button type="button" data-action="cancel-move">Cancel</button>
            </div>` : ""}
          ${normalized || visibleBuckets.length ? `
            <div class="library-layout">
              <nav class="topic-nav" aria-label="报告${viewName}">
                <div class="library-nav-controls">
                  <div class="library-view-switcher" role="tablist" aria-label="成果分类方式">
                    <button type="button" role="tab" aria-selected="${catalogView === "topic"}" class="${catalogView === "topic" ? "active" : ""}" data-action="set-view" data-id="topic">Topic</button>
                    <button type="button" role="tab" aria-selected="${catalogView === "type"}" class="${catalogView === "type" ? "active" : ""}" data-action="set-view" data-id="type">Type</button>
                    <button type="button" role="tab" aria-selected="${catalogView === "tag"}" class="${catalogView === "tag" ? "active" : ""}" data-action="set-view" data-id="tag">Tag</button>
                    <button type="button" role="tab" aria-selected="${catalogView === "time"}" class="${catalogView === "time" ? "active" : ""}" data-action="set-view" data-id="time">Time</button>
                  </div>
                  <button class="studio-icon-button add-topic-icon" type="button" data-action="add-group"
                    aria-label="Add topic" title="Add topic">${UI_ICONS.plus}</button>
                </div>
                <a href="#studio-shortcuts" data-nav-bucket-kind="shortcuts" data-nav-bucket-id="shortcuts"
                  data-bucket-reorderable="false" draggable="false">常用入口<span>${PERSONAL_AREAS.length}</span></a>
                ${catalogView === "time" ? `
                  <div class="library-time-order" aria-label="时间排序">
                    <span>${reportTimeSort === "modified" ? "Modified" : "Created"}</span>
                    <button type="button" data-action="toggle-time-sort"
                      title="切换为按${reportTimeSort === "modified" ? "创建" : "修改"}时间排序"
                      aria-label="切换为按${reportTimeSort === "modified" ? "创建" : "修改"}时间倒序">
                      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 3v9m0 0L2 10m2 2 2-2M12 13V4m0 0-2 2m2-2 2 2"></path></svg>
                    </button>
                  </div>
                  <div class="library-time-titles" aria-label="按${reportTimeSort === "modified" ? "修改" : "创建"}时间排列的成果">
                    ${timeReports.map((report) => `
                      <button type="button" class="library-time-report-link" data-action="open"
                        data-id="${escapeHtml(report.id)}" title="打开${escapeHtml(report.title)}"
                        aria-label="打开成果：${escapeHtml(report.title)}">${escapeHtml(report.title)}</button>`).join("")}
                  </div>` : navBuckets.map((bucket) => `
                  <a href="#" data-nav-bucket-kind="${escapeHtml(bucket.kind)}"
                    data-nav-bucket-id="${escapeHtml(bucket.id)}"
                    data-bucket-reorderable="${["topic", "type", "tag"].includes(bucket.kind)}"
                    draggable="false" title="${["topic", "type", "tag"].includes(bucket.kind) ? "长按拖动调整顺序：" : ""}${escapeHtml(bucket.name)}">
                    ${escapeHtml(bucket.name)}<span>${bucket.reports.length}</span>
                  </a>`).join("")}
                <span class="library-nav-spacer" aria-hidden="true"></span>
                <button class="library-nav-utility" type="button" data-action="show-archive">
                  <span aria-hidden="true">⌑</span>
                  <strong>Archive</strong>
                  ${archiveCount ? `<em>${archiveCount}</em>` : ""}
                </button>
              </nav>
              <div class="board catalog-view-${catalogView}">
              ${normalized ? "" : personalLaunchpadMarkup({ reports:state.reports, escapeHtml })}
              ${normalized ? `
                <section class="search-results-panel">
                  <header class="search-results-header">
                    <div><span>SEARCH RESULTS</span><h2>“${escapeHtml(query.trim())}”</h2></div>
                    ${visibleSearchHits.length ? "<p>按最高匹配优先级归类 · 长按卡片可拖到左侧分类</p>" : ""}
                  </header>
                  ${visibleSearchHits.length
                    ? searchPriorityGroupsMarkup(visibleSearchHits)
                    : allSearchHits.length
                      ? `<div class="no-results search-no-results">
                          <strong>当前匹配维度下没有成果</strong>
                          <span>可增加其他匹配维度，或查看全部搜索结果。</span>
                          <button type="button" data-action="reset-search-dimensions">查看全部</button>
                        </div>`
                      : `<div class="no-results search-no-results">
                          <strong>没有找到“${escapeHtml(query.trim())}”</strong>
                          <span>可搜索标题、分类、标签与成果正文</span>
                          <button type="button" data-action="clear-search">Clear search</button>
                        </div>`}
                </section>` : visibleBuckets.map((bucket) => `
                <section class="group-column topic-section bucket-${escapeHtml(bucket.kind)} accent-${escapeHtml(bucket.accent || "blue")}"
                  data-bucket-kind="${escapeHtml(bucket.kind)}"
                  data-bucket-id="${escapeHtml(bucket.id)}"
                  data-group-id="${escapeHtml(bucket.id)}">
                  <header class="group-header">
                    <div class="group-heading-area">
                      <div class="group-heading-copy">
                        <div><h2>${escapeHtml(bucket.name)}</h2></div>
                        <span class="count">${bucket.reports.length} 份</span>
                      </div>
                      ${bucket.kind === "topic" ? `<div class="group-primary-actions" aria-label="分组快捷操作">
                        <button type="button" class="studio-icon-button" data-action="add-to-group" data-id="${escapeHtml(bucket.id)}" title="新增成果" aria-label="新增成果">${UI_ICONS.plus}</button>
                        <button type="button" class="studio-icon-button" data-action="rename-group" data-id="${escapeHtml(bucket.id)}" title="编辑分组" aria-label="编辑分组">${UI_ICONS.edit}</button>
                      </div>` : ""}
                    </div>
                    <div class="group-menu" aria-label="分组排序操作">
                      ${movingReportId && bucket.kind !== "time" ? `<button class="move-here-button" type="button" data-action="move-here" data-id="${escapeHtml(bucket.id)}" data-bucket-kind="${escapeHtml(bucket.kind)}">Move here</button>` : ""}
                      ${bucketReorderMarkup(bucket, catalogBuckets)}
                      ${bucket.kind === "topic" ? `<button type="button" class="studio-icon-button group-delete-button" data-action="delete-group" data-id="${escapeHtml(bucket.id)}" title="删除分组" aria-label="删除分组">${UI_ICONS.minus}</button>` : ""}
                    </div>
                  </header>
                  <div class="group-cards">
                    ${bucket.reports.length
                      ? bucket.reports.map((report) => cardMarkup(report)).join("")
                      : bucket.kind === "topic"
                        ? `<button class="empty-topic-drop" type="button" data-action="add-to-group" data-id="${escapeHtml(bucket.id)}">
                            <strong>Drop reports here</strong>
                            <span>or add the first report</span>
                          </button>`
                        : `<div class="empty-topic-drop passive-drop"><strong>拖报告到这里</strong></div>`}
                  </div>
                </section>`).join("")}
              </div>
            </div>` : `
            <div class="no-results">
              <strong>没有找到“${escapeHtml(query.trim())}”</strong>
              <span>可搜索标题、标签、来源、任务类型或主题</span>
              <button type="button" data-action="clear-search">Clear search</button>
            </div>`}
          <div class="catalog-note">
            <span>${restrictedCount} 份报告需要组织或账号登录${archiveCount ? ` · ${archiveCount} 份已安全归档` : ""}</span>
            <div><span>分类调整仅保存在当前浏览器</span></div>
          </div>
        </section>
      </section>
      <footer><span>CLAIR'S STUDIO</span><span>Private workspace</span></footer>
      ${modalMarkup()}
    </main>`;
}

function render() {
  const app = document.getElementById("app");
  const report = readerId && state.reports.find((item) => item.id === readerId);
  revokeFileObjectUrls();
  app.innerHTML = report ? readerMarkup(report) : workbenchMarkup();
  bindAppModal();
  bindApp();
  if (report) bindReportReaderAccessBridge(report);
  bindTaskCenter({
    render: () => renderAtCurrentScroll(() => document.querySelector(".prompt-composer")),
    showToast,
    saveToLibrary: saveIntakeToLibrary,
  });
  hydrateSavedFilePreviews();
}

async function detectTitle(form) {
  const urlInput = form.elements.url;
  const titleInput = form.elements.title;
  const button = form.querySelector('[data-action="detect-title"]');
  const hint = form.querySelector(".field-hint");
  const url = urlInput.value.trim();
  if (!validUrl(url)) {
    hint.textContent = "请输入完整的 http 或 https 网址";
    return "";
  }
  button.disabled = true;
  button.innerHTML = '<span class="mini-spinner"></span>';
  hint.textContent = "正在读取网页标题…";
  try {
    const { title } = await fetchPageMetadata(url);
    if (!title) throw new Error("read failed");
    titleInput.value = title;
    hint.textContent = "已识别网页标题";
    return titleInput.value;
  } catch {
    const fallback = domainOf(url);
    titleInput.value ||= fallback;
    hint.textContent = "网页暂时无法读取，已用域名作为标题，你可以手动修改";
    return titleInput.value;
  } finally {
    button.disabled = false;
    button.textContent = "Detect title";
  }
}

function bindReportDragging() {
  const board = document.querySelector(".board");
  if (!board || board.dataset.appDraggingBound === "true") return;
  board.dataset.appDraggingBound = "true";
  let session = null;

  const clearTargetClasses = () => {
    document.querySelectorAll(".report-card, .group-column, .topic-nav a").forEach((element) => {
      element.classList.remove(
        "is-nav-drop-target",
      );
    });
  };

  const targetKey = (target) => target
    ? [target.bucketKind, target.bucketId, target.targetReportId, Number(target.placeAfter), Number(target.nav)].join("|")
    : "";

  const createPreview = () => {
    const rect = session.sourceCard.getBoundingClientRect();
    const preview = session.sourceCard.cloneNode(true);
    preview.removeAttribute("id");
    preview.className = "report-card report-drag-preview";
    preview.style.width = `${rect.width}px`;
    preview.style.height = `${rect.height}px`;
    preview.querySelectorAll("button, [role='button'], iframe").forEach((node) => {
      node.removeAttribute("data-action");
      node.setAttribute("tabindex", "-1");
    });
    document.body.append(preview);
    session.previewWidth = rect.width;
    session.previewHeight = rect.height;
    session.previewOffsetX = Math.max(18, Math.min(rect.width - 18, session.startX - rect.left));
    session.previewOffsetY = Math.max(18, Math.min(rect.height - 18, session.startY - rect.top));
    return preview;
  };

  const positionPreview = () => {
    if (!session?.preview) return;
    const maxX = Math.max(8, window.innerWidth - session.previewWidth - 8);
    const maxY = Math.max(8, window.innerHeight - session.previewHeight - 8);
    const left = Math.max(8, Math.min(maxX, session.x - session.previewOffsetX));
    const top = Math.max(8, Math.min(maxY, session.y - session.previewOffsetY));
    session.preview.style.transform = `translate3d(${left}px, ${top}px, 0)`;
  };

  const scheduleDragUpdate = () => {
    if (!session?.active || session.updateFrame) return;
    session.updateFrame = requestAnimationFrame(() => {
      if (!session?.active) return;
      session.updateFrame = 0;
      positionPreview();
      updateDropTarget();
    });
  };

  const placePlaceholder = (container, targetCard = null, placeAfter = false) => {
    if (!container || !session?.placeholder) return;
    if (!targetCard || targetCard.parentElement !== container) {
      container.append(session.placeholder);
      return;
    }
    container.insertBefore(session.placeholder, placeAfter ? targetCard.nextSibling : targetCard);
  };

  const readDropTarget = () => {
    const hovered = document.elementFromPoint(session.x, session.y);
    if (hovered?.closest(".report-card-placeholder")) return session.target;
    const navItem = hovered?.closest(".topic-nav a[data-nav-bucket-id]");
    if (navItem && navItem.dataset.navBucketKind !== "shortcuts") {
      return {
        bucketKind: navItem.dataset.navBucketKind,
        bucketId: navItem.dataset.navBucketId,
        targetReportId: "",
        placeAfter: false,
        nav: true,
        element: navItem,
      };
    }
    const targetCard = hovered?.closest(".report-card:not(.report-card-placeholder):not(.report-drag-preview)");
    const targetColumn = hovered?.closest(".group-column");
    if (targetCard && targetCard !== session.sourceCard) {
      const column = targetCard.closest(".group-column");
      if (!column || column.dataset.bucketKind === "time") return null;
      const rect = targetCard.getBoundingClientRect();
      const placeAfter = session.y > rect.bottom - rect.height * 0.22 || (
        session.y >= rect.top + rect.height * 0.22 &&
        session.y <= rect.bottom - rect.height * 0.22 &&
        session.x > rect.left + rect.width / 2
      );
      return {
        bucketKind: column.dataset.bucketKind || catalogView,
        bucketId: column.dataset.bucketId || "",
        targetReportId: targetCard.dataset.reportId || "",
        placeAfter,
        nav: false,
        element: targetCard,
        container: column.querySelector(".group-cards"),
      };
    }
    if (targetColumn && !["time", "shortcuts"].includes(targetColumn.dataset.bucketKind)) {
      return {
        bucketKind: targetColumn.dataset.bucketKind || catalogView,
        bucketId: targetColumn.dataset.bucketId || "",
        targetReportId: "",
        placeAfter: false,
        nav: false,
        element: targetColumn,
        container: targetColumn.querySelector(".group-cards"),
      };
    }
    return null;
  };

  const applyDropTarget = (nextTarget) => {
    if (!session || targetKey(nextTarget) === targetKey(session.target)) return;
    clearTargetClasses();
    session.target = nextTarget;
    dragDropTarget = nextTarget;
    if (!nextTarget) return;
    if (nextTarget.nav) {
      nextTarget.element.classList.add("is-nav-drop-target");
      return;
    }
    if (nextTarget.targetReportId) {
      placePlaceholder(nextTarget.container, nextTarget.element, nextTarget.placeAfter);
      return;
    }
    placePlaceholder(nextTarget.container);
  };

  const updateDropTarget = () => {
    if (!session?.active) return;
    applyDropTarget(readDropTarget());
  };

  const edgeVelocity = () => {
    const topBoundary = Math.min(window.innerHeight * 0.34, contentStartOffset() + 72);
    const bottomBoundary = window.innerHeight - 72;
    if (session.y < topBoundary) {
      const ratio = Math.min(1, (topBoundary - session.y) / 84);
      return -Math.max(1, Math.round(12 * ratio * ratio));
    }
    if (session.y > bottomBoundary) {
      const ratio = Math.min(1, (session.y - bottomBoundary) / 84);
      return Math.max(1, Math.round(12 * ratio * ratio));
    }
    return 0;
  };

  const runAutoScroll = () => {
    if (!session?.active) return;
    const velocity = edgeVelocity();
    if (velocity) {
      const before = window.scrollY;
      window.scrollBy(0, velocity);
      if (window.scrollY !== before) updateDropTarget();
    }
    session.autoScrollFrame = requestAnimationFrame(runAutoScroll);
  };

  const activateSession = () => {
    if (!session || session.active) return;
    clearTimeout(session.holdTimer);
    session.sourceCard.setPointerCapture?.(session.pointerId);
    session.active = true;
    draggingId = session.reportId;
    session.preview = createPreview();
    session.placeholder = document.createElement("div");
    session.placeholder.className = "report-card report-card-placeholder";
    session.placeholder.innerHTML = "<span>放在这里</span>";
    session.placeholder.style.minHeight = `${session.sourceCard.getBoundingClientRect().height}px`;
    session.sourceCard.before(session.placeholder);
    session.sourceCard.classList.add("is-dragging");
    document.body.classList.add("report-drag-session");
    positionPreview();
    updateDropTarget();
    session.autoScrollFrame = requestAnimationFrame(runAutoScroll);
  };

  const cleanupSession = () => {
    if (!session) return;
    clearTimeout(session.holdTimer);
    if (session.autoScrollFrame) cancelAnimationFrame(session.autoScrollFrame);
    if (session.updateFrame) cancelAnimationFrame(session.updateFrame);
    session.preview?.remove();
    session.placeholder?.remove();
    session.sourceCard.classList.remove("is-dragging");
    document.body.classList.remove("report-drag-session");
    clearTargetClasses();
    draggingId = "";
    dragDropTarget = null;
  };

  const finishSession = () => {
    if (!session) return;
    const finished = session;
    const target = finished.active ? finished.target : null;
    const sourceId = finished.reportId;
    if (finished.active) {
      suppressReportOpenId = sourceId;
      suppressReportOpenUntil = Date.now() + 500;
    }
    cleanupSession();
    session = null;
    if (!target?.bucketId || target.bucketKind === "time") return;
    const beforeState = clone(state);
    const beforeOrder = clone(reportOrder);
    const moved = assignReportToBucket(
      sourceId,
      target.bucketKind,
      target.bucketId,
      target.targetReportId || "",
      Boolean(target.placeAfter),
    );
    if (!moved) return;
    renderAtCurrentScroll(() => reportElement(sourceId));
    if (target.nav) {
      scheduleElementAlignment(() => bucketElement(target.bucketKind, target.bucketId));
    }
    const message = target.bucketKind === "featured"
        ? "已加入精选成果"
        : target.bucketKind === "tag"
          ? "已添加目标标签"
          : target.bucketKind === "type"
            ? "工作类型已更新"
            : target.targetReportId
              ? "报告顺序已更新"
              : "已移入新主题";
    showUndoToast(message, () => {
      state = beforeState;
      reportOrder = beforeOrder;
      saveState();
      saveReportOrder();
      renderAtCurrentScroll(() => reportElement(sourceId));
    });
  };

  board.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || event.target.closest(".card-actions, .report-related-link")) return;
    const sourceCard = event.target.closest('.report-card[data-report-draggable="true"]');
    if (!sourceCard?.closest(".group-column, .search-results-panel")) return;
    if (event.pointerType === "mouse") event.preventDefault();
    session = {
      pointerId: event.pointerId,
      reportId: sourceCard.dataset.reportId,
      sourceCard,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      active: false,
      target: null,
      preview: null,
      placeholder: null,
      autoScrollFrame: 0,
      updateFrame: 0,
      holdTimer: 0,
    };
    session.holdTimer = window.setTimeout(() => activateSession(), 240);
  });

  board.addEventListener("pointermove", (event) => {
    if (!session || event.pointerId !== session.pointerId) return;
    session.x = event.clientX;
    session.y = event.clientY;
    if (!session.active && Math.hypot(session.x - session.startX, session.y - session.startY) >= 8) {
      activateSession();
    }
    if (!session.active) return;
    event.preventDefault();
    scheduleDragUpdate();
  });

  board.addEventListener("pointerup", (event) => {
    if (!session || event.pointerId !== session.pointerId) return;
    finishSession();
  });
  board.addEventListener("pointercancel", () => {
    cleanupSession();
    session = null;
  });
}

function bindBucketDragging() {
  const nav = document.querySelector(".topic-nav");
  if (!nav || nav.dataset.bucketDraggingBound === "true" || catalogView === "time") return;
  nav.dataset.bucketDraggingBound = "true";
  let session = null;

  const reorderableLinks = () => [...nav.querySelectorAll('a[data-bucket-reorderable="true"]')];
  const clearDropTarget = () => {
    reorderableLinks().forEach((link) => link.classList.remove(
      "is-bucket-drop-before",
      "is-bucket-drop-after",
    ));
  };
  const positionPreview = () => {
    if (!session?.preview) return;
    const maxX = Math.max(8, window.innerWidth - session.previewWidth - 8);
    const maxY = Math.max(8, window.innerHeight - session.previewHeight - 8);
    const left = Math.max(8, Math.min(maxX, session.x - session.previewOffsetX));
    const top = Math.max(8, Math.min(maxY, session.y - session.previewOffsetY));
    session.preview.style.transform = `translate3d(${left}px, ${top}px, 0)`;
  };
  const updateDropTarget = () => {
    if (!session?.active) return;
    const candidates = reorderableLinks().filter((link) => link !== session.sourceLink);
    if (!candidates.length) return;
    const vertical = getComputedStyle(nav).flexDirection === "column";
    const coordinate = vertical ? session.y : session.x;
    let target = candidates[candidates.length - 1];
    let placeAfter = true;
    for (const candidate of candidates) {
      const rect = candidate.getBoundingClientRect();
      const midpoint = vertical ? rect.top + rect.height / 2 : rect.left + rect.width / 2;
      if (coordinate < midpoint) {
        target = candidate;
        placeAfter = false;
        break;
      }
    }
    clearDropTarget();
    target.classList.add(placeAfter ? "is-bucket-drop-after" : "is-bucket-drop-before");
    target.parentElement.insertBefore(
      session.placeholder,
      placeAfter ? target.nextSibling : target,
    );
    session.targetId = target.dataset.navBucketId;
    session.placeAfter = placeAfter;
  };
  const activateSession = () => {
    if (!session || session.active) return;
    session.active = true;
    session.sourceLink.setPointerCapture?.(session.pointerId);
    const rect = session.sourceLink.getBoundingClientRect();
    session.previewWidth = rect.width;
    session.previewHeight = rect.height;
    session.previewOffsetX = Math.max(10, Math.min(rect.width - 10, session.startX - rect.left));
    session.previewOffsetY = Math.max(10, Math.min(rect.height - 10, session.startY - rect.top));
    session.preview = session.sourceLink.cloneNode(true);
    session.preview.removeAttribute("href");
    session.preview.className = "bucket-drag-preview";
    session.preview.style.width = `${rect.width}px`;
    session.preview.style.height = `${rect.height}px`;
    session.placeholder = document.createElement("span");
    session.placeholder.className = "bucket-nav-placeholder";
    session.placeholder.style.width = `${rect.width}px`;
    session.placeholder.style.height = `${rect.height}px`;
    session.sourceLink.before(session.placeholder);
    session.sourceLink.classList.add("is-bucket-dragging");
    document.body.append(session.preview);
    document.body.classList.add("bucket-drag-session");
    positionPreview();
    updateDropTarget();
  };
  const cleanupSession = () => {
    if (!session) return;
    clearTimeout(session.holdTimer);
    session.preview?.remove();
    session.placeholder?.remove();
    session.sourceLink.classList.remove("is-bucket-dragging");
    document.body.classList.remove("bucket-drag-session");
    clearDropTarget();
  };
  const finishSession = () => {
    if (!session) return;
    const finished = session;
    const wasActive = finished.active;
    const wasScrolling = finished.scrolling;
    const beforeGroups = clone(state.groups);
    const beforeOrder = clone(bucketOrder);
    const navScrollLeft = nav.scrollLeft;
    cleanupSession();
    session = null;
    if (wasScrolling) {
      suppressBucketNavigationUntil = Date.now() + 300;
      return;
    }
    if (!wasActive) return;
    suppressBucketNavigationUntil = Date.now() + 600;
    const moved = moveBucketToTarget(
      finished.sourceId,
      finished.targetId,
      finished.placeAfter,
      finished.kind,
    );
    if (!moved) return;
    renderAtCurrentScroll();
    requestAnimationFrame(() => {
      const nextNav = document.querySelector(".topic-nav");
      if (nextNav) nextNav.scrollLeft = navScrollLeft;
    });
    showUndoToast("分类顺序已更新", () => {
      state.groups = beforeGroups;
      bucketOrder = beforeOrder;
      saveState();
      saveBucketOrder();
      renderAtCurrentScroll();
    });
  };

  nav.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const sourceLink = event.target.closest('a[data-bucket-reorderable="true"]');
    if (!sourceLink || !nav.contains(sourceLink)) return;
    session = {
      pointerId: event.pointerId,
      sourceId: sourceLink.dataset.navBucketId,
      kind: sourceLink.dataset.navBucketKind,
      sourceLink,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      active: false,
      scrolling: false,
      horizontal: getComputedStyle(nav).flexDirection !== "column",
      startScrollLeft: nav.scrollLeft,
      targetId: "",
      placeAfter: false,
      preview: null,
      placeholder: null,
      holdTimer: 0,
    };
    session.holdTimer = window.setTimeout(() => activateSession(), 280);
  });
  nav.addEventListener("pointermove", (event) => {
    if (!session || event.pointerId !== session.pointerId) return;
    session.x = event.clientX;
    session.y = event.clientY;
    if (session.scrolling) {
      event.preventDefault();
      nav.scrollLeft = session.startScrollLeft - (session.x - session.startX);
      return;
    }
    if (!session.active && Math.hypot(session.x - session.startX, session.y - session.startY) >= 8) {
      const deltaX = session.x - session.startX;
      const deltaY = session.y - session.startY;
      if (session.horizontal && Math.abs(deltaX) > Math.abs(deltaY)) {
        clearTimeout(session.holdTimer);
        session.scrolling = true;
        event.preventDefault();
        nav.scrollLeft = session.startScrollLeft - deltaX;
        return;
      }
      cleanupSession();
      session = null;
      return;
    }
    if (!session.active) return;
    event.preventDefault();
    positionPreview();
    updateDropTarget();
  });
  nav.addEventListener("pointerup", (event) => {
    if (!session || event.pointerId !== session.pointerId) return;
    finishSession();
  });
  nav.addEventListener("pointercancel", () => {
    cleanupSession();
    session = null;
  });
  nav.addEventListener("contextmenu", (event) => {
    if (session?.active && event.target.closest('a[data-bucket-reorderable="true"]')) {
      event.preventDefault();
    }
  });
}

function bindApp() {
  const searchInput = document.getElementById("search-input");
  if (searchInput && searchInput.dataset.appSearchBound !== "true") {
    searchInput.dataset.appSearchBound = "true";
    let searchCompositionActive = false;
    const commitSearchInput = ({
      value = "",
      selectionStart = 0,
      selectionEnd = 0,
      viewportSnapshot = null,
    } = {}) => {
      if (searchInputCommitTimer) window.clearTimeout(searchInputCommitTimer);
      searchInputCommitTimer = 0;
      pendingSearchViewportSnapshot = null;
      const nextQuery = value;
      if (nextQuery === query) return;
      if (!normalizeSearchText(query) || !normalizeSearchText(nextQuery)) {
        searchDimensionFilters.clear();
      }
      query = nextQuery;
      renderSearchAtCurrentScroll(null, viewportSnapshot);
      const nextInput = document.getElementById("search-input");
      nextInput?.focus({ preventScroll: true });
      nextInput?.setSelectionRange(selectionStart, selectionEnd);
    };
    const inputSnapshot = (input) => ({
      value: input?.value || "",
      selectionStart: input?.selectionStart ?? 0,
      selectionEnd: input?.selectionEnd ?? input?.selectionStart ?? 0,
      viewportSnapshot: pendingSearchViewportSnapshot,
    });
    const scheduleSearchInput = (input) => {
      const snapshot = inputSnapshot(input);
      pendingSearchViewportSnapshot = null;
      if (snapshot.viewportSnapshot) {
        restoreViewportSnapshot(snapshot.viewportSnapshot);
      }
      if (searchInputCommitTimer) window.clearTimeout(searchInputCommitTimer);
      searchInputCommitTimer = window.setTimeout(() => {
        searchInputCommitTimer = 0;
        commitSearchInput(snapshot);
      }, SEARCH_INPUT_DEBOUNCE_MS);
    };
    searchInput.addEventListener("compositionstart", () => {
      searchCompositionActive = true;
      pendingSearchViewportSnapshot = captureViewportSnapshot(
        document.querySelector(".results-toolbar"),
      );
    });
    searchInput.addEventListener("compositionend", (event) => {
      searchCompositionActive = false;
      commitSearchInput(inputSnapshot(event.currentTarget));
    });
    searchInput.addEventListener("beforeinput", () => {
      if (!pendingSearchViewportSnapshot) {
        pendingSearchViewportSnapshot = captureViewportSnapshot(
          document.querySelector(".results-toolbar"),
        );
      }
    });
    searchInput.addEventListener("input", (event) => {
      // 注音、拼音等输入法组合输入期间不能重绘，否则候选字会被逐键拆开。
      if (event.isComposing || searchCompositionActive) return;
      scheduleSearchInput(event.currentTarget);
    });
    searchInput.addEventListener("search", (event) => commitSearchInput(inputSnapshot(event.currentTarget)));
    searchInput.addEventListener("keydown", (event) => {
      const key = event.key.toLowerCase();
      const modifiesValue = event.key === "Backspace"
        || event.key === "Delete"
        || event.key === "Enter"
        || (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey)
        || ((event.metaKey || event.ctrlKey) && ["v", "x"].includes(key));
      if (modifiesValue && !pendingSearchViewportSnapshot) {
        pendingSearchViewportSnapshot = captureViewportSnapshot(
          document.querySelector(".results-toolbar"),
        );
      }
      if (event.key === "Enter" && event.currentTarget.value !== query) {
        event.preventDefault();
        commitSearchInput(inputSnapshot(event.currentTarget));
        return;
      }
      if (event.key !== "Escape" || (!query && !event.currentTarget.value)) return;
      event.preventDefault();
      if (searchInputCommitTimer) window.clearTimeout(searchInputCommitTimer);
      searchInputCommitTimer = 0;
      query = "";
      event.currentTarget.value = "";
      searchDimensionFilters.clear();
      renderSearchAtCurrentScroll();
      document.getElementById("search-input")?.focus({ preventScroll: true });
    });
  }

  document.querySelectorAll("[data-action]").forEach((element) => {
    if (element.dataset.appActionBound === "true") return;
    element.dataset.appActionBound = "true";
    element.addEventListener("click", async (event) => {
      const action = event.currentTarget.dataset.action;
      const itemId = event.currentTarget.dataset.id;
      const actionCard = event.currentTarget.closest(".report-card");
      if (searchInputCommitTimer) window.clearTimeout(searchInputCommitTimer);
      searchInputCommitTimer = 0;
      if (action === "scroll-top") {
        scrollPageTop("smooth");
      } else if (action === "open") {
        if (itemId === suppressReportOpenId && Date.now() < suppressReportOpenUntil) return;
        if (openHostedApplication(state.reports.find((report) => report.id === itemId))) return;
        catalogViewportSnapshot = captureViewportSnapshot(actionCard || reportElement(itemId));
        readerId = itemId;
        rememberPersonalVisit(localStorage, itemId);
        render();
        scrollPageTop();
      } else if (action === "preview-saved-file" || action === "download-saved-file") {
        const report = state.reports.find((item) => item.id === itemId);
        const file = report?.savedFiles?.find((item) => item.id === event.currentTarget.dataset.fileId);
        if (!file) return;
        const completed = action === "preview-saved-file"
          ? await openSavedFile(file)
          : await downloadSavedFile(file);
        if (!completed) showToast("原文件未找到，请重新上传后保存");
      } else if (action === "edit-document") {
        const report = state.reports.find((item) => item.id === itemId);
        if (!report || report.access !== "production") return;
        beginReportEditing(report, { render, showToast });
      } else if (action === "edit-local-document") {
        const report = state.reports.find((item) => item.id === itemId);
        if (!report || !localHtmlForReport(report)) return;
        beginReportEditing(report, {
          render,
          showToast,
          saveLocal: async (html) => {
            const previousHtml = report.savedHtml;
            report.savedHtml = html;
            report.isHtml = true;
            report.tags = inferTags(report, report.workType);
            touchReport(report);
            try {
              saveState();
            } catch {
              report.savedHtml = previousHtml;
              throw new Error("修改后的 HTML 超过当前浏览器可保存容量，请先下载备份");
            }
          },
        });
      } else if (action === "download-report") {
        const report = state.reports.find((item) => item.id === itemId);
        if (!report) return;
        if (localHtmlForReport(report)) {
          if (downloadLocalHtml(report)) showToast("HTML 已下载");
        } else if (report.url) {
          await downloadReportArchive(report);
        }
      } else if (action === "share-report" || action === "copy-production-url") {
        const report = state.reports.find((item) => item.id === itemId);
        if (report?.url) {
          await sharePublishedReport(report, (message) => {
            showToast(
              message === "报告链接已复制" ? "生产 URL 已复制" : message,
            );
          });
        }
      } else if (action === "open-browser") {
        const report = state.reports.find((item) => item.id === itemId);
        if (!report) return;
        rememberPersonalVisit(localStorage, itemId);
        if (!openReportInBrowser(report)) showToast("浏览器未能打开该报告");
      } else if (action === "toggle-report-access") {
        const report = state.reports.find((item) => item.id === itemId);
        if (!report) return;
        try {
          if (!reportAccessStatus(report).loaded) await loadReportAccessConfig({ force: true });
          const accessSetting = reportAccessStatus(report);
          if (!accessSetting.managed) {
            showToast("这份成果不在当前生产站点，无法统一设置密码");
            return;
          }
          if (accessSetting.immutable) {
            showToast("这份成果包含加密数据，已固定开启密码保护");
            return;
          }
          const locked = !accessSetting.locked;
          const snapshot = captureViewportSnapshot(actionCard || reportElement(itemId));
          await updateReportAccess(report, locked, { trigger: event.currentTarget });
          renderWorkbenchWithViewportSnapshot(snapshot);
          reportAccessToast(locked);
        } catch (error) {
          showToast(error?.message || "访问设置切换失败", { duration: 5200 });
        }
      } else if (action === "back") {
        readerId = "";
        modal = null;
        renderWithViewportSnapshot(catalogViewportSnapshot || { scrollY: 0 });
        catalogViewportSnapshot = null;
      } else if (action === "clear-search") {
        if (searchInputCommitTimer) window.clearTimeout(searchInputCommitTimer);
        searchInputCommitTimer = 0;
        query = "";
        const liveSearchInput = document.getElementById("search-input");
        if (liveSearchInput) liveSearchInput.value = "";
        searchDimensionFilters.clear();
        renderSearchAtCurrentScroll();
        document.getElementById("search-input")?.focus({ preventScroll: true });
      } else if (action === "toggle-search-dimension") {
        if (itemId === "all") {
          searchDimensionFilters.clear();
        } else if (SEARCH_DIMENSIONS.some((dimension) => dimension.id === itemId)) {
          if (searchDimensionFilters.has(itemId)) searchDimensionFilters.delete(itemId);
          else searchDimensionFilters.add(itemId);
        }
        renderSearchAtCurrentScroll(() => document.querySelector(".search-toolbar-dimensions"));
        requestAnimationFrame(() => {
          document.querySelector(`[data-action="toggle-search-dimension"][data-id="${CSS.escape(itemId)}"]`)
            ?.focus({ preventScroll: true });
        });
      } else if (action === "reset-search-dimensions") {
        searchDimensionFilters.clear();
        renderSearchAtCurrentScroll(() => document.querySelector(".search-toolbar-dimensions"));
        requestAnimationFrame(() => {
          document.querySelector('[data-action="toggle-search-dimension"][data-id="all"]')
            ?.focus({ preventScroll: true });
        });
      } else if (action === "set-view") {
        if (!["topic", "type", "tag", "time"].includes(itemId)) return;
        const stableScroll = { scrollY: window.scrollY, identity: null, viewportTop: null };
        catalogView = itemId;
        movingReportId = "";
        localStorage.setItem(VIEW_KEY, catalogView);
        if (normalizeSearchText(query)) renderSearchAtCurrentScroll();
        else renderWithViewportSnapshot(stableScroll);
        requestAnimationFrame(() => {
          document.querySelector(`[data-action="set-view"][data-id="${CSS.escape(itemId)}"]`)
            ?.focus({ preventScroll: true });
        });
      } else if (action === "toggle-time-sort") {
        reportTimeSort = reportTimeSort === "created" ? "modified" : "created";
        localStorage.setItem(TIME_SORT_KEY, reportTimeSort);
        if (normalizeSearchText(query)) renderSearchAtCurrentScroll();
        else renderAtCurrentScroll();
      } else if (action === "cancel-move") {
        movingReportId = "";
        renderAtCurrentScroll();
      } else if (action === "move-here") {
        const bucketKind = event.currentTarget.dataset.bucketKind || catalogView;
        const beforeState = clone(state);
        const beforeOrder = clone(reportOrder);
        if (movingReportId && assignReportToBucket(movingReportId, bucketKind, itemId)) {
          const movedReportId = movingReportId;
          movingReportId = "";
          renderAtCurrentScroll(() => reportElement(movedReportId));
          showUndoToast(
            bucketKind === "tag" ? "已添加目标标签" : `报告已移入目标${currentBucketLabel()}`,
            () => {
              state = beforeState;
              reportOrder = beforeOrder;
              saveState();
              saveReportOrder();
              renderAtCurrentScroll(() => reportElement(movedReportId));
            },
          );
        }
      } else if (action === "show-archive") {
        archiveView = true;
        query = "";
        searchDimensionFilters.clear();
        readerId = "";
        render();
        scrollPageTop();
      } else if (action === "show-catalog" || action === "show-personal-home") {
        archiveView = false;
        query = "";
        searchDimensionFilters.clear();
        readerId = "";
        render();
        scrollPageTop();
      } else if (action === "add-report") {
        openAppModal(
          { type: "report", mode: "create", groupId: state.groups[0]?.id },
          captureViewportSnapshot(document.querySelector(".results-toolbar")),
          event.currentTarget,
        );
      } else if (action === "add-to-group") {
        openAppModal(
          { type: "report", mode: "create", groupId: itemId },
          captureViewportSnapshot(bucketElement("topic", itemId)),
          event.currentTarget,
        );
      } else if (action === "edit") {
        openAppModal(
          { type: "report", mode: "edit", reportId: itemId },
          captureViewportSnapshot(actionCard || reportElement(itemId)),
          event.currentTarget,
        );
      } else if (action === "toggle-pin") {
        const report = state.reports.find((item) => item.id === itemId);
        if (!report) return;
        const beforeReport = clone(report);
        const removingVisibleFeaturedCard = report.pinned
          && actionCard?.closest('[data-bucket-kind="featured"]');
        const snapshot = removingVisibleFeaturedCard
          ? adjacentReportSnapshot(itemId, actionCard)
          : captureViewportSnapshot(actionCard || reportElement(itemId));
        report.pinned = !report.pinned;
        touchReport(report);
        saveState();
        if (normalizeSearchText(query)) renderWorkbenchWithViewportSnapshot(snapshot);
        else renderWithViewportSnapshot(snapshot);
        const message = report.pinned ? "已加入精选成果" : "已移出精选成果";
        showUndoToast(message, () => {
          const current = state.reports.find((item) => item.id === itemId);
          if (!current) return;
          Object.assign(current, beforeReport);
          current.archived = Boolean(beforeReport.archived);
          current.archivedAt = beforeReport.archivedAt || "";
          saveState();
          if (normalizeSearchText(query)) {
            renderSearchAtCurrentScroll(() => reportElement(itemId));
          } else {
            renderAtCurrentScroll(() => reportElement(itemId));
          }
        });
      } else if (action === "close-modal") {
        closeAppModal();
      } else if (action === "detect-title") {
        await detectTitle(event.currentTarget.closest("form"));
      } else if (action === "refresh-thumbnail") {
        const report = state.reports.find((item) => item.id === itemId);
        if (!report) return;
        const beforeVariant = previewCoverVariant(report.id);
        const nextVariant = (beforeVariant + 1) % (COVER_VARIANT_COUNT + 1);
        const snapshot = captureViewportSnapshot(actionCard || reportElement(itemId));
        setPreviewCoverVariant(report.id, nextVariant);
        if (normalizeSearchText(query)) renderWorkbenchWithViewportSnapshot(snapshot);
        else renderWithViewportSnapshot(snapshot);
        if (nextVariant === CONTENT_COVER_VARIANT) {
          ensureCoverContentProfile(report, { localHtml: localHtmlForReport(report) })
            .then((upgraded) => {
              if (!upgraded || previewCoverVariant(report.id) !== CONTENT_COVER_VARIANT) return;
              const card = reportElement(report.id);
              const image = card?.querySelector(".report-preview img");
              if (!image) return;
              image.src = coverThumbnailDataUri(report, CONTENT_COVER_VARIANT, {
                workTypeLabel: workTypeName(report.workType),
                groupLabel: state.groups.find((group) => group.id === report.groupId)?.name || "",
              });
            });
        }
        const message = nextVariant
          ? `已换上「${COVER_VARIANT_NAMES[nextVariant - 1]}」缩图（${nextVariant}/${COVER_VARIANT_COUNT}），再点试下一款`
          : "已恢复原始缩图";
        showUndoToast(message, () => {
          setPreviewCoverVariant(report.id, beforeVariant);
          if (normalizeSearchText(query)) {
            renderSearchAtCurrentScroll(() => reportElement(itemId));
          } else {
            renderAtCurrentScroll(() => reportElement(itemId));
          }
        });
      } else if (action === "archive") {
        const report = state.reports.find((item) => item.id === itemId);
        if (!report) return;
        const beforeReport = clone(report);
        const snapshot = adjacentReportSnapshot(itemId, actionCard);
        report.archived = true;
        report.archivedAt = new Date().toISOString();
        commitReportDisposition(report, "archived", report.archivedAt);
        try {
          saveState();
        } catch {
          // The small independent ledger is already durable even when the
          // legacy all-in-one state is too large for localStorage.
        }
        if (normalizeSearchText(query)) renderWorkbenchWithViewportSnapshot(snapshot);
        else renderWithViewportSnapshot(snapshot);
        showUndoToast("已归档，可随时恢复", () => {
          const current = state.reports.find((item) => item.id === itemId);
          if (!current) return;
          Object.assign(current, beforeReport);
          current.archived = Boolean(beforeReport.archived);
          current.archivedAt = beforeReport.archivedAt || "";
          commitReportDisposition(current, beforeReport.archived ? "archived" : "active");
          try { saveState(); } catch { /* ledger already saved */ }
          if (normalizeSearchText(query)) {
            renderSearchAtCurrentScroll(() => reportElement(itemId));
          } else {
            renderAtCurrentScroll(() => reportElement(itemId));
          }
        });
      } else if (action === "restore") {
        const report = state.reports.find((item) => item.id === itemId);
        if (!report) return;
        const beforeReport = clone(report);
        const snapshot = adjacentReportSnapshot(itemId);
        report.archived = false;
        report.archivedAt = "";
        commitReportDisposition(report, "active");
        try { saveState(); } catch { /* ledger already saved */ }
        renderWithViewportSnapshot(snapshot);
        showUndoToast("报告已恢复到原主题", () => {
          const current = state.reports.find((item) => item.id === itemId);
          if (!current) return;
          Object.assign(current, beforeReport);
          commitReportDisposition(current, "archived");
          try { saveState(); } catch { /* ledger already saved */ }
          renderAtCurrentScroll(() => reportElement(itemId));
        });
      } else if (action === "delete") {
        const report = state.reports.find((item) => item.id === itemId);
        if (!report?.archived) return;
        openAppModal(
          { type: "delete-report", reportId: itemId },
          adjacentReportSnapshot(itemId),
          event.currentTarget,
        );
      } else if (action === "clear-archive") {
        if (!state.reports.some((report) => report.archived)) return;
        openAppModal(
          { type: "clear-archive" },
          captureViewportSnapshot(document.querySelector(".archive-hero")),
          event.currentTarget,
        );
      } else if (action === "confirm-delete") {
        const report = state.reports.find((item) => item.id === itemId);
        if (!report?.archived || modal?.type !== "delete-report") return;
        commitReportDisposition(report, "deleted");
        state.reports = state.reports.filter((item) => item.id !== itemId);
        if (readerId === itemId) readerId = "";
        try { saveState(); } catch { /* deletion tombstone already saved */ }
        await deleteStoredFilesForReport(itemId);
        closeAppModal({ fallbackSelector: ".archive-grid, .archive-search" });
        showToast(`已永久删除“${report.title}”`);
      } else if (action === "confirm-clear-archive") {
        if (modal?.type !== "clear-archive") return;
        const archivedReports = state.reports.filter((report) => report.archived);
        if (!archivedReports.length) return;
        const archivedIds = archivedReports.map((report) => report.id);
        commitReportDispositions(archivedReports, "deleted");
        if (archivedIds.includes(readerId)) readerId = "";
        query = "";
        try { saveState(); } catch { /* deletion tombstones already saved */ }
        await Promise.all(archivedIds.map((reportId) => deleteStoredFilesForReport(reportId)));
        closeAppModal({ fallbackSelector: ".archive-search, .archive-hero" });
        showToast(`已永久删除 ${archivedReports.length} 份归档成果`);
      } else if (action === "add-group") {
        openAppModal(
          { type: "group", mode: "create" },
          captureViewportSnapshot(document.querySelector(".results-toolbar")),
          event.currentTarget,
        );
      } else if (action === "rename-group") {
        const group = state.groups.find((item) => item.id === itemId);
        if (group) {
          openAppModal(
            { type: "group", mode: "edit", groupId: itemId },
            captureViewportSnapshot(bucketElement("topic", itemId)),
            event.currentTarget,
          );
        }
      } else if (action === "move-group") {
        const bucketKind = event.currentTarget.dataset.bucketKind;
        const direction = event.currentTarget.dataset.direction;
        const snapshot = captureViewportSnapshot(bucketElement(bucketKind, itemId));
        if (moveBucketByCommand(itemId, direction, bucketKind)) {
          renderWithViewportSnapshot(snapshot);
          requestAnimationFrame(() => {
            document.querySelector(
              `[data-action="move-group"][data-id="${CSS.escape(itemId)}"][data-direction="${CSS.escape(direction)}"]`,
            )?.focus({ preventScroll: true });
          });
          showToast("分组顺序已更新");
        }
      } else if (action === "delete-group") {
        const group = state.groups.find((item) => item.id === itemId);
        const fallbackGroup = state.groups.find((item) => item.id !== itemId);
        if (group && !fallbackGroup) {
          showToast("请先新增另一个分组，再删除当前分组");
        } else if (group && confirm(`删除“${group.name}”？其中的报告会移到“${fallbackGroup.name}”。`)) {
          const snapshot = adjacentBucketSnapshot("topic", itemId);
          state.reports.forEach((report) => {
            if (report.groupId === itemId) report.groupId = fallbackGroup.id;
          });
          state.groups = state.groups.filter((item) => item.id !== itemId);
          saveState();
          renderWithViewportSnapshot(snapshot);
          showToast(`分组已删除，报告已移到“${fallbackGroup.name}”`);
        }
      }
    });
  });

  const topbar = document.querySelector(".topbar");
  if (topbar && topbar.dataset.appTopbarBound !== "true") {
    topbar.dataset.appTopbarBound = "true";
    topbar.addEventListener("click", (event) => {
      if (event.target.closest("button, a")) return;
      scrollPageTop("smooth");
    });
  }

  document.querySelectorAll(".topic-nav a[data-nav-bucket-id]")
    .forEach((link) => {
      if (link.dataset.appNavBound === "true") return;
      link.dataset.appNavBound = "true";
      link.addEventListener("click", (event) => {
        event.preventDefault();
        if (Date.now() < suppressBucketNavigationUntil) return;
        const bucketKind = link.dataset.navBucketKind;
        const bucketId = link.dataset.navBucketId;
        if (searchInputCommitTimer) window.clearTimeout(searchInputCommitTimer);
        searchInputCommitTimer = 0;
        const liveSearchInput = document.getElementById("search-input");
        if (query || liveSearchInput?.value) {
          query = "";
          if (liveSearchInput) liveSearchInput.value = "";
          renderSearchAtCurrentScroll();
          scheduleElementAlignment(() => bucketElement(bucketKind, bucketId));
          return;
        }
        scrollElementToStart(bucketElement(bucketKind, bucketId));
      });
    });

  bindBucketDragging();
  bindReportDragging();

  // Kept inert during the transition from the original per-card drag listeners.
  document.querySelectorAll(".legacy-report-drag-handle").forEach((handle) => {
    let pointerStart = null;
    let pointerMoved = false;
    let dragPreview = null;
    let autoScrollFrame = 0;
    let lastPointerY = 0;

    const clearAutoScroll = () => {
      if (!autoScrollFrame) return;
      cancelAnimationFrame(autoScrollFrame);
      autoScrollFrame = 0;
    };

    const runAutoScroll = () => {
      if (!draggingId) return clearAutoScroll();
      const edge = Math.min(110, window.innerHeight * 0.18);
      const distance = lastPointerY < edge
        ? lastPointerY - edge
        : lastPointerY > window.innerHeight - edge
          ? lastPointerY - (window.innerHeight - edge)
          : 0;
      if (!distance) return clearAutoScroll();
      const speed = Math.sign(distance) * Math.min(24, 5 + Math.abs(distance) * 0.2);
      window.scrollBy(0, speed);
      autoScrollFrame = requestAnimationFrame(runAutoScroll);
    };

    const showDragPreview = (event) => {
      const sourceCard = handle.closest(".report-card");
      if (!sourceCard) return;
      if (!dragPreview) {
        const rect = sourceCard.getBoundingClientRect();
        dragPreview = sourceCard.cloneNode(true);
        dragPreview.className = "report-card report-drag-preview";
        dragPreview.style.width = `${rect.width}px`;
        dragPreview.style.height = `${rect.height}px`;
        dragPreview.querySelectorAll("button, [role='button']").forEach((node) => {
          node.removeAttribute("data-action");
          node.setAttribute("tabindex", "-1");
        });
        document.body.append(dragPreview);
      }
      dragPreview.style.transform = `translate3d(${event.clientX + 16}px, ${event.clientY + 16}px, 0)`;
    };

    const clearReportDropTarget = () => {
      dragDropTarget = null;
      dragPlaceholder?.remove();
      dragPlaceholder = null;
      document.querySelectorAll(".report-card, .group-column, .topic-nav a")
        .forEach((element) => element.classList.remove(
          "is-card-drop-target",
          "is-card-drop-before",
          "is-card-drop-after",
          "is-drop-ready",
          "is-nav-drop-target",
        ));
    };

    const ensurePlaceholder = (container, targetCard, placeAfter) => {
      if (!container) return;
      if (!dragPlaceholder) {
        dragPlaceholder = document.createElement("div");
        dragPlaceholder.className = "report-card report-card-placeholder";
        dragPlaceholder.innerHTML = "<span>放在这里</span>";
        const sourceHeight = handle.closest(".report-card")?.getBoundingClientRect().height;
        if (sourceHeight) dragPlaceholder.style.minHeight = `${sourceHeight}px`;
      }
      if (!targetCard || targetCard.parentElement !== container) {
        container.append(dragPlaceholder);
        return;
      }
      container.insertBefore(dragPlaceholder, placeAfter ? targetCard.nextSibling : targetCard);
    };

    const updateDropTarget = (event) => {
      const hovered = document.elementFromPoint(event.clientX, event.clientY);
      const navItem = hovered?.closest(".topic-nav a[data-nav-bucket-id]");
      clearReportDropTarget();
      if (navItem && navItem.dataset.navBucketKind !== "shortcuts") {
        navItem.classList.add("is-nav-drop-target");
        dragDropTarget = {
          bucketKind: navItem.dataset.navBucketKind,
          bucketId: navItem.dataset.navBucketId,
          targetReportId: "",
          placeAfter: false,
          nav: true,
        };
        return;
      }
      const sourceCard = handle.closest(".report-card");
      const targetCard = hovered?.closest(".report-card:not(.report-card-placeholder)");
      const targetColumn = hovered?.closest(".group-column");
      if (targetCard && targetCard !== sourceCard) {
        const column = targetCard.closest(".group-column");
        const rect = targetCard.getBoundingClientRect();
        const placeAfter = event.clientY > rect.top + rect.height / 2;
        targetCard.classList.add("is-card-drop-target", placeAfter ? "is-card-drop-after" : "is-card-drop-before");
        ensurePlaceholder(column?.querySelector(".group-cards"), targetCard, placeAfter);
        dragDropTarget = {
          bucketKind: column?.dataset.bucketKind || catalogView,
          bucketId: column?.dataset.bucketId || "",
          targetReportId: targetCard.dataset.reportId || "",
          placeAfter,
          nav: false,
        };
        return;
      }
      if (targetColumn && !["time", "shortcuts"].includes(targetColumn.dataset.bucketKind)) {
        targetColumn.classList.add("is-drop-ready");
        ensurePlaceholder(targetColumn.querySelector(".group-cards"), null, false);
        dragDropTarget = {
          bucketKind: targetColumn.dataset.bucketKind || catalogView,
          bucketId: targetColumn.dataset.bucketId || "",
          targetReportId: "",
          placeAfter: false,
          nav: false,
        };
      }
    };

    const clearReportPointerDrag = () => {
      draggingId = "";
      pointerStart = null;
      pointerMoved = false;
      clearAutoScroll();
      dragPreview?.remove();
      dragPreview = null;
      clearReportDropTarget();
      handle.closest(".report-card")?.classList.remove("is-dragging");
    };
    handle.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      draggingId = handle.dataset.reportDragId;
      pointerStart = { x: event.clientX, y: event.clientY };
      pointerMoved = false;
      handle.setPointerCapture?.(event.pointerId);
      handle.closest(".report-card")?.classList.add("is-dragging");
    });
    handle.addEventListener("pointermove", (event) => {
      if (!draggingId) return;
      if (
        pointerStart &&
        Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) < 7
      ) return;
      pointerMoved = true;
      lastPointerY = event.clientY;
      showDragPreview(event);
      updateDropTarget(event);
      if (!autoScrollFrame) autoScrollFrame = requestAnimationFrame(runAutoScroll);
    });
    handle.addEventListener("pointerup", (event) => {
      if (!draggingId) return;
      const sourceId = draggingId;
      if (!pointerMoved) {
        movingReportId = sourceId;
        clearReportPointerDrag();
        renderAtCurrentScroll(() => reportElement(sourceId));
        showToast(`请选择目标${currentBucketLabel()}`);
        return;
      }
      const target = dragDropTarget;
      const targetReportId = target?.targetReportId || "";
      const targetBucketId = target?.bucketId || "";
      const targetBucketKind = target?.bucketKind || catalogView;
      const moved = targetBucketId && targetBucketKind !== "time"
        ? assignReportToBucket(
            sourceId,
            targetBucketKind,
            targetBucketId,
            targetReportId,
            Boolean(target?.placeAfter),
          )
        : false;
      clearReportPointerDrag();
      if (moved) {
        renderAtCurrentScroll(() => reportElement(sourceId));
        requestAnimationFrame(() => {
          const bucketSelector = `.group-column[data-bucket-kind="${CSS.escape(targetBucketKind)}"][data-bucket-id="${CSS.escape(targetBucketId)}"]`;
          const movedCard = document.querySelector(`${bucketSelector} .report-card[data-report-id="${CSS.escape(sourceId)}"]`)
            || document.querySelector(`.search-results-cards .report-card[data-report-id="${CSS.escape(sourceId)}"]`);
          scrollElementToStart(movedCard);
          movedCard?.classList.add("is-drop-landed");
          window.setTimeout(() => movedCard?.classList.remove("is-drop-landed"), 900);
        });
        showToast(
          targetBucketKind === "featured"
            ? "已加入精选成果"
            : targetBucketKind === "tag"
            ? "已添加目标标签"
            : targetBucketKind === "type"
              ? "工作类型已更新"
              : targetReportId
                ? "报告顺序已更新"
                : "已移入新主题",
        );
      }
    });
    handle.addEventListener("pointercancel", clearReportPointerDrag);
  });

  const groupForm = document.getElementById("group-form");
  groupForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = new FormData(groupForm).get("name")?.trim();
    const description = new FormData(groupForm).get("description")?.trim();
    if (!name) return;
    if (modal.mode === "edit") {
      const group = state.groups.find((item) => item.id === modal.groupId);
      if (!group) return;
      group.name = name.slice(0, 60);
      group.description = description?.slice(0, 80) || "自定义工作主题";
    } else {
      state.groups.push({
        id: id("group"),
        name: name.slice(0, 60),
        description: description?.slice(0, 80) || "自定义工作主题",
        accent: ["blue", "violet", "amber", "green"][state.groups.length % 4],
        position: state.groups.length,
      });
      catalogView = "topic";
      localStorage.setItem(VIEW_KEY, catalogView);
    }
    saveState();
    const message = modal.mode === "edit" ? "工作主题已更新" : "工作主题已创建，可直接拖入报告";
    closeAppModal();
    showToast(message);
  });

  const reportForm = document.getElementById("report-form");
  const reportTagsInput = reportForm?.elements.tags;
  const updateReportTagButton = (button) => {
    const selected = parseTags(reportTagsInput?.value).includes(button.dataset.reportTag);
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  };
  const bindReportTagButton = (button) => {
    button.addEventListener("click", () => {
      const selected = parseTags(reportTagsInput.value);
      const tag = button.dataset.reportTag;
      reportTagsInput.value = selected.includes(tag)
        ? selected.filter((item) => item !== tag).join("、")
        : [...selected, tag].slice(0, 8).join("、");
      updateReportTagButton(button);
    });
  };
  reportForm?.querySelectorAll("[data-report-tag]").forEach(bindReportTagButton);
  const addReportTagButton = reportForm?.querySelector("[data-add-report-tag]");
  const newReportTagRow = reportForm?.querySelector(".new-report-tag-row");
  const newReportTagInput = reportForm?.querySelector("[data-new-report-tag]");
  const revealNewReportTag = () => {
    newReportTagRow.hidden = false;
    newReportTagInput.focus();
  };
  const addNewReportTag = () => {
    const [tag] = parseTags(newReportTagInput.value);
    if (!tag) return;
    const selected = parseTags(reportTagsInput.value);
    if (!selected.includes(tag) && selected.length >= 8) {
      showToast("最多选择 8 个标签");
      return;
    }
    reportTagsInput.value = [...new Set([...selected, tag])].slice(0, 8).join("、");
    let tagButton = [...reportForm.querySelectorAll("[data-report-tag]")]
      .find((button) => button.dataset.reportTag === tag);
    if (!tagButton) {
      tagButton = document.createElement("button");
      tagButton.type = "button";
      tagButton.dataset.reportTag = tag;
      tagButton.textContent = tag;
      addReportTagButton.before(tagButton);
      bindReportTagButton(tagButton);
    }
    updateReportTagButton(tagButton);
    newReportTagInput.value = "";
    newReportTagRow.hidden = true;
    addReportTagButton.focus();
  };
  addReportTagButton?.addEventListener("click", revealNewReportTag);
  reportForm?.querySelector("[data-confirm-report-tag]")?.addEventListener("click", addNewReportTag);
  newReportTagInput?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      addNewReportTag();
    } else if (event.key === "Escape") {
      event.preventDefault();
      newReportTagInput.value = "";
      newReportTagRow.hidden = true;
      addReportTagButton.focus();
    }
  });
  reportForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const url = reportForm.elements.url.value.trim();
    const editingId = modal.mode === "edit" ? modal.reportId : "";
    const editingReport = editingId
      ? state.reports.find((report) => report.id === editingId)
      : null;
    const editingLocalCard = Boolean(editingReport && !editingReport.url && !url);
    if (!validUrl(url) && !editingLocalCard) return;
    const submit = reportForm.querySelector('button[type="submit"]');
    const hint = reportForm.querySelector(".field-hint");
    submit.disabled = true;
    submit.innerHTML = '<span class="mini-spinner"></span>';
    if (editingLocalCard) {
      const title = reportForm.elements.title.value.trim() || editingReport.title;
      const groupId = reportForm.elements.groupId.value;
      const workType = reportForm.elements.workType.value;
      const tags = parseTags(reportForm.elements.tags.value)
        .filter((tag) => !["HTML", "手动保存", "生产"].includes(tag));
      Object.assign(editingReport, { title, groupId, workType, tags });
      touchReport(editingReport);
      saveState();
      closeAppModal();
      showToast("报告已保存");
      return;
    }
    const duplicate = findDuplicateReport({
      material: url,
      files: [],
      url,
      excludeId: editingId,
    });
    if (duplicate) {
      submit.disabled = false;
      submit.textContent = "Save";
      hint.textContent = `成果库已有“${duplicate.title}”，未重复保存`;
      showToast(`成果库已有“${duplicate.title}”，未重复保存`);
      return;
    }
    const inspected = await inspectSaveTarget(
      { material: url, files: [], url },
      (message) => {
        hint.textContent = message;
      },
    );
    if (!inspected.allowed) {
      submit.disabled = false;
      submit.textContent = "Save";
      hint.textContent = inspected.reason;
      showToast(inspected.reason);
      return;
    }
    let title = reportForm.elements.title.value.trim() || inspected.metadata.title;
    const groupId = reportForm.elements.groupId.value;
    const workType = reportForm.elements.workType.value;
    const manualTags = parseTags(reportForm.elements.tags.value);
    const saveMetadata = {
      title: title || domainOf(url),
      url,
      groupId,
      workType,
      source: "手动添加",
      access: inspected.access,
      detectedDescription: inspected.metadata.description,
      manualSaved: true,
      isProduction: inspected.access === "production",
      isPersonal: personalGithubUrl(url),
      isHtml: inspected.isHtml,
      loginProvider: inspected.loginProvider,
    };
    const tags = modal.mode === "edit"
      ? manualTags
      : [...new Set([...inferTags(saveMetadata, workType), ...manualTags])].slice(0, 8);
    if (modal.mode === "edit") {
      const report = state.reports.find((item) => item.id === modal.reportId);
      Object.assign(report, saveMetadata, { tags });
      commitReportDisposition(report, "active");
      touchReport(report);
    } else {
      const now = new Date().toISOString();
      const newReport = {
        id: id("report"),
        groupId,
        ...saveMetadata,
        pinned: false,
        position: state.reports.filter((report) => report.groupId === groupId).length,
        createdAt: now,
        modifiedAt: now,
        archived: false,
        archivedAt: "",
        tags,
      };
      commitReportDisposition(newReport, "active", now);
      state.reports.push(newReport);
    }
    saveState();
    closeAppModal();
    showToast("报告已保存");
  });

  const activeReport = readerId && state.reports.find((item) => item.id === readerId);
  if (activeReport) bindReportEditor(activeReport);
}

export function renderApp() {
  bindWorkbenchPersistence();
  bindApplicationUpdateChecks();
  ensureSearchIndex();
  render();
  void loadReportAccessConfig()
    .then(() => {
      if (!readerId && !modal) {
        // Updating access badges must not replace a shortcut during a click.
        renderWorkbenchWithViewportSnapshot(captureViewportSnapshot());
      }
    })
    .catch(() => {
      // Catalog browsing remains available; clicking a lock retries the policy.
    });
}

let workbenchPersistenceBound = false;

function bindWorkbenchPersistence() {
  if (workbenchPersistenceBound) return;
  workbenchPersistenceBound = true;
  window.addEventListener("storage", (event) => {
    if (![DISPOSITION_LEDGER_KEY, DISPOSITION_LEDGER_BACKUP_KEY].includes(event.key)) return;
    if (!reconcileDispositionLedger()) return;
    try { saveState(); } catch { /* the independent ledger remains authoritative */ }
    render();
  });
  void backupDispositionLedger(state.reportDispositions);
  void restoreDispositionLedgerBackup().then((changed) => {
    if (!changed) return;
    try { saveState(); } catch { /* the recovered ledger remains authoritative */ }
    render();
  });
}







