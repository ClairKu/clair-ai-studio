import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readInitialCatalog } from "../scripts/read-initial-catalog.mjs";

test("initial catalog entries remain discoverable by both release validators", () => {
  const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  const registry = JSON.parse(readFileSync(new URL("../catalog/report-registry.json", import.meta.url), "utf8"));
  const semanticIds = readInitialCatalog(app).reports.map(report => report.id);
  assert.equal(new Set(semanticIds).size, semanticIds.length, "catalog IDs must be unique");
  assert.deepEqual([...semanticIds].sort(), [...registry.protectedReportIds].sort());
});

test("quoted keys, compact rows and nested metadata do not hide or invent reports", () => {
  const source = `const initialState = {groups: [{id:'a', name:'A'}], reports: [
    {"id":"a","access":"production","url":"first", tags:[{id:"nested"}]}, {id:"b",url:"second",preview:"b.png",access:"owner-private"}
  ]}; throw Error("do not execute");`;
  assert.deepEqual(readInitialCatalog(source).reports, [
    { id: "a", url: "first", preview: "", access: "production" },
    { id: "b", url: "second", preview: "b.png", access: "owner-private" },
  ]);
});

test("catalog checks reject dynamic, ambiguous or missing identifiers", () => {
  for (const field of ['id:load()', 'id:"a",id:"b"', '...entry', '["id"]:"a"', 'name:"a"']) {
    assert.throws(() => readInitialCatalog(
      `const initialState = {groups:[], reports:[{${field},url:"one",access:"production"}]};`
    ), /目录/);
  }
});
