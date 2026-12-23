import { mountQuoteModule } from "./quotes/app.js";
import {
  cardSearchText,
  createReportRecord,
  extractFile,
  extractKnowledgeCards,
  inferTitle,
  linkKnowledgeGraph,
  normalizeText,
  reportSearchText,
} from "./extractor.js";
import {
  deleteOriginalFile,
  exportState,
  importStateFile,
  loadOriginalFile,
  loadState,
  saveOriginalFile,
  saveState,
} from "./storage.js";

const app = document.getElementById("app");
const DEFAULT_CATEGORIES = ["行业全景", "企业与组织", "消费者", "就业与技能", "安全与治理", "中国市场", "其他"];
const TYPE_LABELS = { metric: "关键数据", risk: "风险信号", opportunity: "机会判断", action: "行动建议", insight: "核心结论" };
const FORMAT_LABELS = { pdf: "PDF", word: "DOC", sheet: "XLS", slides: "PPT", html: "HTML", video: "VIDEO", audio: "AUDIO", image: "IMAGE", url: "URL", text: "TEXT", studio: "REPORT" };

let state = {
  version: 1,
  reports: [],
  cards: [],
  categories: DEFAULT_CATEGORIES,
  lastDailySync: null,
};

let institutionFeed = {
  schema: "clair-ai-institutions/v1",
  asOf: "",
  methodology: { weights: [], caveats: [] },
  institutions: [],
};

let ui = {
  view: "overview",
  category: "all",
  type: "all",
  sort: "newest",
  query: "",
  drawer: null,
  ingestMode: "text",
  ingestBusy: false,
  ingestStatus: "仅加入外部公开 AI 行业材料",
  pendingFiles: [],
  institutionRegion: "all",
  institutionSort: "overall",
};

