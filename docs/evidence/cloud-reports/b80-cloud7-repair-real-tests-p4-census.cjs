// Census of jest test blocks (evidence tool, read-only, local files only).
// usage: NODE_PATH=backend/node_modules node <this> [--list] <backend-src-root> <dir>...
// Counts per it()/test() block: assertion-free and only-toBeDefined; per file:
// swallowed catch (empty catch body) and unchecked casts (`as any`,
// `as unknown as`). An assertion is any call whose callee root name starts
// with expect/assert (so helper assertions such as expectRefusal count).
const ts = require('typescript');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const list = args[0] === '--list' ? args.shift() : null;
const [root, ...dirs] = args;
const files = [];
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.spec\.ts$/.test(e.name)) files.push(p);
  }
};
dirs.forEach((d) => walk(path.join(root, d)));

const t = {
  files: files.length,
  total: 0,
  assertionFree: 0,
  onlyToBeDefined: 0,
  swallowedCatch: 0,
  asAny: 0,
  asUnknownAs: 0,
};
const rootName = (call) => {
  let e = call.expression;
  while (ts.isPropertyAccessExpression(e) || ts.isCallExpression(e)) {
    e = e.expression;
  }
  return ts.isIdentifier(e) ? e.text : '';
};
// The full expect(...).matcher(...) chain enclosing an expect() call.
const chainOf = (call) => {
  let n = call;
  while (n.parent && (ts.isPropertyAccessExpression(n.parent) || ts.isCallExpression(n.parent))) {
    n = n.parent;
  }
  return n.getText();
};

for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  t.asAny += (src.match(/\bas any\b/g) || []).length;
  t.asUnknownAs += (src.match(/\bas unknown as\b/g) || []).length;
  const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true);
  const visit = (n) => {
    if (ts.isCatchClause(n) && n.block.statements.length === 0) {
      t.swallowedCatch++;
    }
    if (
      ts.isCallExpression(n) &&
      ts.isIdentifier(n.expression) &&
      ['it', 'test'].includes(n.expression.text) &&
      n.arguments[1]
    ) {
      t.total++;
      let asserts = 0;
      let nonDefined = 0;
      const scan = (m) => {
        if (
          ts.isCallExpression(m) &&
          ts.isIdentifier(m.expression) &&
          /^(expect|assert)/i.test(rootName(m))
        ) {
          asserts++;
          if (!/\.toBeDefined\(\)$/.test(chainOf(m))) nonDefined++;
        }
        ts.forEachChild(m, scan);
      };
      scan(n.arguments[1]);
      if (asserts === 0) {
        t.assertionFree++;
        if (list) {
          const { line } = sf.getLineAndCharacterOfPosition(n.getStart());
          console.log(`assertion-free ${path.relative(root, f)}:${line + 1}`);
        }
      } else if (nonDefined === 0) t.onlyToBeDefined++;
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}
console.log(JSON.stringify(t));
