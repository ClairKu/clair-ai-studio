import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const reportsRoot = join(root, "public", "reports");
const outputPath = join(root, "public", "search-index.json");
const hubOnly = process.argv.includes("--hub-only");
const hubId = "knowledge-report-hub";

const decodeEntities = (value) => value
  .replace(/&nbsp;/gi, " ")
  .replace(/&amp;/gi, "&")
  .replace(/&lt;/gi, "<")
  .replace(/&gt;/gi, ">")
  .replace(/&quot;/gi, '"')
  .replace(/&#39;|&apos;/gi, "'")
  .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
  .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)));

const jsonStrings = (value, output = []) => {
  if (typeof value === "string") {
    const text = value.trim();
    const structuralToken = /^[a-z][a-z0-9_-]{1,31}$/.test(text);
    if (text.length > 1 && !structuralToken) output.push(text);
  }
  else if (Array.isArray(value)) value.forEach((item) => jsonStrings(item, output));
  else if (value && typeof value === "object") {
    Object.values(value).forEach((item) => jsonStrings(item, output));
  }
  return output;
};

const visibleText = (html) => {
  const structuredText = [...html.matchAll(
    /<script\b[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )].flatMap((match) => {
    try {
      return jsonStrings(JSON.parse(match[1]));
    } catch {
      return [];
    }
  })
    .join(" ");
  return decodeEntities(`${html} ${structuredText}`
    .replace(/<!--([\s\S]*?)-->/g, " ")
    .replace(/<(script|style|svg|noscript|template)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120_000);
};

const index = {};
for (const entry of readdirSync(reportsRoot, { withFileTypes: true })) {
  if (hubOnly && entry.name !== hubId) continue;
  if (!entry.isDirectory()) continue;
  const path = join(reportsRoot, entry.name, "index.html");
  try {
    const text = visibleText(readFileSync(path, "utf8"));
    if (text) index[entry.name] = text;
  } catch {
    // A report without a readable index file stays searchable by catalog metadata.
  }
}

// Index the public report catalog through its existing workbench entry, not browser uploads.
try {
  const authority = JSON.parse(readFileSync(join(reportsRoot, "knowledge-report-hub/data/ai-industry-authority.json"), "utf8"));
  if (authority.schema !== "clair-ai-industry-authority/v1" || !Array.isArray(authority.reports)) throw new Error("Invalid AI authority catalog");
  const discoverable = authority.reports.filter((report) => !report.archived)
    .flatMap(({ title, source, category, tags }) => jsonStrings([title, source, category, tags]));
  index["knowledge-report-hub"] = `${index["knowledge-report-hub"] || "AI 行业情报站"} ${discoverable.join(" ")}`;
} catch (error) {
  if (hubOnly || error.code !== "ENOENT") throw error;
}

// Keep the public bilingual quote collection discoverable through its existing hub entry.
try {
  const quotes = JSON.parse(readFileSync(join(reportsRoot, "knowledge-report-hub/data/ai-classic-quotes.json"), "utf8"));
  if (quotes.schema !== "clair-ai-classic-quotes/v1") throw new Error("Invalid AI quotes schema");
  index["knowledge-report-hub"] = `${index["knowledge-report-hub"] || "AI 行业情报站"} AI 经典语录 人物语录 观点对照 相近相反观点 ${jsonStrings(quotes.quotes).join(" ")} ${jsonStrings(quotes.comparisons || []).join(" ")}`;
} catch (error) {
  if (hubOnly || error.code !== "ENOENT") throw error;
}

// A hub-only release must not replace other entries, including docs-only additions.
if (hubOnly) {
  const merged = [outputPath, join(root, "docs", "search-index.json")].map(path => {
    const existing = JSON.parse(readFileSync(path, "utf8"));
    if (typeof existing[hubId] !== "string" || !index[hubId]) throw new Error("Missing hub search entry");
    existing[hubId] = index[hubId];
    return [path, JSON.stringify(existing)];
  });
  for (const [path, contents] of merged) writeFileSync(path, contents);
  console.log("已同步 AI 行业情报站搜索条目，保留两个索引的其他成果。");
} else {
// Preserve searchable content for results hosted in their own repositories.
try {
  const external = JSON.parse(readFileSync(join(root, "catalog", "external-search-content.json"), "utf8"));
  for (const [id, value] of Object.entries(external)) {
    if (typeof value !== "string") throw new Error(`Invalid external search content: ${id}`);
    index[id] = value;
  }
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

writeFileSync(outputPath, `${JSON.stringify(index)}\n`);
console.log(`正文搜索索引已生成：${Object.keys(index).length} 份 HTML 成果。`);
}
