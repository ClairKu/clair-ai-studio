import assert from "node:assert/strict";
import { readFile, mkdtemp, mkdir, writeFile, rm, symlink } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import vm from "node:vm";
import test from "node:test";
import { validateBindingTrendSnapshot, readPrivateBindingTrend } from "../scripts/qianwen-refresh/binding-trend.mjs";

const root = resolve(import.meta.dirname, "..");
const report = "public/reports/qianwen-user-acquisition-dashboard";
const app = await readFile(join(root, report, "app.js"), "utf8");
const data = JSON.parse(await readFile(join(root, report, "data/latest.json"), "utf8"));
const inputPath = process.env.QW_BINDING_TREND_PRIVATE_INPUT;
const trend = JSON.parse(await readFile(inputPath, "utf8"));
const binding = JSON.parse(await readFile(join(root, report, "data/binding-receipt.json"), "utf8"));
const copy = (value) => structuredClone(value);
const sha = (value) => createHash("sha256").update(value).digest("hex");
const cutoff = data.meta.data_cutoff;

function harness({ source = app, input = trend, receipt = binding, atomic = true } = {}) {
  const nodes = new Map();
  class UnobservedIntersectionObserver { observe() {} disconnect() {} }
  const node = (id) => {
    if (!nodes.has(id)) nodes.set(id, { textContent: "", innerHTML: "", value: "", options: [{}, {}], dataset: {}, listeners: {},
      style: { setProperty() {} }, classList: { toggle() {}, add() {}, remove() {} },
      querySelector: (part) => node(`${id} ${part}`), querySelectorAll: () => [],
      addEventListener(event, callback) { this.listeners[event] = callback; }, setAttribute() {}, focus() {}, select() {},
      close() {}, showModal() {}, insertAdjacentHTML(position, html) { this.innerHTML += html; },
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 1040, height: 458 }) });
    return nodes.get(id);
  };
  node("#analysis-title").textContent = "千问引流且慢用户增长走势图";
  const context = vm.createContext({ console, Intl, URL, URLSearchParams, TextEncoder, TextDecoder, structuredClone,
    IntersectionObserver: UnobservedIntersectionObserver,
    document: { querySelector: node, querySelectorAll: () => [], documentElement: { dataset: {} } },
    window: { QIANWEN_BINDING_TREND: copy(input), QIANWEN_BINDING_ATOMIC: atomic,
      IntersectionObserver: UnobservedIntersectionObserver, location: { hash: "", search: "" },
      matchMedia: () => ({ matches: false }), clearTimeout() {}, setTimeout() {}, addEventListener() {}, requestAnimationFrame(fn) { fn(); } },
    fetch: async () => ({ ok: true, json: async () => typeof receipt === "function" ? receipt() : copy(receipt) }),
  });
  vm.runInContext(`window.QIANWEN_BINDING_TREND_VALIDATE = ${validateBindingTrendSnapshot.toString()};`, context);
  vm.runInContext(source.replace(/\ninit\(\);\s*$/, "\n"), context);
  context.input = copy(data);
  vm.runInContext("render(input)", context);
  return { run: (code) => vm.runInContext(code, context), node,
    activate: () => vm.runInContext("applyBindingReceipt()", context),
    snapshot: () => Object.fromEntries([...nodes].map(([key, value]) => [key, { text: value.textContent, html: value.innerHTML, value: value.value }])),
    dataHash: () => sha(JSON.stringify(context.input)),
    submitRange: (value) => { node("#range-input").value = value; return node("#range-form").listeners.submit({ preventDefault() {} }); } };
}

test("approved 130 real days close exactly to the independently dated receipt", () => {
  assert.equal(validateBindingTrendSnapshot(trend, binding, cutoff), trend);
  assert.equal(trend.as_of, "2026-12-10T09:47:00+08:00");
  assert.equal(trend.daily.length, 130);
  assert.equal(trend.daily[0].date, "2026-08-03");
  assert.equal(trend.daily.at(-1).date, "2026-12-10");
  assert.deepEqual([trend.metrics.bound_accounts, trend.metrics.new_accounts, trend.metrics.existing_accounts], [22867, 20963, 1904]);
  assert.equal(trend.daily.at(-1).partial, true);
  assert.ok(!trend.daily.some((row) => row.date === "2026-12-11"));
});

