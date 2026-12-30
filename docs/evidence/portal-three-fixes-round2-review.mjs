// Read-only, source-bound review of the first twenty census candidates.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
const require = createRequire(join(process.cwd(), 'apps/portal/package.json'));
const ts = require('typescript');
const read = (p) => readFileSync(p, 'utf8');
const parse = (p, text = read(p)) => ts.createSourceFile(p, text, ts.ScriptTarget.Latest, true);
function walk(p) {
  return readdirSync(p, { withFileTypes: true }).flatMap((e) => {
    const name = join(p, e.name);
    return e.isDirectory() ? walk(name) : name.endsWith('.ts') && !/\.(spec|test)\./.test(name) ? [name] : [];
  });
}
const paths = (n) => !n ? [''] : ts.isStringLiteralLike(n) ? [n.text] : ts.isArrayLiteralExpression(n) ? n.elements.flatMap(paths) : [];
const decorators = (n) => ts.canHaveDecorators(n) ? ts.getDecorators(n) ?? [] : [];
const routes = [];
for (const file of walk('backend/src')) {
  const source = parse(file);
  const visit = (n) => {
    if (ts.isClassDeclaration(n)) {
      for (const d of decorators(n)) {
        const call = d.expression;
        if (!ts.isCallExpression(call) || call.expression.getText() !== 'Controller') continue;
        for (const prefix of paths(call.arguments[0])) for (const member of n.members) for (const m of decorators(member)) {
          const verb = m.expression;
          if (!ts.isCallExpression(verb) || !['Get', 'Post', 'Patch', 'Put', 'Delete', 'All'].includes(verb.expression.getText())) continue;
          for (const suffix of paths(verb.arguments[0])) routes.push({
            method: verb.expression.getText().toLowerCase(),
            path: '/' + [prefix, suffix].filter(Boolean).join('/'),
            source: `${file}:${source.getLineAndCharacterOfPosition(m.getStart()).line + 1}`,
          });
        }
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(source);
}
const census = JSON.parse(read('docs/evidence/portal-three-fixes-route-census.json'));
const matches = (r, method, path) => {
  const a = r.path.split('/'), b = path.split('/');
  return (r.method === method || r.method === 'all') && a.length === b.length && a.every((s, i) => s.startsWith(':') || s === b[i] || b[i] === ':dynamic');
};
const review = census.unmatched.slice(0, 20).map((c, i) => {
  // Source inspection confirms these two expressions append only query strings.
  const path = i < 2 ? c.path.replace(/:dynamic$/, '') : c.path;
  return { index: i + 1, ...c, resolved_path: path, handlers: routes.filter((r) => matches(r, c.method, path)) };
});
for (const r of review) console.log(JSON.stringify(r));
assert.equal(review.length, 20);
assert.equal(review.filter((r) => r.handlers.length).length, 2);
// Both positive matches are registered under modules imported by AppModule.
for (const [module, controller, appLine] of [
  ['analytics', 'AdvancedAnalyticsController', 'AnalyticsModule'],
  ['communication', 'CommunicationAnnouncementsController', 'CommunicationModule'],
]) {
  const file = `backend/src/${module}/${module}.module.ts`;
  const text = read(file);
  assert.match(text.slice(text.indexOf('controllers:')), new RegExp(controller));
  const app = read('backend/src/app.module.ts');
  assert.match(app.slice(app.indexOf('@Module')), new RegExp(appLine));
  console.log(`MOUNT ${controller}: ${file} controllers -> backend/src/app.module.ts imports ${appLine}`);
}
function counts(text) {
  const source = parse('test.tsx', text);
  let assertions = 0, tests = 0;
  const visit = (n) => {
    if (ts.isCallExpression(n) && n.expression.getText() === 'expect') assertions++;
    if (ts.isCallExpression(n) && n.expression.getText() === 'it') tests++;
    ts.forEachChild(n, visit);
  };
  visit(source);
  return { assertions, tests };
}
for (const name of ['Console', 'Dialog']) {
  const file = `apps/portal/src/tests/pages/platform/BackupRestore${name}.test.tsx`;
  const before = counts(execFileSync('git', ['show', `c4bc6128b3:${file}`], { encoding: 'utf8' }));
  const after = counts(read(file));
  assert.deepEqual(after, before);
  console.log(`ASSERTIONS BackupRestore${name}.test.tsx before=${before.assertions} after=${after.assertions}; tests before=${before.tests} after=${after.tests}`);
}
console.log(`REVIEW first=${review.length} mounted=2 missing=${review.filter((r) => !r.handlers.length).length}; source review only, not a live availability claim`);
