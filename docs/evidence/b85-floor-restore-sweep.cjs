// Sweep for "no service was called" checks that cannot fail (b85 floor restore,
// AC4). Usage: node b85-floor-restore-sweep.cjs <checkout> <output.txt>
//
// Lists (1) every backend spec site that asserts "not called" by walking a LIST
// of doubles, plus every serviceMockBags() helper, with the list declaration,
// and (2) which of those files also wire a bare {} service double, which the
// list may not cover. Static: a partly filled double is not detected.
const fs = require('fs');
const path = require('path');
const [root, out] = process.argv.slice(2);
const ts = require(path.join(root, 'backend/node_modules/typescript'));

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return walk(p);
    return /\.(spec|test|spec-helper)\.ts$/.test(e.name) ? [p] : [];
  });

const NOT_CALLED = /not\s*\.\s*toHaveBeenCalled|toHaveBeenCalledTimes\(0\)/;
const BARE =
  /provide:\s*([A-Za-z0-9_]*(?:Service|Facade))\s*,\s*useValue:\s*\{\s*\}/;
const rows = [];
const bare = [];
let scanned = 0;
for (const file of walk(path.join(root, 'backend/src')).sort()) {
  scanned += 1;
  const source = fs.readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const decls = new Map();
  const found = [];
  const visit = (node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
      if (!decls.has(node.name.text)) decls.set(node.name.text, node);
    }
    if (ts.isForOfStatement(node) && NOT_CALLED.test(node.statement.getText()))
      found.push([node, node.expression]);
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      ['forEach', 'every', 'map'].includes(node.expression.name.text) &&
      node.arguments.some(
        (a) =>
          NOT_CALLED.test(a.getText()) || /mock\.calls\.length/.test(a.getText()),
      )
    )
      found.push([node, node.expression.expression]);
    ts.forEachChild(node, visit);
  };
  visit(sf);
  const rel = path.relative(root, file);
  const lineOf = (n) => sf.getLineAndCharacterOfPosition(n.getStart()).line + 1;
  const describeName = (name) => {
    const d = decls.get(name);
    if (!d || !d.initializer) return 'declared as a parameter or import';
    return `L${lineOf(d)} ${d.initializer.getText().replace(/\s+/g, ' ').slice(0, 90)}`;
  };
  const before = rows.length;
  const bags = decls.get('serviceMockBags');
  if (bags)
    rows.push(`${rel}:${lineOf(bags)} | BAGS | ${describeName('serviceMockBags')}`);
  for (const [node, expr] of found) {
    const names = expr.getText().match(/[A-Za-z_][A-Za-z0-9_]*/g) || [];
    const base = names[0] === 'Object' ? names[2] : names[0];
    const list = expr.getText().replace(/\s+/g, ' ').slice(0, 70);
    rows.push(`${rel}:${lineOf(node)} | ${list} | ${describeName(base)}`);
  }
  if (rows.length === before) continue;
  const hits = source.split('\n').flatMap((line, i) => {
    const m = line.match(BARE);
    return m ? [`L${i + 1} ${m[1]}`] : [];
  });
  if (hits.length) bare.push(`${rel} | ${hits.join(', ')}`);
}
const files = [...new Set(rows.map((r) => r.split(':')[0]))];
fs.writeFileSync(
  out,
  [
    `spec files scanned: ${scanned}; files with a list check: ${files.length}; list sites: ${rows.length}`,
    '',
    '## Files that also wire a bare {} service (each reviewed by hand)',
    ...bare,
    '',
    '## Every list site',
    ...rows,
    '',
  ].join('\n'),
);
console.log(
  `scanned ${scanned}; files ${files.length}; sites ${rows.length}; bare-service files ${bare.length}`,
);