test("strict schema, date coverage, daily/cumulative arithmetic and binding identity reject defects", () => {
  const changes = [
    (v) => { v.extra = "PII-not-allowed"; }, (v) => { v.metrics.user_id = "private"; },
    (v) => { v.daily[0].raw = "not-allowed"; }, (v) => { v.daily.pop(); },
    (v) => { v.daily[5].date = v.daily[4].date; }, (v) => { v.daily[5].new_accounts_today += 1; },
    (v) => { v.daily[8].cumulative_existing_accounts += 1; }, (v) => { v.daily[1].bound_accounts_today = null; },
    (v) => { v.daily[1].bound_accounts_today = 1.5; }, (v) => { v.daily[1].bound_accounts_today = Number.MAX_SAFE_INTEGER + 1; },
    (v) => { v.daily[0].partial = true; }, (v) => { v.daily.at(-1).partial = false; },
    (v) => { v.as_of = "2026-12-11T09:47:00+08:00"; }, (v) => { v.as_of = "2026-11-31T09:47:00+08:00"; },
    (v) => { v.metrics.bound_accounts += 1; }, (v) => { v.metrics.missing_registration_time = null; },
    (v) => { v.timezone = "UTC"; }, (v) => { v.window_start_at = "2026-08-10T00:00:00+08:00"; },
  ];
  for (const change of changes) { const bad = copy(trend); change(bad); assert.throws(() => validateBindingTrendSnapshot(bad, binding, cutoff)); }
  for (const bad of [null, { ...binding, as_of: "2026-12-11T09:47:00+08:00" }, { ...binding, bound_accounts: 22868 }, { ...binding, account: "private" }]) {
    assert.throws(() => validateBindingTrendSnapshot(trend, bad, cutoff));
  }
});

test("equal/newer complete snapshots take precedence over the independent trend", () => {
  assert.equal(validateBindingTrendSnapshot(trend, null, trend.as_of), null);
  assert.equal(validateBindingTrendSnapshot(trend, null, "2026-12-11T12:00:00+08:00"), null);
});

test("header, default readout, chart, table and range selector activate together at 12/10", async () => {
  const ui = harness(); const before = ui.dataHash(); await ui.activate();
  assert.equal(ui.node("#bound-total").textContent, "22,867");
  assert.equal(ui.run("currentRows.length"), 130);
  assert.equal(ui.run("viewState.selectedDate"), "2026-12-10");
  assert.equal(ui.run("viewState.end"), "2026-12-10");
  assert.deepEqual(Array.from(ui.run("[currentRows.at(-1).window_cumulative_bound,currentRows.at(-1).window_cumulative_new,currentRows.at(-1).window_cumulative_existing]")), [22867, 20963, 1904]);
  assert.equal(ui.node("#value-bound").textContent, "22,867");
  assert.equal(ui.node("#value-new").textContent, "20,963");
  assert.equal(ui.node("#value-existing").textContent, "1,904");
  assert.match(ui.node("#trend-chart").innerHTML, /data-date="2026-12-10"/);
  assert.match(ui.node("#daily-table").innerHTML, /data-date="2026-12-10"/);
  assert.match(ui.node("#range-hint").textContent, /2026\/12\/10/);
  assert.match(ui.node("#bound-context").textContent, /130 天/);
  assert.match(ui.node("#data-footnote").textContent, /12月10日.*09:47/);
  assert.equal(ui.node("#analysis-title").textContent,"千问引流且慢用户增长走势图");
  assert.ok(ui.node("#bound-context").textContent.includes(ui.run(`formatClock(${JSON.stringify(trend.as_of)})`)));
  assert.equal(ui.dataHash(), before, "complete meta/segments/App/profile/question data cannot be overwritten");
});

test("a historical date actively chosen before activation remains selected", async () => {
  const ui = harness(); ui.run('applySelectedDate("2026-11-20",{userInitiated:true})'); await ui.activate();
  assert.equal(ui.run("viewState.selectedDate"), "2026-11-20");
  assert.equal(ui.node("#value-bound").textContent, trend.daily.find((row) => row.date === "2026-11-20").cumulative_bound_accounts.toLocaleString("zh-CN"));
});

