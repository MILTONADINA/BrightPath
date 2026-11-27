/**
 * INV-SEC-047: positive grammar for the WHOLE of vite.config.ts, not only the
 * VitePWA call. Anything that can add a file to dist/ or a URL to the service
 * worker has to be spelled with a construct this grammar allows, so the guard
 * does not depend on a blocklist of emit/copy names:
 *
 * - imports: only the pinned modules and names (a new plugin such as
 *   vite-plugin-static-copy, or `fs`/`node:fs` members beyond readFileSync, is
 *   a violation until a reviewer extends this list);
 * - free identifiers: every identifier that is not declared in the file must be
 *   one of a tiny set of globals, and `process` may only be `process.cwd()`;
 *   so `require`, `eval`, `Function`, `globalThis`, `Reflect` cannot be spelled;
 * - no `this`, no dynamic import, no computed property access;
 * - the config object has only allowlisted keys at every level that can name a
 *   file (so `publicDir`, `build.outDir`, `rollupOptions.input/plugins` fail);
 * - `plugins` holds only react(), componentTagger(), VitePWA({...}) and the one
 *   inline dev-server plugin whose hooks are configureServer and
 *   configurePreviewServer (no emitFile/writeBundle/generateBundle/...).
 */
import ts from 'typescript';
import { isDeclarationOrKey, inTypePosition } from './sw-guard-src';
import { walk } from './sw-guard-scan';

const PINNED_IMPORTS: Record<string, { default?: string; names: string[] }> = {
  vite: { names: ['defineConfig', 'loadEnv', 'Connect'] },
  '@vitejs/plugin-react-swc': { default: 'react', names: [] },
  path: { default: 'path', names: [] },
  'node:fs': { names: ['readFileSync'] },
  'lovable-tagger': { names: ['componentTagger'] },
};
const GLOBALS = ['process', 'console', 'Error', 'Set', '__dirname', 'undefined'];
const TOP_KEYS = ['server', 'plugins', 'optimizeDeps', 'resolve', 'ssr', 'build', 'test'];
const BUILD_KEYS = ['rollupOptions', 'commonjsOptions', 'chunkSizeWarningLimit', 'sourcemap', 'minify', 'target', 'modulePreload'];
const ROLLUP_KEYS = ['external', 'preserveEntrySignatures', 'output'];
const OUTPUT_KEYS = ['chunkFileNames', 'entryFileNames', 'assetFileNames'];
const INLINE_PLUGIN_KEYS = ['name', 'configureServer', 'configurePreviewServer'];
// VitePWA is deliberately absent (LB-18 / OWNER-UX-001): importing vite-plugin-pwa
// or calling VitePWA is an unreviewed module or plugin call.
const PLUGIN_CALLS = ['react', 'componentTagger'];

function keysOf(o: ts.ObjectLiteralExpression, allowed: string[], ctx: string, problems: string[]): Map<string, ts.Expression> {
  const out = new Map<string, ts.Expression>();
  for (const p of o.properties) {
    const named = (ts.isPropertyAssignment(p) || ts.isMethodDeclaration(p)) && (ts.isIdentifier(p.name) || ts.isStringLiteralLike(p.name)) ? p.name.text : undefined;
    if (named === undefined || !allowed.includes(named)) problems.push(`${ctx}: key not allowlisted: ${p.getText().slice(0, 50)}`);
    else if (ts.isPropertyAssignment(p)) out.set(named, p.initializer);
  }
  return out;
}

function checkImports(sf: ts.SourceFile, problems: string[]): void {
  for (const s of sf.statements) {
    if (!ts.isImportDeclaration(s)) continue;
    const spec = ts.isStringLiteral(s.moduleSpecifier) ? s.moduleSpecifier.text : '';
    const pin = PINNED_IMPORTS[spec];
    if (!pin) {
      problems.push(`import of an unreviewed module: ${s.moduleSpecifier.getText()}`);
      continue;
    }
    const c = s.importClause;
    if (!c) problems.push(`side-effect import: ${spec}`);
    if (c?.name && c.name.text !== pin.default) problems.push(`unexpected default import from ${spec}`);
    const b = c?.namedBindings;
    if (b && ts.isNamespaceImport(b)) problems.push(`namespace import from ${spec}`);
    if (b && ts.isNamedImports(b)) for (const e of b.elements) if (e.propertyName || !pin.names.includes(e.name.text)) problems.push(`unreviewed import ${e.name.text} from ${spec}`);
  }
}

