import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(join(process.cwd(), 'apps/portal/package.json'));
const ts = require('typescript');
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : /\.tsx?$/.test(path) ? [path] : [];
  });
}
function parse(path) {
  return ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
}
function literal(node) {
  if (!node) return '';
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isTemplateExpression(node)) return node.head.text + node.templateSpans.map((span) => ':dynamic' + span.literal.text).join('');
  return null;
}
function decorators(node) {
  return ts.canHaveDecorators(node) ? ts.getDecorators(node) ?? [] : [];
}
function dec(node, names) {
  return decorators(node).flatMap((d) => {
    if (!ts.isCallExpression(d.expression)) return [];
    const name = d.expression.expression.getText();
    return names.includes(name) ? [{ name, path: literal(d.expression.arguments[0]) }] : [];
  });
}
function normalize(path) {
  return '/' + path.replace(/^\/api\/v1(?=\/)/, '').split('/').filter(Boolean).join('/');
}
const routes = [];
for (const path of files('backend/src').filter((p) => p.endsWith('.controller.ts'))) {
  const source = parse(path);
  function visit(node) {
    if (ts.isClassDeclaration(node)) {
      for (const controller of dec(node, ['Controller'])) {
        for (const member of node.members) {
          for (const method of dec(member, ['Get', 'Post', 'Put', 'Patch', 'Delete', 'All'])) {
            if (controller.path !== null && method.path !== null) routes.push({
              method: method.name.toLowerCase(), path: normalize(`${controller.path}/${method.path}`), source: path,
            });
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}
const methods = ['get', 'post', 'put', 'patch', 'delete'];
const calls = [];
const unresolved = [];
for (const path of files('apps/portal/src').filter((p) => !/\.(test|spec)\./.test(p) && !p.includes('/tests/'))) {
  const source = parse(path);
  function visit(node) {
    if (ts.isCallExpression(node)) {
      const expression = node.expression;
      const name = expression.getText(source);
      let method;
      if (ts.isPropertyAccessExpression(expression) && methods.includes(expression.name.text) && /(?:backendApi|apiClient|axios|http|client)$/.test(expression.expression.getText(source))) method = expression.name.text;
      if (['idempotentPost', 'idempotentPatch'].includes(name)) method = name === 'idempotentPost' ? 'post' : 'patch';
      if (method) {
        const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1;
        const target = literal(node.arguments[0]);
        if (target?.startsWith('/')) calls.push({ method, path: normalize(target).split('?')[0], source: `${path}:${line}` });
        else unresolved.push({ source: `${path}:${line}`, expression: node.arguments[0]?.getText(source) ?? '' });
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}
function matches(route, call) {
  if (route.method !== call.method && route.method !== 'all') return false;
  const a = route.path.split('/');
  const b = call.path.split('/');
  return a.length === b.length && a.every((s, i) => s.startsWith(':') || b[i].startsWith(':dynamic') || s === b[i]);
}
const unmatched = calls.filter((call) => !routes.some((route) => matches(route, call)));
console.log(JSON.stringify({
  scope: 'Syntactic census of direct backendApi/apiClient/axios/http/client verb calls and idempotentPost/Patch in non-test portal TS/TSX; source Nest controller decorators. Dynamic wrapper calls, composed decorators, array controller paths and runtime mounting require manual review. Unmatched entries are candidates, not proven missing handlers.',
  routes: routes.length, calls: calls.length, unmatched, unresolved,
}, null, 2));