test("historical custom ranges remain intentional while presets use the full new day source", async () => {
  const ui = harness(); ui.run("bindInteractions()"); ui.submitRange("2026/11/10-2026/11/20"); await ui.activate();
  assert.equal(ui.run("viewState.start"), "2026-11-10"); assert.equal(ui.run("viewState.end"), "2026-11-20");
  assert.equal(ui.run("currentRows.length"), 11);
  for (const [range, first, count] of [["last-7", "2026-12-04", 7], ["last-30", "2026-11-11", 30], ["mtd", "2026-12-01", 10]]) {
    ui.run(`viewState.range=${JSON.stringify(range)};renderView()`);
    assert.equal(ui.run("currentRows[0].date"), first); assert.equal(ui.run("currentRows.at(-1).date"), "2026-12-10");
    assert.equal(ui.run("currentRows.length"), count);
  }
});

test("custom dates after old 11/24 are accepted and serialized/sorted only from the selected new rows", async () => {
  const ui = harness(); ui.run("bindInteractions()"); await ui.activate(); ui.submitRange("2026/11/25-2026/12/10");
  assert.equal(ui.run("viewState.range"), "custom"); assert.equal(ui.run("currentRows.length"), 16);
  const rows = JSON.parse(ui.run("JSON.stringify(currentRows)"));
  assert.equal(rows[0].date, "2026-11-25"); assert.equal(rows.at(-1).date, "2026-12-10");
  assert.equal([...rows].sort((a,b) => b.date.localeCompare(a.date))[0].date, "2026-12-10");
  assert.equal(rows.at(-1).window_cumulative_bound, rows.reduce((sum, row) => sum + row.bound_accounts_today, 0));
  assert.equal(rows.at(-1).cumulative_bound_accounts, 22867);
  const csv = rows.map((row) => [row.date,row.bound_accounts_today,row.window_cumulative_bound].join(",")).join("\n");
  assert.ok(csv.includes("2026-12-10,")); assert.ok(!csv.includes("2026-11-24,"));
});

test("App, conversion, profile and questions keep old denominators and dates", async () => {
  const ui = harness(); await ui.activate();
  assert.equal(ui.run("currentData.meta.data_cutoff"), cutoff);
  assert.equal(ui.run("currentData.daily.length"), 114);
  assert.equal(ui.node("#app-share").textContent, ui.run("formatShare(currentData.app_usage.cohorts.all.users,currentData.metrics.bound_accounts)"));
  assert.ok(ui.node("#hero-lead").textContent.includes("以下转化、App 使用及提问数据截至"));
  assert.ok(!ui.node("#hero-lead").textContent.includes("及逐日数据截至"));
  assert.ok(ui.node("#segment-title").textContent.includes(ui.run(`formatCutoff(${JSON.stringify(cutoff)})`)));
  assert.ok(ui.node("#audience-summary-copy").textContent.includes(ui.run(`formatCutoff(${JSON.stringify(cutoff)})`)));
  assert.ok(ui.node("#question-overview-note").textContent.includes(ui.run(`formatCutoff(${JSON.stringify(cutoff)})`)));
});

test("atomic mode rejects missing or invalid trend without half-updating the header", async () => {
  for (const input of [null, { ...copy(trend), as_of: "2026-12-11T09:47:00+08:00" }, { ...copy(trend), daily: trend.daily.slice(1) }]) {
    const ui = harness({ input }); await ui.activate();
    assert.equal(ui.run("bindingReceipt"), null); assert.equal(ui.run("bindingTrendSnapshot"), null);
    assert.equal(ui.node("#bound-total").textContent, data.metrics.bound_accounts.toLocaleString("zh-CN"));
    assert.equal(ui.run("currentRows.at(-1).date"), "2026-11-24");
  }
});