function declaredNames(sf: ts.SourceFile): Set<string> {
  const names = new Set<string>();
  const bind = (b: ts.BindingName): void => {
    if (ts.isIdentifier(b)) names.add(b.text);
    else b.elements.forEach((e) => !ts.isOmittedExpression(e) && bind(e.name));
  };
  walk(sf, (n) => {
    if (ts.isVariableDeclaration(n) || ts.isParameter(n)) bind(n.name);
    if ((ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n) || ts.isTypeAliasDeclaration(n) || ts.isInterfaceDeclaration(n)) && n.name) names.add(n.name.text);
    if (ts.isTypeParameterDeclaration(n) || ts.isImportSpecifier(n)) names.add(n.name.text);
    if (ts.isImportClause(n) && n.name) names.add(n.name.text);
  });
  return names;
}

function checkIdentifiersAndConstructs(sf: ts.SourceFile, problems: string[]): void {
  const declared = declaredNames(sf);
  walk(sf, (n) => {
    if (n.kind === ts.SyntaxKind.ThisKeyword) problems.push('`this` is not allowed in vite.config.ts');
    if (ts.isMetaProperty(n)) problems.push('import.meta is not allowed in vite.config.ts');
    if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword) problems.push('dynamic import in vite.config.ts');
    if (ts.isElementAccessExpression(n) && !ts.isStringLiteralLike(n.argumentExpression) && !ts.isNumericLiteral(n.argumentExpression)) problems.push(`computed property access: ${n.getText(sf).slice(0, 40)}`);
    if (!ts.isIdentifier(n) || isDeclarationOrKey(n) || inTypePosition(n) || declared.has(n.text)) return;
    if (!GLOBALS.includes(n.text)) problems.push(`undeclared identifier not on the global allowlist: ${n.text}`);
    else if (n.text === 'process' && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name.text === 'cwd')) problems.push('process may only be process.cwd()');
  });
}

function pluginElementOk(e: ts.Expression, problems: string[]): void {
  if (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) return pluginElementOk(e.right, problems);
  if (ts.isCallExpression(e) && ts.isIdentifier(e.expression) && PLUGIN_CALLS.includes(e.expression.text)) return;
  if (ts.isObjectLiteralExpression(e)) {
    keysOf(e, INLINE_PLUGIN_KEYS, 'inline plugin', problems);
    return;
  }
  problems.push(`plugins entry is not an allowlisted plugin: ${e.getText().slice(0, 50)}`);
}

function checkConfigObject(sf: ts.SourceFile, problems: string[]): void {
  let cfg: ts.ObjectLiteralExpression | undefined;
  walk(sf, (n) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'defineConfig') {
      const fn = n.arguments[0];
      const body = fn && ts.isArrowFunction(fn) && ts.isBlock(fn.body) ? fn.body : undefined;
      const ret = body?.statements.find(ts.isReturnStatement);
      if (ret?.expression && ts.isObjectLiteralExpression(ret.expression)) cfg = ret.expression;
    }
  });
  if (!cfg) {
    problems.push('defineConfig(({ mode }) => { ...; return { ... } }) not found');
    return;
  }
  const top = keysOf(cfg, TOP_KEYS, 'config', problems);
  const plugins = top.get('plugins');
  if (!plugins || !ts.isArrayLiteralExpression(plugins)) problems.push('plugins is not an array literal');
  else plugins.elements.forEach((e) => pluginElementOk(e, problems));
  const build = top.get('build');
  if (build && ts.isObjectLiteralExpression(build)) {
    const b = keysOf(build, BUILD_KEYS, 'build', problems);
    const rollup = b.get('rollupOptions');
    if (rollup && ts.isObjectLiteralExpression(rollup)) {
      const r = keysOf(rollup, ROLLUP_KEYS, 'rollupOptions', problems);
      const out = r.get('output');
      if (out && ts.isObjectLiteralExpression(out)) keysOf(out, OUTPUT_KEYS, 'output', problems);
      else if (out) problems.push('rollupOptions.output is not an object literal');
    } else if (rollup) problems.push('rollupOptions is not an object literal');
  } else if (build) problems.push('build is not an object literal');
}

/** Whole-file grammar problems for vite.config.ts (empty when it is inside the allowlist). */
export function checkViteConfigGrammar(sf: ts.SourceFile): string[] {
  const problems: string[] = [];
  checkImports(sf, problems);
  checkIdentifiersAndConstructs(sf, problems);
  checkConfigObject(sf, problems);
  return problems;
}