let toastTimer;
let quoteFeed = { quotes: [], comparisons: [] };
let quoteFeedError = "";
let quoteModule = null;
const quoteModuleState = {};
const viewNames = new Set(["overview", "institutions", "reports", "cards", "relations", "archive", "quotes", "comparisons"]);
function isQuoteView() { return ui.view === "quotes" || ui.view === "comparisons"; }
function routeView() {
  const hash = location.hash.slice(1);
  if (hash.startsWith("quote=")) return "quotes";
  const view = hash.split("?")[0];
  return viewNames.has(view) ? view : "overview";
}
function navigateView(view) {
  if (!viewNames.has(view)) return;
  ui.view = view; ui.category = "all"; ui.drawer = null;
  history.pushState(null, "", `#${view}`);
  render();
}
async function loadQuoteFeed() {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch("./data/ai-classic-quotes.json", { cache: "no-cache", signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const feed = await response.json();
    if (!Array.isArray(feed.quotes)) throw new Error("语录数据格式不正确");
    quoteFeed = feed; quoteFeedError = "";
  } catch (error) { quoteFeedError = error.name === "AbortError" ? "语录数据请求超时" : error.message || "网络暂不可用"; }
  finally { window.clearTimeout(timer); }
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function safeUrl(value = "") {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function originalEmbedMarkup(report) {
  const embedUrl = safeUrl(report.embedUrl || report.downloadUrl || report.url);
  if (!embedUrl) return "";
  const embedType = report.embedType || (/\.pdf(?:$|[?#])/i.test(embedUrl) ? "pdf" : "web");
  const typeLabel = report.embedLabel || (embedType === "pdf" ? "官方 PDF" : "官方网页");
  const downloadUrl = safeUrl(report.downloadUrl);
  const downloadLink = downloadUrl && downloadUrl !== embedUrl
    ? `<a class="soft-button" href="${escapeHtml(downloadUrl)}" target="_blank" rel="noreferrer">${escapeHtml(report.downloadLabel || "完整报告 PDF")} ↗</a>`
    : "";
  const directNote = {
    "publisher-restricted": "发布机构限制其他网站嵌入。请在官方站点阅读原文。",
    "access-unverified": "当前无法验证站内预览。可从发布机构目录查找原文。",
  }[report.embedAvailability];
  if (directNote) {
    const sourceIndexUrl = safeUrl(report.sourceIndexUrl);
    return `<section class="drawer-section original-source-section">
      <div class="section-title-row"><div><h3>官方原文</h3><p>${escapeHtml(directNote)}</p></div><a class="soft-button" href="${escapeHtml(embedUrl)}" target="_blank" rel="noreferrer">打开${typeLabel} ↗</a></div>
      ${sourceIndexUrl ? `<a href="${escapeHtml(sourceIndexUrl)}" target="_blank" rel="noreferrer">发布机构目录 ↗</a>` : ""}${downloadLink}
    </section>`;
  }
  return `<section class="drawer-section original-source-section">
    <div class="section-title-row"><div><h3>嵌入官方原文</h3><p>${escapeHtml(typeLabel)} · 保持发布机构原始内容与口径</p></div><a class="soft-button" href="${escapeHtml(embedUrl)}" target="_blank" rel="noreferrer">在官方站点打开 ↗</a></div>
    <div class="original-frame-shell"><iframe class="original-embed" src="${escapeHtml(embedUrl)}" title="${escapeHtml(report.title)}官方原文" loading="lazy" referrerpolicy="no-referrer"></iframe></div>
    <p class="original-frame-note">若发布机构禁止站内加载，或移动端未显示 PDF，请使用右上角按钮打开官方原文。</p>
    ${downloadLink}
  </section>`;
}

function reportEvidencePageUrl(report, card) {
  if (!Number.isInteger(card.sourcePage) || card.sourcePage < 1) return "";
  const pdf = [report.downloadUrl, report.embedUrl].map(safeUrl)
    .find((url) => url.startsWith("https://") && /\.pdf(?:$|[?#])/i.test(url));
  if (!pdf) return "";
  const url = new URL(pdf);
  url.hash = `page=${card.sourcePage}`;
  return url.href;
}

function formatDate(value, includeTime = false) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "时间未知";
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "short",
    day: "numeric",
    ...(includeTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

function formatBytes(bytes = 0) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function reportDate(report) {
  return report?.publishedAt || report?.createdAt;
}

function reportSortTime(report) {
  return new Date(reportDate(report)).getTime() || 0;
}

function shortText(value = "", limit = 140) {
  const text = normalizeText(value).replace(/\n+/g, " ");
  return text.length > limit ? `${text.slice(0, limit).trim()}…` : text;
}

function showToast(message) {
  document.querySelector(".toast")?.remove();
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.setAttribute("role", "status");
  toast.textContent = message;
  document.body.append(toast);
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.remove(), 3600);
}

function cardCount(reportId) {
  return state.cards.filter((card) => card.reportId === reportId).length;
}

function reportById(id) {
  return state.reports.find((report) => report.id === id);
}

function cardById(id) {
  return state.cards.find((card) => card.id === id);
}

function activeReports() {
  return state.reports.filter((report) => !report.archived);
}

function isLegacyStudioReport(report) {
  return String(report?.id || "").startsWith("daily-")
    || Boolean(report?.studioId)
    || report?.source === "Clair’s Studio 每日同步";
}

function purgeLegacyStudioContent() {
  const legacyReportIds = new Set(state.reports.filter(isLegacyStudioReport).map((report) => report.id));
  if (!legacyReportIds.size) return false;
  state.reports = state.reports.filter((report) => !legacyReportIds.has(report.id));
  state.cards = state.cards.filter((card) => !legacyReportIds.has(card.reportId) && !String(card.id || "").startsWith("daily-card-"));
  return true;
}

function visibleReports() {
  const query = ui.query.trim().toLowerCase();
  const reports = state.reports.filter((report) => ui.view === "archive" ? report.archived : !report.archived);
  const filtered = reports.filter((report) => {
    if (ui.category !== "all" && report.category !== ui.category) return false;
    if (query && !reportSearchText(report, state.cards).includes(query)) return false;
    return true;
  });
  return filtered.sort((a, b) => {
    if (ui.view === "overview" && Boolean(a.featured) !== Boolean(b.featured)) return a.featured ? -1 : 1;
    if (ui.view === "overview" && a.featured && b.featured) return (a.featuredRank || 999) - (b.featuredRank || 999);
    if (ui.sort === "oldest") return reportSortTime(a) - reportSortTime(b);
    if (ui.sort === "cards") return cardCount(b.id) - cardCount(a.id);
    if (ui.sort === "title") return a.title.localeCompare(b.title, "zh-CN");
    return reportSortTime(b) - reportSortTime(a);
  });
}

function visibleCards() {
  const reportIds = new Set(visibleReports().map((report) => report.id));
  const query = ui.query.trim().toLowerCase();
  const cards = state.cards.filter((card) => {
    const report = reportById(card.reportId);
    if (!reportIds.has(card.reportId)) return false;
    if (ui.type !== "all" && card.type !== ui.type) return false;
    if (query && !cardSearchText(card, report).includes(query)) return false;
    return true;
  });
  return cards.sort((a, b) => {
    if (ui.sort === "oldest") return new Date(a.createdAt) - new Date(b.createdAt);
    if (ui.sort === "title") return a.title.localeCompare(b.title, "zh-CN");
    return new Date(b.createdAt) - new Date(a.createdAt) || (a.order || 0) - (b.order || 0);
  });
}

function ensureCategories() {
  state.categories = [...new Set([...DEFAULT_CATEGORIES, ...(state.categories || []), ...state.reports.map((report) => report.category).filter(Boolean)])];
}

async function persist() {
  ensureCategories();
  state = await saveState(state);
}

function mergeIndustryFeed(feed) {
  if (!feed?.reports?.length) return false;
  let changed = purgeLegacyStudioContent();
  const incomingReportIds = new Set(feed.reports.map((report) => report.id));
  for (const report of feed.reports) {
    const index = state.reports.findIndex((item) => item.id === report.id);
    if (index < 0) {
      state.reports.push({ ...report, origin: "industry", archived: false });
      changed = true;
    } else if (["daily", "industry", "authority"].includes(state.reports[index].origin) && !state.reports[index].userEdited) {
      state.reports[index] = { ...state.reports[index], ...report, archived: state.reports[index].archived, origin: "industry" };
    }
  }
  const userCards = state.cards.filter((card) => !incomingReportIds.has(card.reportId) || card.userEdited);
  const incomingCards = (feed.cards || []).map((card) => ({ ...card, origin: "industry" }));
  const merged = [...userCards];
  for (const card of incomingCards) {
    if (!merged.some((item) => item.id === card.id)) merged.push(card);
  }
  state.cards = merged;
  state.lastDailySync = feed.generatedAt || new Date().toISOString();
  return changed;
}

async function syncDailyFeed({ quiet = false } = {}) {
  try {
    const day = new Date().toISOString().slice(0, 10);
    const response = await fetch(`./data/latest.json?day=${day}`, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const feed = await response.json();
    if (feed.scope !== "external-ai-industry-only") throw new Error("线上数据源未通过行业边界校验");
    mergeIndustryFeed(feed);
    const linked = linkKnowledgeGraph(state.reports, state.cards);
    state.reports = linked.reports;
    state.cards = linked.cards;
    await persist();
    if (!quiet) showToast(`已同步最新 AI 行业报告 · ${formatDate(state.lastDailySync, true)}`);
  } catch (error) {
    if (!quiet) showToast(`暂时无法同步线上资料：${error.message}`);
  }
}

async function loadInstitutionFeed() {
  const day = new Date().toISOString().slice(0, 10);
  const response = await fetch(`./data/ai-institutions.json?day=${day}`, { cache: "no-store" });
  if (!response.ok) throw new Error(`机构专题数据返回 HTTP ${response.status}`);
  const feed = await response.json();
  if (feed.schema !== "clair-ai-institutions/v1" || feed.scope !== "external-public-ai-industry-only") throw new Error("机构专题未通过公开行业边界校验");
  if (!Array.isArray(feed.institutions) || feed.institutions.length < 10) throw new Error("机构专题数据不足");
  institutionFeed = feed;
}

function navMarkup() {
  const reports = activeReports();
  const categoryRows = state.categories.map((category) => {
    const count = reports.filter((report) => report.category === category).length;
    if (!count) return "";
    return `<button class="nav-button ${ui.category === category ? "is-active" : ""}" data-category="${escapeHtml(category)}">
      <span class="category-dot"></span><span class="category-name">${escapeHtml(category)}</span><span class="nav-count">${count}</span>
    </button>`;
  }).join("");
  const rows = [
    ["overview", "权威精选", state.reports.filter((report) => report.featured && !report.archived).length],
    ["institutions", "机构专题", institutionFeed.institutions.length],
    ["quotes", "人物语录", quoteFeed.quotes.length],
    ["comparisons", "观点对照", (quoteFeed.comparisons || []).length],
    ["reports", "全部报告", reports.length],
    ["cards", "信息图卡", state.cards.filter((card) => !reportById(card.reportId)?.archived).length],
    ["relations", "关联图谱", state.cards.filter((card) => card.relatedCardIds?.length).length],
    ["archive", "已归档", state.reports.filter((report) => report.archived).length],
  ].map(([view, label, count]) => `<button class="nav-button ${ui.view === view && ui.category === "all" ? "is-active" : ""}" data-view="${view}">
    <span class="category-name">${label}</span><span class="nav-count">${count}</span>
  </button>`).join("");
  return `<aside class="sidebar" aria-label="AI 行业情报导航">
    <section class="sidebar-section"><p class="sidebar-label">Intelligence</p>${rows}</section>
    <section class="sidebar-section"><p class="sidebar-label">Topics</p>${categoryRows}</section>
    <div class="privacy-note"><strong>公开情报流只收外部来源</strong>每日线上同步仅纳入政府、国际组织、学术机构和 AI 厂商公开发布的一手报告，不读取 Clair’s Studio 其他项目。</div>
  </aside>`;
}

function ingestBodyMarkup() {
  if (ui.ingestMode === "url") {
    return `<div class="ingest-body">
      <label class="sr-only" for="ingest-url">报告或影片网址</label>
      <input id="ingest-url" class="ingest-field" type="url" placeholder="贴上报告、文章或影片 URL" />
      <label class="sr-only" for="ingest-url-text">可选的全文或字幕</label>
      <textarea id="ingest-url-text" class="ingest-text" placeholder="若网页限制读取，可把正文、摘要或影片字幕贴在这里（建议）"></textarea>
    </div>`;
  }
  if (ui.ingestMode === "file") {
    const files = ui.pendingFiles.length ? ui.pendingFiles.map((file) => `${file.name} · ${formatBytes(file.size)}`).join("；") : "PDF、Word、Excel、PPT、网页、字幕、音影片或任意档案";
    return `<div class="ingest-body"><label class="drop-zone" id="drop-zone" for="ingest-files">
      <input id="ingest-files" type="file" multiple />
      <strong>${ui.pendingFiles.length ? `已选择 ${ui.pendingFiles.length} 个档案` : "点击选择，或直接拖进来"}</strong>
      <small>${escapeHtml(files)}</small>
    </label></div>`;
  }
  return `<div class="ingest-body">
    <label class="sr-only" for="ingest-text">粘贴报告或内容</label>
    <textarea id="ingest-text" class="ingest-text" placeholder="粘贴外部公开 AI 报告、研究文章或影片字幕…"></textarea>
  </div>`;
}

function institutionById(id) {
  return institutionFeed.institutions.find((institution) => institution.id === id);
}

function institutionScore(institution, key = ui.institutionSort) {
  if (key === "overall") return Number(institution.score || 0);
  return Number(institution.dimensions?.[key] || 0);
}

function visibleInstitutions() {
  const query = ui.query.trim().toLowerCase();
  return institutionFeed.institutions
    .filter((institution) => ui.institutionRegion === "all" || institution.region === ui.institutionRegion)
    .filter((institution) => {
      if (!query) return true;
      return JSON.stringify(institution).toLowerCase().includes(query);
    })
    .sort((a, b) => institutionScore(b) - institutionScore(a) || a.rank - b.rank);
}

function institutionHeroMarkup() {
  const weights = institutionFeed.methodology?.weights || [];
  return `<section class="institution-hero">
    <div class="institution-hero-copy">
      <p class="eyebrow">GLOBAL AI INSTITUTIONS · 2026</p>
      <h1>全球主流 AI 机构专题库</h1>
      <p class="hero-lead">追踪谁掌握前沿模型、用户入口、算力、资本与商业化。每个数字保留机构、产品、时间和统计口径；上市公司市值与私营公司估值分开比较。</p>
      <div class="hero-meta"><span class="meta-pill is-live">更新至 ${escapeHtml(institutionFeed.asOf || "—")}</span><span class="meta-pill">${institutionFeed.institutions.length} 家核心机构</span><span class="meta-pill">一手披露优先</span></div>
    </div>
    <div class="method-card"><div><small>EDITORIAL INDEX</small><h2>可解释的五维排名</h2></div><div class="weight-list">${weights.map((item) => `<span><b>${escapeHtml(item.label)}</b><em>${item.weight}%</em></span>`).join("")}</div><p>${escapeHtml(institutionFeed.methodology?.summary || "")}</p></div>
  </section>`;
}

function heroMarkup() {
  if (ui.view === "institutions") return institutionHeroMarkup();
  const lastSync = state.lastDailySync ? formatDate(state.lastDailySync, true) : "准备同步";
  return `<section class="hero">
    <div class="hero-intro">
      <p class="eyebrow">AI INDUSTRY INTELLIGENCE · EVIDENCE FIRST</p>
      <h1>AI 行业情报站</h1>
      <p class="hero-lead">只追踪外部公开的 AI 行业报告与事实信息，把关键观点、数据、金句与中文译文做成可回溯的证据图卡；不接入个人材料、公司内容或内部工作记录。</p>
      <div class="hero-meta"><span class="meta-pill is-live">每日更新 · ${escapeHtml(lastSync)}</span><span class="meta-pill">权威一手来源</span><span class="meta-pill">行业报告专用</span></div>
    </div>
    <form class="ingest-panel" id="ingest-form">
      <div class="ingest-title"><div><small>EXTERNAL SOURCE ONLY</small><h2>加入外部行业报告</h2></div><small>自动抽取与连线</small></div>
      <div class="ingest-mode">
        ${[["text", "贴内容"], ["url", "贴网址"], ["file", "传档案"]].map(([mode, label]) => `<button type="button" class="${ui.ingestMode === mode ? "is-active" : ""}" data-ingest-mode="${mode}">${label}</button>`).join("")}
      </div>
      ${ingestBodyMarkup()}
      <div class="ingest-footer"><span class="ingest-status" id="ingest-status">${escapeHtml(ui.ingestStatus)}</span><button class="primary-button extract-button" type="submit" ${ui.ingestBusy ? "disabled" : ""}>${ui.ingestBusy ? "处理中…" : "抽取关键卡"}</button></div>
    </form>
  </section>`;
}

function summaryMarkup() {
  if (ui.view === "institutions") {
    const institutions = institutionFeed.institutions;
    const listed = institutions.filter((item) => item.listing?.status === "上市").length;
    const privateCount = institutions.filter((item) => item.listing?.status !== "上市").length;
    const disclosedUsers = institutions.filter((item) => item.userSignals?.some((signal) => !/未披露|不适用/.test(signal.value))).length;
    return `<section class="summary-grid" aria-label="机构专题摘要">
      <article class="stat-card is-teal"><strong>${institutions.length}</strong><small>家全球主流机构</small></article>
      <article class="stat-card is-gold"><strong>${listed}</strong><small>家上市母公司</small></article>
      <article class="stat-card is-coral"><strong>${privateCount}</strong><small>家私营 / 拟上市机构</small></article>
      <article class="stat-card is-blue"><strong>${disclosedUsers}</strong><small>家披露可核对用户信号</small></article>
    </section>`;
  }
  const reports = activeReports();
  const activeCards = state.cards.filter((card) => !reportById(card.reportId)?.archived);
  const linked = activeCards.filter((card) => card.relatedCardIds?.length).length;
  const authorityCount = reports.filter((report) => report.authority).length;
  return `<section class="summary-grid" aria-label="知识库摘要">
    <article class="stat-card is-teal"><strong>${reports.length}</strong><small>份可检索报告</small></article>
    <article class="stat-card is-gold"><strong>${authorityCount}</strong><small>份权威一手精选</small></article>
    <article class="stat-card is-coral"><strong>${activeCards.length}</strong><small>个可溯源知识点</small></article>
    <article class="stat-card is-blue"><strong>${linked}</strong><small>张已有知识关联</small></article>
  </section>`;
}

function cardMarkup(card, index = 0) {
  const report = reportById(card.reportId);
  if (!report) return "";
  const related = card.relatedCardIds?.length || 0;
  const wide = index % 7 === 4;
  return `<article class="knowledge-card ${wide ? "is-wide" : ""}" data-open-card="${escapeHtml(card.id)}">
    <div class="card-top"><span class="card-type type-${escapeHtml(card.type)}"><span class="type-dot"></span>${escapeHtml(card.label || TYPE_LABELS[card.type] || "核心结论")}</span><span class="card-source" title="${escapeHtml(report.title)}">${escapeHtml(report.title)}</span></div>
    <h3>${escapeHtml(card.title)}</h3>
    <p class="card-summary">${escapeHtml(shortText(card.summary, wide ? 210 : 150))}</p>
    ${card.metric ? `<div class="metric-row"><span class="metric-value">${escapeHtml(card.metric)}</span><span class="metric-context">来自原文中的可核对数据，不代表跨报告统一口径</span></div>` : ""}
    <div class="evidence-strip"><p class="evidence-quote">“${escapeHtml(shortText(card.quote || card.summary, 115))}”</p><div class="evidence-meta"><span>${escapeHtml(card.anchor || "原文片段")}</span><span>${related ? `${related} 张关联卡` : "待建立关联"}</span></div>
      <div class="card-actions"><button class="chip-button" type="button" data-open-card="${escapeHtml(card.id)}">看证据</button><button class="chip-button" type="button" data-open-report="${escapeHtml(report.id)}">看全文</button>${related ? `<button class="chip-button" type="button" data-open-card="${escapeHtml(card.relatedCardIds[0])}">关联卡</button>` : ""}</div>
    </div>
  </article>`;
}

function parsedMetric(card) {
  const raw = String(card.metric || "").trim();
  const match = raw.replaceAll(",", "").match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const value = Number(match[0]);
  if (!Number.isFinite(value)) return null;
  // A range, compound result or signed change cannot be represented by one 0–100 bar.
  const isPercent = /^(?:约\s*)?\d+(?:\.\d+)?\s*[%％]$/u.test(raw) && value >= 0 && value <= 100;
  return { raw, value, isPercent };
}

function sourceLabel(report) {
  if (report.authority && report.source) return report.source;
  const sourceUrl = safeUrl(report.url);
  if (sourceUrl) {
    try {
      return new URL(sourceUrl).hostname.replace(/^www\./, "");
    } catch {
      return report.source || "来源报告";
    }
  }
  return report.source || (report.fileName ? "本机档案" : "手动导入");
}

function typeTone(type) {
  return ({ metric: "teal", risk: "coral", opportunity: "gold", action: "gold", insight: "blue" })[type] || "teal";
}

function typeSymbol(type) {
  return ({ metric: "%", risk: "!", opportunity: "↗", action: "→", insight: "◆" })[type] || "◆";
}

function visualBarRows(cards) {
  return cards.slice(0, 5).map((card) => {
    const metric = parsedMetric(card);
    if (!metric?.isPercent) return "";
    const width = Math.max(3, Math.min(100, Math.abs(metric.value)));
    return `<button class="visual-bar-row" type="button" data-open-card="${escapeHtml(card.id)}">
      <span class="visual-bar-label">${escapeHtml(shortText(card.title, 20))}</span>
      <span class="visual-bar-track"><span class="visual-bar-fill tone-${typeTone(card.type)}" style="--bar-value:${width}%"></span></span>
      <strong>${escapeHtml(metric.raw)}</strong>
    </button>`;
  }).filter(Boolean).join("");
}

function visualInsightRows(cards, limit = 4) {
  return cards.slice(0, limit).map((card, index) => `<button class="visual-insight-row" type="button" data-open-card="${escapeHtml(card.id)}">
    <span class="insight-rail tone-${typeTone(card.type)}"></span>
    <span class="insight-copy"><strong>${escapeHtml(shortText(card.title, 28))}</strong><small>${escapeHtml(shortText(card.summary, 72))}</small></span>
    ${card.metric ? `<span class="insight-metric">${escapeHtml(card.metric)}</span>` : `<span class="insight-index">0${index + 1}</span>`}
  </button>`).join("");
}

function visualMetricTiles(cards, limit = 4) {
  return cards.filter((card) => parsedMetric(card)).slice(0, limit).map((card) => `<button class="visual-metric-tile" type="button" data-open-card="${escapeHtml(card.id)}">
    <strong>${escapeHtml(card.metric)}</strong><span>${escapeHtml(shortText(card.title, 24))}</span>
  </button>`).join("");
}

function visualColumns(cards) {
  return cards.slice(0, 4).map((card) => {
    const metric = parsedMetric(card);
    if (!metric?.isPercent) return "";
    const height = Math.max(18, Math.min(100, Math.abs(metric.value)));
    return `<button class="visual-column" type="button" data-open-card="${escapeHtml(card.id)}">
      <span class="column-bar tone-${typeTone(card.type)}" style="--column-value:${height}%"><strong>${escapeHtml(metric.raw)}</strong></span>
      <small>${escapeHtml(shortText(card.title, 18))}</small>
    </button>`;
  }).filter(Boolean).join("");
}

function visualCallout(card) {
  if (!card) return "";
  return `<button class="visual-callout tone-${typeTone(card.type)}" type="button" data-open-card="${escapeHtml(card.id)}">
    <span class="callout-symbol">${typeSymbol(card.type)}</span>
    <span><strong>${escapeHtml(card.title)}</strong><small>${escapeHtml(shortText(card.summary, 118))}</small></span>
  </button>`;
}

function visualCardBody(cards, pattern) {
  const metrics = cards.filter((card) => parsedMetric(card));
  const percentages = metrics.filter((card) => parsedMetric(card)?.isPercent);
  const narrative = cards.filter((card) => !percentages.includes(card));
  if (pattern === "columns" && percentages.length >= 3) {
    return `<div class="visual-columns">${visualColumns(percentages)}</div>${visualCallout(narrative[0])}`;
  }
  if (pattern === "dashboard" && metrics.length >= 2) {
    const bars = visualBarRows(percentages);
    return `<div class="visual-metric-strip">${visualMetricTiles(metrics, 5)}</div>${bars ? `<div class="visual-bars">${bars}</div>` : `<div class="visual-insight-list">${visualInsightRows(cards, 4)}</div>`}`;
  }
  if (percentages.length >= 2) {
    return `<div class="visual-bars">${visualBarRows(percentages)}</div>${visualCallout(narrative[0])}`;
  }
  if (metrics.length >= 2) {
    return `<div class="visual-metric-strip">${visualMetricTiles(metrics)}</div><div class="visual-insight-list">${visualInsightRows(narrative.length ? narrative : cards, 3)}</div>`;
  }
  if (metrics.length === 1) {
    const lead = metrics[0];
    return `<div class="visual-spotlight"><button type="button" data-open-card="${escapeHtml(lead.id)}"><strong>${escapeHtml(lead.metric)}</strong><span>${escapeHtml(shortText(lead.title, 36))}</span></button><p>${escapeHtml(shortText(lead.summary, 150))}</p></div><div class="visual-insight-list">${visualInsightRows(cards.filter((card) => card.id !== lead.id), 3)}</div>`;
  }
  return `${visualCallout(cards.find((card) => card.type === "risk" || card.type === "action") || cards[0])}<div class="visual-insight-list">${visualInsightRows(cards.slice(1), 3)}</div>`;
}

function visualCardGroups(cards, reports) {
  const cardIds = new Set(cards.map((card) => card.id));
  return reports.map((report) => ({
    report,
    cards: state.cards.filter((card) => card.reportId === report.id && cardIds.has(card.id)),
  })).filter((group) => group.cards.length);
}

function visualKnowledgeCardMarkup(group, index = 0) {
  const { report, cards } = group;
  const percentages = cards.filter((card) => parsedMetric(card)?.isPercent).length;
  const metrics = cards.filter((card) => parsedMetric(card)).length;
  const wide = index % 5 === 4;
  const pattern = wide ? "dashboard" : percentages >= 3 && index % 3 === 1 ? "columns" : metrics >= 2 ? "metrics" : "editorial";
  const firstCard = cards[0];
  const relatedCount = new Set(cards.flatMap((card) => card.relatedCardIds || [])).size;
  const sourceUrl = safeUrl(report.url);
  return `<article class="visual-knowledge-card ${wide ? "is-wide" : ""} pattern-${pattern}">
    <header class="visual-card-head"><div><span class="visual-kicker">${escapeHtml(report.category || "知识图卡")}${report.authority ? ` · ${escapeHtml(report.authority)}` : ""}</span><h3>${escapeHtml(report.title)}</h3></div><div class="visual-source-meta"><span>${escapeHtml(sourceLabel(report))}</span><span>发布于 ${formatDate(reportDate(report))}</span></div></header>
    <div class="visual-card-body">${visualCardBody(cards, pattern)}</div>
    <footer class="visual-card-foot"><p>来源：<button type="button" data-open-report="${escapeHtml(report.id)}">${escapeHtml(shortText(report.title, 42))}</button> · ${cards.length} 个证据点${relatedCount ? ` · ${relatedCount} 个关联` : ""}</p><div><button class="foot-action" type="button" data-open-card="${escapeHtml(firstCard.id)}">查看证据</button><button class="foot-action" type="button" data-open-report="${escapeHtml(report.id)}">全文</button>${sourceUrl ? `<a class="foot-action" href="${escapeHtml(sourceUrl)}" target="_blank" rel="noreferrer">原报告</a>` : ""}</div></footer>
  </article>`;
}

function reportMarkup(report) {
  const kind = report.kind || "text";
  const tags = (report.tags || []).slice(0, 3).map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("");
  return `<article class="report-row" data-open-report="${escapeHtml(report.id)}">
    <div class="file-badge is-${escapeHtml(kind)}">${escapeHtml(FORMAT_LABELS[kind] || String(kind).slice(0, 6).toUpperCase())}</div>
    <div class="report-copy"><h3>${escapeHtml(report.title)}</h3><div class="report-meta"><span>${escapeHtml(report.category || "其他")}</span><span>${formatDate(reportDate(report))}</span>${report.authority ? `<span class="authority-badge">${escapeHtml(report.authority)}</span>` : ""}${tags}</div></div>
    <div class="report-card-count">${cardCount(report.id)} 张关键卡</div>
  </article>`;
}

function relationsMarkup() {
  const tokenMap = new Map();
  for (const card of visibleCards()) {
    for (const tag of card.tags || []) {
      if (String(tag).length < 2) continue;
      const bucket = tokenMap.get(tag) || [];
      bucket.push(card);
      tokenMap.set(tag, bucket);
    }
  }
  const clusters = [...tokenMap.entries()]
    .filter(([, cards]) => cards.length >= 2)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 9);
  return `<section class="relation-panel"><div class="relation-legend"><span class="legend-report">报告</span><span class="legend-card">关键卡</span><span class="legend-shared">共同主题连接</span></div>
    <div class="relation-canvas">${clusters.length ? clusters.map(([tag, cards]) => {
      const reportCount = new Set(cards.map((card) => card.reportId)).size;
      return `<article class="relation-cluster"><strong>${escapeHtml(tag)}</strong><small>${cards.length} 张卡 · ${reportCount} 份报告</small><div class="relation-items">${cards.slice(0, 4).map((card) => `<button type="button" data-open-card="${escapeHtml(card.id)}">${escapeHtml(shortText(card.title, 12))}</button>`).join("")}</div></article>`;
    }).join("") : `<div class="empty-state"><h3>再加入一份材料，就会长出关联</h3><p>共同主题、关键词和报告关系会自动聚成知识簇。</p></div>`}</div>
  </section>`;
}

function toolbarMarkup() {
  return `<div class="toolbar">
    <select id="type-filter" aria-label="卡片类型"><option value="all">全部类型</option>${Object.entries(TYPE_LABELS).map(([value, label]) => `<option value="${value}" ${ui.type === value ? "selected" : ""}>${label}</option>`).join("")}</select>
    <select id="sort-filter" aria-label="排序方式"><option value="newest" ${ui.sort === "newest" ? "selected" : ""}>最新优先</option><option value="oldest" ${ui.sort === "oldest" ? "selected" : ""}>最早优先</option><option value="cards" ${ui.sort === "cards" ? "selected" : ""}>卡片最多</option><option value="title" ${ui.sort === "title" ? "selected" : ""}>标题排序</option></select>
    <span class="toolbar-spacer"></span><span class="result-count">${visibleReports().length} 份报告 · ${visibleCards().length} 张卡</span>
  </div>`;
}

function scoreLabel(key) {
  return ({ overall: "综合影响力", frontier: "前沿模型", distribution: "用户与分发", commercial: "商业化", compute: "算力基础设施", ecosystem: "生态开放性" })[key] || "综合影响力";
}

function institutionToolbarMarkup() {
  const regions = ["all", ...new Set(institutionFeed.institutions.map((item) => item.region))];
  return `<div class="institution-toolbar">
    <div class="filter-chips" aria-label="地区筛选">${regions.map((region) => `<button type="button" class="${ui.institutionRegion === region ? "is-active" : ""}" data-institution-region="${escapeHtml(region)}">${region === "all" ? "全球" : escapeHtml(region)}</button>`).join("")}</div>
    <label>排名维度<select id="institution-sort">${["overall","frontier","distribution","commercial","compute","ecosystem"].map((key) => `<option value="${key}" ${ui.institutionSort === key ? "selected" : ""}>${scoreLabel(key)}</option>`).join("")}</select></label>
    <span class="toolbar-spacer"></span><span class="result-count">${visibleInstitutions().length} 家机构 · 截至 ${escapeHtml(institutionFeed.asOf || "—")}</span>
  </div>`;
}

function leaderboardMarkup(institutions) {
  const ranked = institutions.slice(0, 13);
  return `<section class="institution-panel leaderboard-panel"><header><div><small>TOP INSTITUTIONS</small><h3>${escapeHtml(scoreLabel(ui.institutionSort))}排名</h3></div><p>同一套五维框架，切换维度即可重排；分数是情报导航，不是官方评测。</p></header><div class="leaderboard-list">${ranked.map((institution, index) => {
    const score = institutionScore(institution);
    return `<button type="button" class="leader-row" data-open-institution="${escapeHtml(institution.id)}"><span class="leader-rank">${String(index + 1).padStart(2, "0")}</span><span class="leader-name"><strong>${escapeHtml(institution.shortName)}</strong><small>${escapeHtml(institution.region)} · ${escapeHtml(institution.kind)}</small></span><span class="leader-track"><i style="--score:${score}%"></i></span><strong class="leader-score">${score}</strong><span class="tier-badge tier-${escapeHtml(institution.tier)}">${escapeHtml(institution.tier)}</span></button>`;
  }).join("")}</div></section>`;
}

function capitalPanelMarkup() {
  const listed = institutionFeed.institutions.filter((item) => item.capital?.type === "market-cap").sort((a, b) => (b.capital.valueUsdB || 0) - (a.capital.valueUsdB || 0));
  const privateInstitutions = institutionFeed.institutions.filter((item) => item.capital?.type === "private-valuation").sort((a, b) => (b.capital.valueUsdB || 0) - (a.capital.valueUsdB || 0));
  const capitalRows = (items) => items.map((institution) => `<button type="button" class="capital-row" data-open-institution="${escapeHtml(institution.id)}"><span><strong>${escapeHtml(institution.shortName)}</strong><small>${escapeHtml(institution.capital.asOf)} · ${escapeHtml(institution.listing.tickers)}</small></span><b>${escapeHtml(institution.capital.display)}</b></button>`).join("");
  return `<section class="capital-grid">
    <article class="institution-panel capital-card"><header><div><small>PUBLIC MARKET</small><h3>上市公司市值</h3></div><span class="scope-tag">母公司口径</span></header>${capitalRows(listed)}<p class="panel-note">市值随交易日变化，且包含非 AI 业务；只用于理解资本资源，不代表 AI 业务估值。</p></article>
    <article class="institution-panel capital-card"><header><div><small>PRIVATE CAPITAL</small><h3>私营机构最近融资估值</h3></div><span class="scope-tag">融资后估值</span></header>${capitalRows(privateInstitutions)}<p class="panel-note">仅收录公司正式公告；ByteDance、DeepSeek 和合并后的 xAI 未给出可比官方估值。</p></article>
  </section>`;
}

function signalValueMarkup(signal) {
  const muted = /未披露|不适用/.test(signal.value);
  return `<div class="institution-signal ${muted ? "is-muted" : ""}"><strong>${escapeHtml(signal.value)}</strong><span>${escapeHtml(signal.label)}</span><small>${escapeHtml(signal.scope || "")}</small></div>`;
}

function institutionCardMarkup(institution) {
  const score = institutionScore(institution);
  const capitalClass = institution.capital?.type === "market-cap" ? "public" : institution.capital?.type === "private-valuation" ? "private" : "undisclosed";
  return `<article class="institution-card">
    <header><div><span class="institution-rank">#${institution.rank} · ${escapeHtml(institution.region)}</span><h3>${escapeHtml(institution.name)}</h3><p>${escapeHtml(institution.thesis)}</p></div><div class="score-orbit"><strong>${score}</strong><small>${escapeHtml(scoreLabel(ui.institutionSort))}</small></div></header>
    <div class="institution-facts"><span class="listing-pill">${escapeHtml(institution.listing.status)}</span><span class="capital-pill is-${capitalClass}">${escapeHtml(institution.capital.display)}</span><span>${escapeHtml(institution.listing.tickers)}</span></div>
    <div class="institution-signals">${(institution.userSignals || []).slice(0, 3).map(signalValueMarkup).join("")}</div>
    <div class="tech-tags">${(institution.technologies || []).slice(0, 5).map((item) => `<span>${escapeHtml(item)}</span>`).join("")}</div>
    <footer><span>${escapeHtml((institution.products || []).slice(0, 3).join(" · "))}</span><button type="button" data-open-institution="${escapeHtml(institution.id)}">打开完整档案 →</button></footer>
  </article>`;
}

function institutionContentMarkup() {
  const institutions = visibleInstitutions();
  const caveats = institutionFeed.methodology?.caveats || [];
  return `<section class="content-head institution-content-head"><div><h2>机构格局、资本、产品与关键技术</h2><p>从榜单进入档案，继续查看发展历程、并购、用户、盈利、资源投入和原始来源</p></div></section>
    ${institutionToolbarMarkup()}
    ${leaderboardMarkup(institutions)}
    ${ui.institutionRegion === "all" && !ui.query ? capitalPanelMarkup() : ""}
    <section class="topic-strip"><article><small>专题 01</small><strong>谁控制用户入口</strong><span>严格区分 MAU、WAU、日活、客户组织与付费席位</span></article><article><small>专题 02</small><strong>谁掌握算力</strong><span>GPU、TPU、自研芯片、GW 与资本开支逐项保留口径</span></article><article><small>专题 03</small><strong>谁在赚钱</strong><span>AI 收入、集团收入、年化运行率与净利润不混用</span></article><article><small>专题 04</small><strong>谁在整合产业</strong><span>并购、战略投资、云合作与人才整合分别记录</span></article></section>
    <section class="institution-card-grid">${institutions.map(institutionCardMarkup).join("") || emptyMarkup("没有找到匹配机构")}</section>
    <section class="methodology-note"><h3>读榜规则</h3>${caveats.map((item) => `<p>${escapeHtml(item)}</p>`).join("")}</section>`;
}

function contentMarkup() {
  if (isQuoteView()) return quoteFeedError
    ? `<section class="empty-state"><h2>人物观点暂未能载入</h2><p>${escapeHtml(quoteFeedError)}。报告与机构栏目仍可继续浏览。</p><button class="primary-button" data-retry-quotes>重新加载观点库</button></section>`
    : '<div id="quote-module"></div>';
  if (ui.view === "institutions") return institutionContentMarkup();
  const cards = visibleCards();
  const reports = visibleReports();
  const visualGroups = visualCardGroups(cards, reports);
  let title = "最新权威 AI 情报";
  let subtitle = "最新、重要、可追溯：每张图卡都能回到原始报告、方法与口径";
  let body = "";
  if (ui.view === "overview") body = `<section class="visual-card-grid">${visualGroups.slice(0, 5).map(visualKnowledgeCardMarkup).join("") || emptyMarkup()}</section>`;
  if (ui.view === "cards") { title = "信息图卡片"; subtitle = "一份报告一张图卡，按数字、风险、机会与行动过滤"; body = `<section class="visual-card-grid">${visualGroups.map(visualKnowledgeCardMarkup).join("") || emptyMarkup()}</section>`; }
  if (ui.view === "reports") { title = "行业报告清单"; subtitle = "外部权威机构、国际组织、政府统计与 AI 厂商的一手发布"; body = `<section class="report-list">${reports.map(reportMarkup).join("") || emptyMarkup("还没有符合条件的报告")}</section>`; }
  if (ui.view === "archive") { title = "已归档"; subtitle = "可恢复的资料，不会从知识库永久消失"; body = `<section class="report-list">${reports.map(reportMarkup).join("") || emptyMarkup("归档区是空的")}</section>`; }
  if (ui.view === "relations") { title = "关联图谱"; subtitle = "从共同主题进入相关关键卡与报告"; body = relationsMarkup(); }
  return `<section class="content-head"><div><h2>${escapeHtml(ui.category === "all" ? title : ui.category)}</h2><p>${escapeHtml(subtitle)}</p></div>
    <nav class="view-tabs" aria-label="视图切换">${[["overview","精选图卡"],["reports","报告"],["cards","全部图卡"],["relations","关联"],["quotes","人物语录"],["comparisons","观点对照"]].map(([view,label]) => `<button class="view-tab ${ui.view === view ? "is-active" : ""}" data-view="${view}">${label}</button>`).join("")}</nav></section>
    ${ui.view !== "relations" ? toolbarMarkup() : ""}${body}`;
}

function emptyMarkup(title = "没有找到匹配内容") {
  return `<div class="empty-state"><h3>${escapeHtml(title)}</h3><p>换个关键词、主题或筛选条件，也可以加入一份外部公开 AI 行业报告。</p></div>`;
}

function reportDrawerMarkup(report) {
  const linkedReports = (report.relatedReportIds || []).map(reportById).filter(Boolean);
  const linkedQuotes = quoteFeed.quotes.filter((quote) => quote.relatedReportIds?.includes(report.id));
  const cards = state.cards.filter((card) => card.reportId === report.id);
  const originalButton = report.fileName ? `<button type="button" class="soft-button" data-open-original="${escapeHtml(report.id)}">打开原始档案</button>` : "";
  const sourceButton = safeUrl(report.url) ? `<a class="soft-button" href="${escapeHtml(safeUrl(report.url))}" target="_blank" rel="noreferrer">打开官方原文</a>` : "";
  return `<div class="drawer-backdrop" data-close-drawer><aside class="drawer" role="dialog" aria-modal="true" aria-label="报告详情">
    <header class="drawer-head"><div><span class="card-type"><span class="type-dot"></span>${escapeHtml(report.category || "报告")}</span><h2>${escapeHtml(report.title)}</h2></div><button class="drawer-close" type="button" data-close-drawer aria-label="关闭">×</button></header>
    <div class="drawer-body">
      <section class="drawer-section"><h3>报告信息</h3><div class="report-meta"><span>发布 ${formatDate(reportDate(report))}</span><span>${escapeHtml(report.source || "手动导入")}</span>${report.authority ? `<span class="authority-badge">${escapeHtml(report.authority)}</span>` : ""}<span>${cardCount(report.id)} 张关键卡</span>${report.fileSize ? `<span>${formatBytes(report.fileSize)}</span>` : ""}</div><div class="editor-actions">${sourceButton}${originalButton}</div></section>
      ${report.methodology ? `<section class="drawer-section"><h3>研究方法与适用范围</h3><div class="source-quote"><strong>方法</strong>　${escapeHtml(report.methodology)}${report.scopeNote ? `<div class="source-anchor"><strong>口径提醒</strong>　${escapeHtml(report.scopeNote)}</div>` : ""}</div></section>` : ""}
      ${originalEmbedMarkup(report)}
      ${report.extractionError ? `<section class="drawer-section"><h3>解析提示</h3><div class="source-quote">${escapeHtml(report.extractionError)}</div></section>` : ""}
      <section class="drawer-section"><h3>关键卡</h3><div class="linked-list">${cards.map((card) => `<button class="linked-item" type="button" data-open-card="${escapeHtml(card.id)}"><span>${escapeHtml(card.title)}</span><small>${escapeHtml(card.label || TYPE_LABELS[card.type])}</small></button>`).join("") || "暂无关键卡"}</div></section>
      <section class="drawer-section"><h3>中文剖析</h3><div class="full-text">${escapeHtml(report.body || "当前没有可读取的中文剖析。请从上方嵌入区回到官方原文核对。")}</div></section>
      ${linkedQuotes.length ? `<section class="drawer-section"><h3>关联语录</h3><div class="linked-list">${linkedQuotes.map((quote) => `<a class="linked-item" href="#quotes?quote=${encodeURIComponent(quote.id)}"><span>${escapeHtml(quote.quoteZh)}</span><small>${escapeHtml(quote.speaker)}</small></a>`).join("")}</div></section>` : ""}
      <section class="drawer-section"><h3>关联报告</h3><div class="linked-list">${linkedReports.map((item) => `<button class="linked-item" type="button" data-open-report="${escapeHtml(item.id)}"><span>${escapeHtml(item.title)}</span><small>${escapeHtml(item.category)}</small></button>`).join("") || "尚未发现跨报告关联"}</div></section>
      ${reportEditorMarkup(report)}
    </div>
  </aside></div>`;
}

function reportEditorMarkup(report) {
  return `<section class="drawer-section"><h3>编辑与管理</h3><form class="editor-grid" id="report-editor" data-report-id="${escapeHtml(report.id)}">
    <label>标题<input name="title" value="${escapeHtml(report.title)}" required /></label>
    <label>分类<select name="category">${state.categories.map((category) => `<option value="${escapeHtml(category)}" ${report.category === category ? "selected" : ""}>${escapeHtml(category)}</option>`).join("")}</select></label>
    <label>标签（逗号分隔）<input name="tags" value="${escapeHtml((report.tags || []).join(", "))}" /></label>
    <label>完整正文 / 字幕<textarea name="body">${escapeHtml(report.body || "")}</textarea></label>
    <div class="editor-actions"><button class="danger-button" type="button" data-delete-report="${escapeHtml(report.id)}">永久删除</button><button class="soft-button" type="button" data-archive-report="${escapeHtml(report.id)}">${report.archived ? "恢复报告" : "归档报告"}</button><button class="primary-button" type="submit">保存并重新抽取</button></div>
  </form></section>`;
}

function cardDrawerMarkup(card) {
  const report = reportById(card.reportId);
  if (!report) return "";
  const relatedCards = (card.relatedCardIds || []).map(cardById).filter(Boolean);
  const relatedReports = [...new Set(relatedCards.map((item) => item.reportId))].map(reportById).filter(Boolean);
  const pageUrl = reportEvidencePageUrl(report, card);
  const pageLink = pageUrl ? `<a class="soft-button" href="${escapeHtml(pageUrl)}" target="_blank" rel="noreferrer">官方 PDF 第 ${card.sourcePage} 页 ↗</a>` : "";
  return `<div class="drawer-backdrop" data-close-drawer><aside class="drawer" role="dialog" aria-modal="true" aria-label="关键卡详情">
    <header class="drawer-head"><div><span class="card-type type-${escapeHtml(card.type)}"><span class="type-dot"></span>${escapeHtml(card.label || TYPE_LABELS[card.type])}</span><h2>${escapeHtml(card.title)}</h2></div><button class="drawer-close" type="button" data-close-drawer aria-label="关闭">×</button></header>
    <div class="drawer-body">
      <section class="drawer-section"><h3>证据片段</h3><div class="source-quote">“${escapeHtml(card.quote || card.summary)}”<div class="source-anchor">${escapeHtml(report.title)} · ${escapeHtml(card.anchor || "原文")}</div></div><div class="editor-actions"><button class="soft-button" type="button" data-open-report="${escapeHtml(report.id)}">查看完整原文</button>${pageLink}</div></section>
      ${card.translation ? `<section class="drawer-section"><h3>${card.originalLanguage === "zh" ? "英文译文" : "中文译文 / 解读"}</h3><div class="source-quote">${escapeHtml(card.translation)}</div></section>` : ""}
      ${card.metric ? `<section class="drawer-section"><h3>关键数字</h3><div class="metric-value">${escapeHtml(card.metric)}</div><p class="metric-context">数字保留原报告口径，请回到证据片段核对定义、时间与样本范围。</p></section>` : ""}
      <section class="drawer-section"><h3>关联关键卡</h3><div class="linked-list">${relatedCards.map((item) => `<button class="linked-item" type="button" data-open-card="${escapeHtml(item.id)}"><span>${escapeHtml(item.title)}</span><small>${escapeHtml(reportById(item.reportId)?.title || "")}</small></button>`).join("") || "尚未发现足够强的关联"}</div></section>
      <section class="drawer-section"><h3>关联报告</h3><div class="linked-list">${relatedReports.map((item) => `<button class="linked-item" type="button" data-open-report="${escapeHtml(item.id)}"><span>${escapeHtml(item.title)}</span><small>${escapeHtml(item.category)}</small></button>`).join("") || "暂无跨报告关联"}</div></section>
      <section class="drawer-section"><h3>编辑卡片</h3><form class="editor-grid" id="card-editor" data-card-id="${escapeHtml(card.id)}">
        <label>卡片标题<input name="title" value="${escapeHtml(card.title)}" required /></label>
        <label>类型<select name="type">${Object.entries(TYPE_LABELS).map(([type,label]) => `<option value="${type}" ${card.type === type ? "selected" : ""}>${label}</option>`).join("")}</select></label>
        <label>关键信息<textarea name="summary">${escapeHtml(card.summary)}</textarea></label>
        <label>关键数字<input name="metric" value="${escapeHtml(card.metric || "")}" /></label>
        <label>标签（逗号分隔）<input name="tags" value="${escapeHtml((card.tags || []).join(", "))}" /></label>
        <div class="editor-actions"><button class="danger-button" type="button" data-delete-card="${escapeHtml(card.id)}">删除卡片</button><button class="primary-button" type="submit">保存修改</button></div>
      </form></section>
    </div>
  </aside></div>`;
}

function institutionDrawerMarkup(institution) {
  const dimensions = institutionFeed.methodology?.weights || [];
  const sourceLinks = (institution.sources || []).map((source) => `<a class="institution-source" href="${escapeHtml(safeUrl(source.url))}" target="_blank" rel="noreferrer"><span>${escapeHtml(source.title)}</span><small>${escapeHtml(source.date)}</small></a>`).join("");
  return `<div class="drawer-backdrop" data-close-drawer><aside class="drawer institution-drawer" role="dialog" aria-modal="true" aria-label="AI 机构档案">
    <header class="drawer-head"><div><span class="card-type"><span class="type-dot"></span>AI 机构专题 · #${institution.rank}</span><h2>${escapeHtml(institution.name)}</h2></div><button class="drawer-close" type="button" data-close-drawer aria-label="关闭">×</button></header>
    <div class="drawer-body">
      <section class="institution-profile"><div class="profile-score"><strong>${institution.score}</strong><small>综合影响力</small><span class="tier-badge tier-${escapeHtml(institution.tier)}">${escapeHtml(institution.tier)} Tier</span></div><div><p>${escapeHtml(institution.thesis)}</p><div class="institution-facts"><span class="listing-pill">${escapeHtml(institution.listing.status)}</span><span>${escapeHtml(institution.kind)}</span><span>${escapeHtml(institution.region)}</span><span>创立 ${escapeHtml(institution.founded)}</span></div></div></section>
      <section class="drawer-section"><h3>五维能力画像</h3><div class="dimension-list">${dimensions.map((item) => { const score = institution.dimensions?.[item.key] || 0; return `<div><span>${escapeHtml(item.label)} <small>权重 ${item.weight}%</small></span><i><b style="--score:${score}%"></b></i><strong>${score}</strong></div>`; }).join("")}</div></section>
      <section class="drawer-section"><h3>资本与上市情况</h3><div class="capital-detail"><strong>${escapeHtml(institution.capital.display)}</strong><span>${escapeHtml(institution.capital.note)}</span><small>${escapeHtml(institution.capital.asOf)} · ${escapeHtml(institution.listing.parent)} · ${escapeHtml(institution.listing.tickers)}</small>${safeUrl(institution.capital.url) ? `<a href="${escapeHtml(safeUrl(institution.capital.url))}" target="_blank" rel="noreferrer">核对资本来源 ↗</a>` : ""}</div></section>
      <section class="drawer-section"><h3>用户、月活与付费口径</h3><div class="drawer-signal-grid">${(institution.userSignals || []).map(signalValueMarkup).join("")}</div></section>
      <section class="drawer-section"><h3>主要产品与动作</h3><div class="tech-tags is-large">${(institution.products || []).map((item) => `<span>${escapeHtml(item)}</span>`).join("")}</div></section>
      <section class="drawer-section split-sections"><div><h3>营收与盈利</h3><ul>${(institution.financials || []).map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></div><div><h3>资源投入</h3><p>${escapeHtml(institution.investment || "未披露")}</p></div></section>
      <section class="drawer-section"><h3>掌握的关键技术</h3><div class="tech-tags is-large">${(institution.technologies || []).map((item) => `<span>${escapeHtml(item)}</span>`).join("")}</div></section>
      <section class="drawer-section"><h3>并购与资本动作</h3><div class="event-list">${(institution.ma || []).map((item) => `<article><time>${escapeHtml(item.date)}</time><div><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.note)}</p>${safeUrl(item.url) ? `<a href="${escapeHtml(safeUrl(item.url))}" target="_blank" rel="noreferrer">原始发布 ↗</a>` : ""}</div></article>`).join("")}</div></section>
      <section class="drawer-section"><h3>发展历程</h3><div class="timeline-list">${(institution.timeline || []).map((item) => `<article><time>${escapeHtml(item.date)}</time><p>${escapeHtml(item.text)}</p></article>`).join("")}</div></section>
      <section class="drawer-section"><h3>适用范围与局限</h3><div class="source-quote">${escapeHtml(institution.limits)}</div></section>
      <section class="drawer-section"><h3>原始来源</h3><div class="institution-sources">${sourceLinks}</div></section>
    </div>
  </aside></div>`;
}

function drawerMarkup() {
  if (!ui.drawer) return "";
  if (ui.drawer.kind === "institution") {
    const institution = institutionById(ui.drawer.id);
    return institution ? institutionDrawerMarkup(institution) : "";
  }
  if (ui.drawer.kind === "report") {
    const report = reportById(ui.drawer.id);
    return report ? reportDrawerMarkup(report) : "";
  }
  const card = cardById(ui.drawer.id);
  return card ? cardDrawerMarkup(card) : "";
}

function render({ preserveSearchFocus = false } = {}) {
  const search = document.getElementById("global-search");
  const selection = preserveSearchFocus && search ? [search.selectionStart, search.selectionEnd] : null;
  quoteModule?.cleanup(); quoteModule = null;
  app.className = "shell";
  app.innerHTML = `<header class="topbar">
    <div class="brand"><span class="brand-mark">C</span><span class="brand-copy"><span class="brand-title">AI 行业情报站</span><span class="brand-subtitle">Authoritative reports · Evidence cards</span></span></div>
    <label class="global-search"><span class="sr-only">搜索当前栏目中的机构、报告、语录与观点</span><input id="global-search" type="search" value="${escapeHtml(ui.query)}" placeholder="搜索当前栏目：机构、报告、语录或观点…" /><span class="search-hint">⌘ K</span></label>
    <div class="top-actions"><button class="ghost-button" type="button" data-export>导出备份</button><button class="ghost-button" type="button" data-import>导入备份</button><button class="soft-button" type="button" data-sync>同步最新</button><input id="backup-file" class="sr-only" type="file" accept="application/json,.json" /></div>
  </header>
  <div class="layout">${navMarkup()}<main class="main ${isQuoteView() ? "ideas-main" : ""}">${isQuoteView() ? "" : heroMarkup()+summaryMarkup()}${contentMarkup()}</main></div>${drawerMarkup()}`;
  bindEvents();
  const quoteRoot = document.getElementById("quote-module");
  if (quoteRoot) quoteModule = mountQuoteModule(quoteRoot, {
    data: quoteFeed, view: ui.view, search: ui.query, state: quoteModuleState,
    onNavigate: navigateView,
    resolveRelatedReports: (quote) => (quote.relatedReportIds || []).map(reportById).filter(Boolean),
    onOpenReport: (id) => openDrawer("report", id),
    onSearch(value) { ui.query = value; const globalInput = document.getElementById("global-search"); if (globalInput) globalInput.value = value; },
  });
  if (selection) {
    const next = document.getElementById("global-search");
    next?.focus({ preventScroll: true });
    next?.setSelectionRange(selection[0], selection[1]);
  }
}

function openDrawer(kind, id) {
  ui.drawer = { kind, id };
  render();
  document.querySelector(".drawer-close")?.focus();
}

async function fetchUrlContent(url) {
  const safe = safeUrl(url);
  if (!safe) throw new Error("网址格式不正确");
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(safe, { signal: controller.signal });
    if (!response.ok) throw new Error(`网页返回 HTTP ${response.status}`);
    const type = response.headers.get("content-type") || "";
    if (!type.includes("text") && !type.includes("json") && !type.includes("xml")) return { title: new URL(safe).hostname, text: "" };
    const raw = await response.text();
    const document = new DOMParser().parseFromString(raw, type.includes("html") ? "text/html" : "text/plain");
    document.querySelectorAll("script,style,noscript,svg,canvas,nav,footer,form").forEach((node) => node.remove());
    return { title: document.title || new URL(safe).hostname, text: normalizeText(document.body?.innerText || raw) };
  } finally {
    window.clearTimeout(timer);
  }
}

function isVideoUrl(url) {
  return /(youtube\.com|youtu\.be|vimeo\.com|bilibili\.com|xiaoyuzhoufm\.com|podcasts\.apple\.com)/i.test(url);
}

async function addReport(report, file = null) {
  const cards = extractKnowledgeCards(report);
  state.reports.push(report);
  state.cards.push(...cards);
  const linked = linkKnowledgeGraph(state.reports, state.cards);
  state.reports = linked.reports;
  state.cards = linked.cards;
  if (file) {
    try {
      await saveOriginalFile(report.id, file);
    } catch (error) {
      report.extractionError = [report.extractionError, `原始文件保存失败：${error.message}`].filter(Boolean).join("；");
    }
  }
  await persist();
  return report;
}

async function handleIngest(event) {
  event.preventDefault();
  if (ui.ingestBusy) return;
  const captured = {
    text: document.getElementById("ingest-text")?.value?.trim() || "",
    url: document.getElementById("ingest-url")?.value?.trim() || "",
    urlText: document.getElementById("ingest-url-text")?.value?.trim() || "",
    files: [...ui.pendingFiles],
  };
  ui.ingestBusy = true;
  ui.ingestStatus = "正在读取与抽取…";
  render();
  const created = [];
  try {
    if (ui.ingestMode === "text") {
      const body = captured.text;
      if (!body) throw new Error("请先贴上一段报告、内容或字幕");
      const report = createReportRecord({ title: inferTitle(body), body, kind: "text", source: "粘贴内容" });
      created.push(await addReport(report));
    } else if (ui.ingestMode === "url") {
      const url = captured.url;
      let body = captured.urlText;
      if (!safeUrl(url)) throw new Error("请贴上完整的 http:// 或 https:// 网址");
      let title = new URL(url).hostname;
      let extractionError = "";
      if (!body) {
        try {
          const fetched = await fetchUrlContent(url);
          body = fetched.text;
          title = fetched.title;
        } catch {
          extractionError = isVideoUrl(url) ? "影片网址已保存；请在编辑区补贴字幕，才能抽取可核对的知识卡。" : "网址已保存；该站限制浏览器直接读取，请在编辑区补贴正文后重新抽取。";
        }
      }
      const report = createReportRecord({ title, body, url, kind: isVideoUrl(url) ? "video" : "url", source: "网址导入", extractionError });
      created.push(await addReport(report));
    } else {
      if (!captured.files.length) throw new Error("请先选择或拖入至少一个档案");
      for (const [index, file] of captured.files.slice(0, 12).entries()) {
        ui.ingestStatus = `正在处理 ${index + 1}/${Math.min(captured.files.length, 12)} · ${file.name}`;
        document.getElementById("ingest-status").textContent = ui.ingestStatus;
        const extracted = await extractFile(file, (message) => {
          ui.ingestStatus = message;
          const status = document.getElementById("ingest-status");
          if (status) status.textContent = message;
        });
        const report = createReportRecord({
          title: extracted.title || file.name,
          body: extracted.text,
          kind: extracted.kind,
          file,
          source: "本机档案",
          extractionError: extracted.error || (extracted.needsTranscript ? "原始档案已保存；此格式需要补贴文字或字幕后再抽取。" : ""),
        });
        created.push(await addReport(report, file));
      }
    }
    ui.pendingFiles = [];
    ui.view = "cards";
    ui.category = "all";
    ui.drawer = created.length === 1 ? { kind: "report", id: created[0].id } : null;
    ui.ingestStatus = `完成 · 新增 ${created.length} 份报告`;
    showToast(`已加入 ${created.length} 份报告，并抽取 ${created.reduce((sum, report) => sum + cardCount(report.id), 0)} 张关键卡`);
  } catch (error) {
    ui.ingestStatus = error.message || "处理失败，请重试";
    showToast(ui.ingestStatus);
  } finally {
    ui.ingestBusy = false;
    render();
  }
}

function bindEvents() {
  document.querySelectorAll("[data-view]").forEach((button) => button.addEventListener("click", () => {
    navigateView(button.dataset.view);
  }));
  document.querySelectorAll("[data-category]").forEach((button) => button.addEventListener("click", () => {
    ui.category = button.dataset.category;
    ui.view = "reports";
    history.pushState(null, "", "#reports");
    ui.drawer = null;
    render();
  }));
  document.querySelectorAll("[data-ingest-mode]").forEach((button) => button.addEventListener("click", () => {
    ui.ingestMode = button.dataset.ingestMode;
    ui.ingestStatus = ui.ingestMode === "file" ? "档案只保存在当前浏览器" : "粘贴内容后会自动保留证据位置";
    render();
  }));
  document.querySelectorAll("[data-open-report]").forEach((element) => element.addEventListener("click", (event) => {
    event.stopPropagation();
    openDrawer("report", element.dataset.openReport);
  }));
  document.querySelectorAll("[data-open-card]").forEach((element) => element.addEventListener("click", (event) => {
    event.stopPropagation();
    openDrawer("card", element.dataset.openCard);
  }));
  document.querySelectorAll("[data-open-institution]").forEach((element) => element.addEventListener("click", (event) => {
    event.stopPropagation();
    openDrawer("institution", element.dataset.openInstitution);
  }));
  document.querySelectorAll("[data-close-drawer]").forEach((element) => element.addEventListener("click", (event) => {
    if (event.target.closest(".drawer") && !event.target.matches("[data-close-drawer]")) return;
    ui.drawer = null;
    render();
  }));
  document.getElementById("ingest-form")?.addEventListener("submit", handleIngest);
  document.getElementById("global-search")?.addEventListener("input", (event) => {
    ui.query = event.target.value;
    if (quoteModule) { quoteModule.setSearch(ui.query); return; }
    render({ preserveSearchFocus: true });
  });
  document.getElementById("type-filter")?.addEventListener("change", (event) => { ui.type = event.target.value; render(); });
  document.getElementById("sort-filter")?.addEventListener("change", (event) => { ui.sort = event.target.value; render(); });
  document.getElementById("institution-sort")?.addEventListener("change", (event) => { ui.institutionSort = event.target.value; render(); });
  document.querySelectorAll("[data-institution-region]").forEach((button) => button.addEventListener("click", () => {
    ui.institutionRegion = button.dataset.institutionRegion;
    render();
  }));

  const fileInput = document.getElementById("ingest-files");
  fileInput?.addEventListener("change", () => {
    ui.pendingFiles = [...fileInput.files].slice(0, 12);
    ui.ingestStatus = ui.pendingFiles.length ? `已选 ${ui.pendingFiles.length} 个档案` : "尚未选择档案";
    render();
  });
  const dropZone = document.getElementById("drop-zone");
  dropZone?.addEventListener("dragover", (event) => { event.preventDefault(); dropZone.classList.add("is-dragging"); });
  dropZone?.addEventListener("dragleave", () => dropZone.classList.remove("is-dragging"));
  dropZone?.addEventListener("drop", (event) => {
    event.preventDefault();
    ui.pendingFiles = [...event.dataTransfer.files].slice(0, 12);
    ui.ingestStatus = `已选 ${ui.pendingFiles.length} 个档案`;
    render();
  });

  document.querySelector("[data-sync]")?.addEventListener("click", async () => { await Promise.all([syncDailyFeed(), loadQuoteFeed()]); render(); });
  document.querySelector("[data-retry-quotes]")?.addEventListener("click", async () => { await loadQuoteFeed(); render(); });
  document.querySelector("[data-export]")?.addEventListener("click", () => exportState(state));
  document.querySelector("[data-import]")?.addEventListener("click", () => document.getElementById("backup-file")?.click());
  document.getElementById("backup-file")?.addEventListener("change", async (event) => {
    try {
      const imported = await importStateFile(event.target.files[0]);
      state = { ...state, ...imported };
      purgeLegacyStudioContent();
      const linked = linkKnowledgeGraph(state.reports || [], state.cards || []);
      state.reports = linked.reports;
      state.cards = linked.cards;
      await persist();
      showToast("备份已导入");
      render();
    } catch (error) {
      showToast(error.message || "备份导入失败");
    }
  });

  document.getElementById("report-editor")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const report = reportById(event.currentTarget.dataset.reportId);
    const form = new FormData(event.currentTarget);
    report.title = String(form.get("title") || report.title).trim();
    report.category = String(form.get("category") || report.category);
    report.tags = String(form.get("tags") || "").split(/[,，]/).map((tag) => tag.trim()).filter(Boolean).slice(0, 12);
    report.body = normalizeText(form.get("body") || "");
    report.updatedAt = new Date().toISOString();
    report.userEdited = true;
    state.cards = state.cards.filter((card) => card.reportId !== report.id || card.userEdited);
    state.cards.push(...extractKnowledgeCards(report).filter((card) => !state.cards.some((item) => item.id === card.id)));
    const linked = linkKnowledgeGraph(state.reports, state.cards);
    state.reports = linked.reports;
    state.cards = linked.cards;
    await persist();
    showToast("报告已保存，关键卡已重新抽取");
    render();
  });
  document.getElementById("card-editor")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const card = cardById(event.currentTarget.dataset.cardId);
    const form = new FormData(event.currentTarget);
    card.title = String(form.get("title") || card.title).trim();
    card.type = String(form.get("type") || card.type);
    card.label = TYPE_LABELS[card.type];
    card.summary = String(form.get("summary") || "").trim();
    card.metric = String(form.get("metric") || "").trim();
    card.tags = String(form.get("tags") || "").split(/[,，]/).map((tag) => tag.trim()).filter(Boolean).slice(0, 12);
    card.userEdited = true;
    const linked = linkKnowledgeGraph(state.reports, state.cards);
    state.reports = linked.reports;
    state.cards = linked.cards;
    await persist();
    showToast("关键卡已保存");
    render();
  });
  document.querySelector("[data-archive-report]")?.addEventListener("click", async (event) => {
    const report = reportById(event.currentTarget.dataset.archiveReport);
    report.archived = !report.archived;
    await persist();
    ui.drawer = null;
    showToast(report.archived ? "报告已归档" : "报告已恢复");
    render();
  });
  document.querySelector("[data-delete-report]")?.addEventListener("click", async (event) => {
    const id = event.currentTarget.dataset.deleteReport;
    const report = reportById(id);
    if (!window.confirm(`永久删除「${report.title}」及其关键卡？此操作无法撤销。`)) return;
    state.reports = state.reports.filter((item) => item.id !== id);
    state.cards = state.cards.filter((card) => card.reportId !== id);
    await deleteOriginalFile(id);
    await persist();
    ui.drawer = null;
    showToast("报告与关键卡已删除");
    render();
  });
  document.querySelector("[data-delete-card]")?.addEventListener("click", async (event) => {
    const id = event.currentTarget.dataset.deleteCard;
    state.cards = state.cards.filter((card) => card.id !== id);
    const linked = linkKnowledgeGraph(state.reports, state.cards);
    state.reports = linked.reports;
    state.cards = linked.cards;
    await persist();
    ui.drawer = null;
    showToast("关键卡已删除");
    render();
  });
  document.querySelector("[data-open-original]")?.addEventListener("click", async (event) => {
    const record = await loadOriginalFile(event.currentTarget.dataset.openOriginal);
    if (!record?.blob) { showToast("当前浏览器中找不到原始档案"); return; }
    const url = URL.createObjectURL(record.blob);
    window.open(url, "_blank", "noopener,noreferrer");
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  });
}

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && ui.drawer) { ui.drawer = null; render(); }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    document.getElementById("global-search")?.focus();
  }
});

async function init() {
  const saved = await loadState();
  if (saved?.reports && saved?.cards) state = { ...state, ...saved };
  purgeLegacyStudioContent();
  await Promise.all([syncDailyFeed({ quiet: true }), loadInstitutionFeed(), loadQuoteFeed()]);
  ensureCategories();
  ui.view = routeView();
  render();
  window.addEventListener("hashchange", () => { ui.view = routeView(); ui.category = "all"; ui.drawer = null; render(); });
  window.setInterval(() => Promise.all([syncDailyFeed({ quiet: true }), loadQuoteFeed()]).then(() => { if (!isQuoteView() && !ui.drawer) render(); }), 60 * 60 * 1000);
}

init().catch((error) => {
  app.className = "app-loading";
  app.innerHTML = `<div class="loading-mark">!</div><p>知识库启动失败：${escapeHtml(error.message)}</p>`;
});