test("render clears the overlay/title and epoch rejects a delayed response even for the same data object", async () => {
  const ui = harness(); await ui.activate(); ui.run("render(input)");
  assert.equal(ui.run("bindingTrendSnapshot"), null); assert.equal(ui.run("bindingReceipt"), null);
  assert.equal(ui.node("#analysis-title").textContent, "千问引流且慢用户增长走势图");
  let release; const waiting = new Promise((resolve) => { release = resolve; });
  const late = harness({ receipt: () => waiting }); const pending = late.activate(); late.run("render(input)");
  release(copy(binding)); await pending;
  assert.equal(late.run("bindingReceipt"), null); assert.equal(late.run("bindingTrendSnapshot"), null);
  assert.equal(late.run("currentRows.at(-1).date"), "2026-11-24");
});

test("a synthetic newer complete snapshot truly renders instead of reusing the older trend", async () => {
  const ui = harness(); await ui.activate();
  // Synthetic unit fixture only: extend the complete snapshot with zero-binding
  // days while keeping its own population internally closed. Never persisted.
  ui.run(`(() => {
    const next=structuredClone(input), cut="2026-12-11T12:00:00+08:00";
    const last=next.daily.at(-1); last.partial=false;
    for(let date=nextDate(last.date);date<="2026-12-11";date=nextDate(date)) next.daily.push({
      ...last,date,new_accounts_today:0,existing_accounts_today:0,unclassified_accounts_today:0,bound_accounts_today:0,
      partial:date==="2026-12-11"});
    next.meta.data_cutoff=cut;next.meta.generated_at=cut;
    next.behavior.window_end_at=cut;next.business.window_end_at=cut;next.segments.window_end_at=cut;
    next.question_insights.as_of=cut;next.question_insights.research.as_of=cut;next.app_usage.as_of=cut;
    render(next);
  })()`);
  await ui.activate();
  assert.equal(ui.run("bindingTrendSnapshot"),null);assert.equal(ui.run("bindingReceipt"),null);
  assert.equal(ui.run("currentRows.at(-1).date"),"2026-12-11");
  assert.equal(ui.node("#value-bound").textContent,data.metrics.bound_accounts.toLocaleString("zh-CN"));
  assert.equal(ui.node("#analysis-title").textContent,"千问引流且慢用户增长走势图");
});

test("normal no-trend mode matches the reviewed pre-change renderer", { skip: !process.env.QW_BINDING_TREND_BASELINE_APP }, async () => {
  const baseline = await readFile(process.env.QW_BINDING_TREND_BASELINE_APP,"utf8");
  const old = harness({ source:baseline,input:null,atomic:false }), current = harness({ input:null,atomic:false });
  assert.deepEqual(current.snapshot(),old.snapshot());
  for (const range of ["last-7","mtd","since-launch","full-window"]) {
    const expression=`viewState.range=${JSON.stringify(range)};renderView()`;
    old.run(expression); current.run(expression); assert.deepEqual(current.snapshot(),old.snapshot());
  }
});

test("private input reader forbids public paths/symlink aliases", async () => {
  const fixture=await mkdtemp(join(tmpdir(),"binding-trend-private-"));
  try {
    await mkdir(join(fixture,"public"));await mkdir(join(fixture,"docs"));
    const privateFile=join(fixture,"trend.json");await writeFile(privateFile,JSON.stringify(trend));
    assert.ok(await readPrivateBindingTrend(privateFile,binding,cutoff,fixture));
    for(const directory of ["public","docs"]) {const file=join(fixture,directory,"..trend.json");await writeFile(file,JSON.stringify(trend));await assert.rejects(readPrivateBindingTrend(file,binding,cutoff,fixture));}
    await symlink(join(fixture,"public/..trend.json"),join(fixture,"link.json"));
    await assert.rejects(readPrivateBindingTrend(join(fixture,"link.json"),binding,cutoff,fixture));
  } finally {await rm(fixture,{recursive:true,force:true});}
});

test("production encryptor refuses a newer header without its matching trend", () => {
  const result=spawnSync(process.execPath,["scripts/encrypt-qianwen-dashboard.mjs"],{
    cwd:root,env:{...process.env,QW_BINDING_TREND_PRIVATE_INPUT:""},encoding:"utf8",timeout:30000});
  assert.notEqual(result.status,0);assert.match(result.stderr,/较新绑定人数必须与同截止的完整绑定日表原子构建/);
});
