import { readFile, realpath } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";

// Self-contained: the exact same function is serialized into the encrypted page.
export function validateBindingTrendSnapshot(value, binding, snapshotCutoff) {
  const exact = (object, keys) => object && !Array.isArray(object)
    && JSON.stringify(Object.keys(object).sort()) === JSON.stringify([...keys].sort());
  const count = (number) => Number.isSafeInteger(number) && number >= 0;
  const stamp = (date) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+08:00$/.test(date || "")
    && Number.isFinite(Date.parse(date))
    && new Date(Date.parse(date) + 8 * 3600000).toISOString().slice(0, 19) + "+08:00" === date;
  if (!exact(value, ["schema_version", "as_of", "timezone", "window_start_at", "launch_at", "metrics", "daily", "latest_partial"])
    || value.schema_version !== "qianwen-binding-trend-v1" || !stamp(value.as_of)
    || value.timezone !== "Asia/Shanghai" || value.window_start_at !== "2026-08-03T00:00:00+08:00"
    || value.launch_at !== "2026-08-10T08:00:00+08:00" || value.latest_partial !== true
    || !Number.isFinite(Date.parse(snapshotCutoff))) throw new Error("绑定日表版本、窗口或日期异常");
  const metrics = value.metrics;
  if (!exact(metrics, ["bound_accounts", "new_accounts", "existing_accounts", "missing_registration_time"])
    || !Object.values(metrics).every(count)
    || metrics.bound_accounts !== metrics.new_accounts + metrics.existing_accounts + metrics.missing_registration_time) {
    throw new Error("绑定日表总人数不闭合");
  }
  const start = Date.parse("2026-08-03T00:00:00Z"), end = Date.parse(value.as_of.slice(0, 10) + "T00:00:00Z");
  if (end < start || !Array.isArray(value.daily) || !value.daily.length || value.daily.length !== (end - start) / 86400000 + 1) throw new Error("绑定日表日期不完整");
  let newTotal = 0, existingTotal = 0, unknownTotal = 0, total = 0;
  const fields = ["new_accounts_today", "existing_accounts_today", "unclassified_accounts_today", "bound_accounts_today",
    "cumulative_new_accounts", "cumulative_existing_accounts", "cumulative_unclassified_accounts", "cumulative_bound_accounts"];
  value.daily.forEach((row, index) => {
    if (!exact(row, ["date", ...fields, "partial"]) || !fields.every((field) => count(row[field]))
      || row.date !== new Date(start + index * 86400000).toISOString().slice(0, 10)
      || row.partial !== (index === value.daily.length - 1)
      || row.bound_accounts_today !== row.new_accounts_today + row.existing_accounts_today + row.unclassified_accounts_today) {
      throw new Error("绑定日表存在缺日、未知字段、日人数或非完整日错误");
    }
    newTotal += row.new_accounts_today; existingTotal += row.existing_accounts_today;
    unknownTotal += row.unclassified_accounts_today; total += row.bound_accounts_today;
    if (![newTotal, existingTotal, unknownTotal, total].every(count)
      || row.cumulative_new_accounts !== newTotal || row.cumulative_existing_accounts !== existingTotal
      || row.cumulative_unclassified_accounts !== unknownTotal || row.cumulative_bound_accounts !== total) {
      throw new Error("绑定日表累计不闭合");
    }
  });
  if (newTotal !== metrics.new_accounts || existingTotal !== metrics.existing_accounts
    || unknownTotal !== metrics.missing_registration_time || total !== metrics.bound_accounts) throw new Error("绑定日表与人数不一致");
  if (Date.parse(value.as_of) <= Date.parse(snapshotCutoff)) return null;
  if (!exact(binding, ["as_of", "bound_accounts", "new_accounts", "existing_accounts"])
    || !stamp(binding.as_of) || ![binding.bound_accounts, binding.new_accounts, binding.existing_accounts].every(count)
    || binding.bound_accounts !== binding.new_accounts + binding.existing_accounts
    || binding.as_of !== value.as_of || binding.bound_accounts !== metrics.bound_accounts
    || binding.new_accounts !== metrics.new_accounts || binding.existing_accounts !== metrics.existing_accounts
    || metrics.missing_registration_time !== 0) throw new Error("绑定日表与独立人数收据时点或母群不一致");
  return value;
}

export async function readPrivateBindingTrend(file, binding, snapshotCutoff, projectRoot) {
  if (!file) return null;
  if (!isAbsolute(file)) throw new Error("绑定日表必须使用明确的私有输入路径");
  const actual = await realpath(file), root = await realpath(projectRoot);
  for (const name of ["public", "docs"]) {
    let directory = resolve(root, name);
    try { directory = await realpath(directory); } catch (error) { if (error.code !== "ENOENT") throw error; }
    const part = relative(directory, actual);
    if (!part || (part !== ".." && !part.startsWith(".." + sep) && !isAbsolute(part))) throw new Error("绑定日表不得放在公开源或发布目录");
  }
  const bytes = await readFile(actual);
  const snapshot = validateBindingTrendSnapshot(JSON.parse(bytes.toString("utf8")), binding, snapshotCutoff);
  return snapshot === null ? null : { bytes, snapshot };
}
