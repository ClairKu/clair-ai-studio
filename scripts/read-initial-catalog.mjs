import { parseAst } from "vite";

// Read literal catalog fields without executing the application. Quoting a key
// or putting multiple objects on one line must not change the release checks.
function fields(node) {
  if (node?.type !== "ObjectExpression") throw new Error("目录项必须为对象字面量");
  const result = new Map();
  for (const prop of node.properties) {
    const key = prop.key?.name ?? prop.key?.value;
    if (prop.type !== "Property" || prop.kind !== "init" || prop.computed ||
        typeof key !== "string" || result.has(key)) {
      throw new Error("目录中存在动态或重复字段");
    }
    result.set(key, prop.value);
  }
  return result;
}

export function readInitialCatalog(source) {
  const state = parseAst(source).body
    .filter(node => node.type === "VariableDeclaration")
    .flatMap(node => node.declarations)
    .find(node => node.id.name === "initialState");
  const catalog = fields(state?.init);
  function rows(name, keys) {
    const list = catalog.get(name);
    if (list?.type !== "ArrayExpression") throw new Error("缺少初始目录：" + name);
    return list.elements.map(item => {
      const values = fields(item);
      return Object.fromEntries(keys.map(key => {
        const node = values.get(key);
        if (!node && key === "preview") return [key, ""];
        if (node?.type !== "Literal" || typeof node.value !== "string" ||
            (key === "id" && !node.value.trim())) {
          throw new Error("目录缺少静态字段：" + name + "." + key);
        }
        return [key, node.value];
      }));
    });
  }
  return {
    groups: rows("groups", ["id", "name"]),
    reports: rows("reports", ["id", "url", "preview", "access"]),
  };
}
