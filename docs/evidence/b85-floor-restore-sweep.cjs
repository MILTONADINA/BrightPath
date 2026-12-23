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
  /provide:\s*([A-Za-z0-9_]*(?:Service|Facade))\s*,\s*useValue:\s*\{\s*\}/g;
// Verdict for one list expression: NON-EMPTY, POPULATED-LATER (starts empty,
// filled by push or assignment), EMPTY or UNRESOLVED.
function judge(sf, expr) {
  const all = [];
  const collect = (n) => {
    all.push(n);
    ts.forEachChild(n, collect);
  };
  collect(sf);
  const named = (name) =>
    all.filter(
      (n) =>
        (ts.isVariableDeclaration(n) || ts.isFunctionDeclaration(n)) &&
        n.name &&
        ts.isIdentifier(n.name) &&
        n.name.text === name,
    );
  const worst = (list) =>
    ['EMPTY', 'UNRESOLVED', 'POPULATED-LATER', 'NON-EMPTY'].find((v) =>
      list.includes(v),
    ) || 'UNRESOLVED';
  const unwrap = (e) =>
    e &&
    (ts.isAsExpression(e) ||
      ts.isParenthesizedExpression(e) ||
      ts.isNonNullExpression(e) ||
      ts.isAwaitExpression(e) ||
      (ts.isSatisfiesExpression && ts.isSatisfiesExpression(e)))
      ? unwrap(e.expression)
      : e;
  const returns = (fn) => {
    if (!fn.body) return [];
    if (!ts.isBlock(fn.body)) return [fn.body];
    const out = [];
    const visit = (n) => {
      if (ts.isReturnStatement(n) && n.expression) out.push(n.expression);
      if (!ts.isFunctionLike(n)) ts.forEachChild(n, visit);
    };
    ts.forEachChild(fn.body, visit);
    return out;
  };
  const functionsNamed = (name) =>
    named(name)
      .map((d) => (ts.isFunctionDeclaration(d) ? d : unwrap(d.initializer)))
      .filter((f) => f && ts.isFunctionLike(f));
  // Every expression that can be the value of `e`, followed to a literal.
  const values = (e, depth) => {
    e = unwrap(e);
    if (!e || depth > 6) return [];
    if (ts.isIdentifier(e)) {
      const out = named(e.text).flatMap((d) =>
        ts.isVariableDeclaration(d) && d.initializer
          ? values(d.initializer, depth + 1)
          : [],
      );
      for (const n of all)
        if (
          ts.isBinaryExpression(n) &&
          n.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
          ts.isIdentifier(n.left) &&
          n.left.text === e.text
        )
          out.push(...values(n.right, depth + 1));
      return out;
    }
    if (ts.isCallExpression(e) && ts.isIdentifier(e.expression))
      return functionsNamed(e.expression.text).flatMap((f) =>
        returns(f).flatMap((r) => values(r, depth + 1)),
      );
    if (ts.isPropertyAccessExpression(e))
      return values(e.expression, depth + 1).flatMap((v) => {
        if (!ts.isObjectLiteralExpression(v)) return [];
        const p = v.properties.find(
          (q) => q.name && q.name.getText() === e.name.text,
        );
        if (!p) return [];
        if (ts.isPropertyAssignment(p)) return values(p.initializer, depth + 1);
        if (ts.isShorthandPropertyAssignment(p))
          return values(p.name, depth + 1);
        return [];
      });
    return [e];
  };
  const filled = (name) =>
    new RegExp(
      `\\b${name}(\\.push\\(|\\[[^\\]]+\\]\\s*=|\\.[A-Za-z_]+\\s*=[^=])`,
    ).test(sf.text) || new RegExp(`Object\\.assign\\(${name}\\b`).test(sf.text);
  const verdict = (e, depth) => {
    e = unwrap(e);
    if (!e || depth > 6) return 'UNRESOLVED';
    if (ts.isArrayLiteralExpression(e) || ts.isObjectLiteralExpression(e)) {
      const members = ts.isArrayLiteralExpression(e) ? e.elements : e.properties;
      const own = members.filter(
        (m) => !ts.isSpreadElement(m) && !ts.isSpreadAssignment(m),
      );
      if (own.length) return 'NON-EMPTY';
      if (!members.length) return 'EMPTY';
      const spread = members.map((m) => verdict(m.expression, depth + 1));
      return spread.includes('NON-EMPTY') ? 'NON-EMPTY' : worst(spread);
    }
    if (ts.isCallExpression(e)) {
      const callee = e.expression;
      if (ts.isPropertyAccessExpression(callee)) {
        const owner = callee.expression.getText();
        if (owner === 'Object') return verdict(e.arguments[0], depth + 1);
        if (['map', 'filter', 'slice', 'flatMap'].includes(callee.name.text))
          return verdict(callee.expression, depth + 1);
      }
    }
    if (ts.isIdentifier(e)) {
      const found = values(e, depth).map((v) => verdict(v, depth + 1));
      if (found.length) {
        const out = worst(found);
        return out === 'EMPTY' && filled(e.text) ? 'POPULATED-LATER' : out;
      }
      // A callback parameter of `list.forEach(...)`: judge the list's members.
      let n = e;
      while (n.parent) {
        n = n.parent;
        if (
          ts.isFunctionLike(n) &&
          n.parameters.some((p) => p.name.getText() === e.text) &&
          ts.isCallExpression(n.parent) &&
          ts.isPropertyAccessExpression(n.parent.expression)
        ) {
          const list = values(n.parent.expression.expression, depth + 1);
          const members = list.flatMap((l) =>
            ts.isArrayLiteralExpression(l) ? [...l.elements] : [],
          );
          return members.length
            ? worst(members.map((m) => verdict(m, depth + 1)))
            : 'UNRESOLVED';
        }
      }
      return 'UNRESOLVED';
    }
    const found = values(e, depth);
    if (found.length && found[0] !== e)
      return worst(found.map((v) => verdict(v, depth + 1)));
    return 'UNRESOLVED';
  };
  return verdict(expr, 0);
}

const tally = {};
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
  const before = rows.length;
  const bags = decls.get('serviceMockBags');
  const count = (v) => (tally[v] = (tally[v] || 0) + 1);
  if (bags) {
    // Checked at run time: the helper asserts non-empty, or the list is used
    // for a positive "these calls happened" comparison that empty would fail.
    count('BAGS');
    rows.push(`${rel}:${lineOf(bags)} | RUNTIME | serviceMockBags()`);
  }
  for (const [node, expr] of found) {
    const list = expr.getText().replace(/\s+/g, ' ').slice(0, 70);
    const v = judge(sf, expr);
    count(v);
    rows.push(`${rel}:${lineOf(node)} | ${v} | ${list}`);
  }
  if (rows.length === before) continue;
  const hits = [...source.matchAll(BARE)].map(
    (m) => `L${source.slice(0, m.index).split('\n').length} ${m[1]}`,
  );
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
console.log(JSON.stringify(tally));
console.log(rows.filter((r) => /\| (EMPTY|UNRESOLVED) \|/.test(r)).join('\n'));
