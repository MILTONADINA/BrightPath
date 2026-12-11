#!/usr/bin/env node
// INV-VERIFY-138: cheap static proof, not a substitute for the real image build.
// `--selftest` (INV-VERIFY-001) proves each detector fires on a synthetic hostile
// context before the real backend tree is read.
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { builtinModules } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const backend = fileURLToPath(new URL('../backend/', import.meta.url));
const inside = (root, file) => {
  const rel = relative(root, file);
  return rel !== '..' && !rel.startsWith('../') && !isAbsolute(rel);
};

// Current Docker patterns: rooted paths, *, **, ?, directory exclusions and
// ordered ! rules. Refuse unsupported syntax rather than copying a wider tree.
export function contextFilter(text) {
  const rules = text.split(/\r?\n/).flatMap((line) => {
    const value = line.trim();
    if (!value || value.startsWith('#') || value === '.') return [];
    const negate = value.startsWith('!');
    const pattern = (negate ? value.slice(1) : value).replace(/^\/+|\/+$/g, '');
    if (!pattern ||      ['[', ']', '\\'].some((character) => pattern.includes(character)) || pattern.split('/').includes('..'))
      throw new Error(`unsupported .dockerignore pattern: ${value}`);
    let regex = '';
    for (let i = 0; i < pattern.length; i++) {
      const c = pattern[i];
      if (c === '*' && pattern[i + 1] === '*') {
        i++;
        if (pattern[i + 1] === '/') {
          i++;
          regex += '(?:.*/)?';
        } else regex += '.*';
      } else if (c === '*') regex += '[^/]*';
      else if (c === '?') regex += '[^/]';
      else regex += c.replace(/[.+^${}()|]/g, '\\$&');
    }
    return [{ negate, regex: new RegExp(`^${regex}(?:/.*)?$`) }];
  });
  return {
    hasNegation: rules.some((rule) => rule.negate),
    include(name) {
      let excluded = false;
      for (const rule of rules) if (rule.regex.test(name)) excluded = !rule.negate;
      return !excluded;
    },
  };
}

export function copyBackendContext(source, destination) {
  const { include, hasNegation } = contextFilter(
    readFileSync(join(source, '.dockerignore'), 'utf8')
  );
  let copied = 0;
  function visit(dir, prefix = '') {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const name = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (!include(name)) {
        // Docker can re-include a descendant of an excluded directory.
        if (entry.isDirectory() && hasNegation) visit(join(source, name), name);
        continue;
      }
      // Never open credentials, even if a future ignore edit is broken.
      if (/^\.env(?:\.|$)/.test(entry.name))
        throw new Error(`credential path admitted by .dockerignore: ${name}`);
      const from = join(source, name),
        to = join(destination, name);
      if (entry.isSymbolicLink()) throw new Error(`context symlink: ${name}`);
      if (entry.isDirectory()) visit(from, name);
      else if (entry.isFile()) {
        mkdirSync(dirname(to), { recursive: true });
        copyFileSync(from, to);
        copied++;
      }
    }
  }
  visit(source);
  if (copied === 0) throw new Error('empty backend context');
  return copied;
}

export function verifyContext(root) {
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
  const dependencies = { ...manifest.dependencies, ...manifest.devDependencies };
  const roots = [...manifest.scripts.build.matchAll(/\bnode\s+([^\s;&|]+)/g)].map((match) =>
    resolve(root, match[1])
  );
  if (roots.length < 2) throw new Error('underscanned backend build verifiers');
  const queue = [...roots],
    seen = new Set();
  let targets = 0;
  const checkPath = (file, origin) => {
    if (!inside(root, file)) throw new Error(`outside backend context: ${origin} -> ${file}`);
    if (!existsSync(file)) throw new Error(`missing backend context target: ${origin} -> ${file}`);
    if (!inside(root, resolve(file))) throw new Error(`outside target: ${file}`);
    targets++;
    return file;
  };
  while (queue.length > 0) {
    const file = checkPath(queue.shift(), 'build verifier');
    if (seen.has(file)) continue;
    seen.add(file);
    const ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    const bindings = new Map();
    const collect = (node) => {
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer)
        bindings.set(node.name.text, node.initializer);
      ts.forEachChild(node, collect);
    };
    collect(ast);
    function value(node, depth = 0) {
      if (!node || depth > 20) return undefined;
      const next = (n) => value(n, depth + 1);
      if (ts.isStringLiteralLike(node)) return node.text;
      if (ts.isIdentifier(node)) {
        if (node.text === '__dirname') return dirname(file);
        if (node.text === '__filename') return file;
        return next(bindings.get(node.text));
      }
      const text = node.getText(ast);
      if (text === 'import.meta.url') return pathToFileURL(file);
      if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
        const name = node.expression.getText(ast).split('.').at(-1);
        const args = (node.arguments ?? []).map(next);
        if (text === 'process.cwd()') return root;
        if (args.some((arg) => arg === undefined)) return undefined;
        if (name === 'URL') return new URL(...args);
        if (name === 'fileURLToPath') return fileURLToPath(args[0]);
        if (name === 'resolve' || name === 'join') return resolve(root, ...args);
        if (name === 'dirname') return dirname(args[0]);
      }
      return undefined;
    }
    const local = (target, origin) => {
      const path = isAbsolute(target) ? target : resolve(dirname(file), target);
      const candidate = [path, `${path}.js`, `${path}.cjs`, join(path, 'index.js')].find(
        (p) => existsSync(p) && lstatSync(p).isFile()
      );
      checkPath(candidate ?? path, origin);
      if (/\.(?:mjs|cjs|js)$/.test(candidate)) queue.push(candidate);
    };
    const moduleTarget = (target) => {
      if (typeof target !== 'string') return; // computed dist graph: artifact verifier owns it
      if (target.startsWith('.') || isAbsolute(target)) return local(target, file);
      if (builtinModules.includes(target) || target.startsWith('node:')) return;
      const name = target.startsWith('@')
        ? target.split('/').slice(0, 2).join('/')
        : target.split('/')[0];
      if (!dependencies[name] || !lock.packages?.[`node_modules/${name}`])
        throw new Error(`undeclared backend dependency: ${target}`);
      targets++;
    };
    const visit = (node) => {
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier)
        moduleTarget(value(node.moduleSpecifier));
      if (ts.isCallExpression(node)) {
        const name = node.expression.getText(ast).split('.').at(-1);
        if (name === 'require' || node.expression.kind === ts.SyntaxKind.ImportKeyword)
          moduleTarget(value(node.arguments[0]));
        if (name === 'createRequire') {
          const target = value(node.arguments[0]);
          // Computed emitted-module resolvers are checked by verify-build-artifact.
          if (target !== undefined)
            checkPath(target instanceof URL ? fileURLToPath(target) : target, file);
        }
        if (['spawn', 'spawnSync', 'execFile', 'execFileSync'].includes(name)) {
          const executable = node.arguments[0]?.getText(ast);
          if (executable !== 'process.execPath' && value(node.arguments[0]) !== 'node')
            throw new Error(`unresolved spawned executable: ${file}`);
          const args = node.arguments[1];
          if (!args || !ts.isArrayLiteralExpression(args))
            throw new Error(`unresolved spawn arguments: ${file}`);
          const target = value(args.elements[0]);
          if (typeof target !== 'string') throw new Error(`unresolved spawn target: ${file}`);
          local(isAbsolute(target) ? target : resolve(root, target), file);
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(ast);
  }
  return { verifiers: roots.length, scripts: seen.size, targets };
}

export function checkBackendBuildHermetic(source = backend) {
  const temp = mkdtempSync(join(tmpdir(), 'bp-backend-hermetic-'));
  try {
    const copied = copyBackendContext(source, temp);
    return { copied, ...verifyContext(temp) };
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}
const SELFTEST_IGNORE = 'node_modules\ndist\n.env\n.env.*\n**/.env\n**/.env.*\n';
const SELFTEST_BUILD = { scripts: { build: 'node scripts/a.js && node scripts/b.mjs' } };

let selftestCases = 0;
/** Hostile synthetic contexts: each must be classified the way the real check would. Returns failed case names. */
export function selftest() {
  const failures = [];
  selftestCases = 0;
  const outcome = (run) => {
    try {
      run();
      return 'PASS';
    } catch (error) {
      return error.message;
    }
  };
  const expect = (name, run, want) => {
    selftestCases++;
    const got = outcome(run);
    if (want === 'PASS' ? got !== 'PASS' : !want.test(got)) failures.push(name);
  };
  // Runs the shipped copy+verify path against a throwaway synthetic source tree.
  const context = (files, extra) => () => {
    const root = mkdtempSync(join(tmpdir(), 'bp-hermetic-selftest-'));
    try {
      const put = (name, text) => {
        mkdirSync(dirname(join(root, name)), { recursive: true });
        writeFileSync(join(root, name), text);
      };
      const all = {
        '.dockerignore': SELFTEST_IGNORE,
        'package.json': JSON.stringify(SELFTEST_BUILD),
        'package-lock.json': JSON.stringify({ packages: {} }),
        'scripts/a.js': "require('node:fs');",
        'scripts/b.mjs': "import 'node:path';",
        ...files,
      };
      for (const [name, text] of Object.entries(all)) if (text !== null) put(name, text);
      extra?.(root);
      const result = checkBackendBuildHermetic(root);
      if (result.scripts < 2 || result.targets < 2) throw new Error('selftest underscanned');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  };
  const spawnOf = (args) => `require('node:child_process').spawnSync(${args});`;

  expect('unsupported .dockerignore syntax is refused', () => contextFilter('[abc]\n'), /unsupported \.dockerignore/);
  expect('a parent-escaping .dockerignore rule is refused', () => contextFilter('../x\n'), /unsupported \.dockerignore/);
  expect(
    'ordered negation re-includes only the named descendant',
    () => {
      const f = contextFilter('dist\n!dist/keep.txt\n**/*.log\n');
      if (!f.include('dist/keep.txt') || f.include('dist/drop.txt') || f.include('a/b/c.log') || !f.include('src/a.ts'))
        throw new Error('misclassified');
    },
    'PASS'
  );
  expect('a credential file admitted by .dockerignore is refused', context({ '.dockerignore': 'dist\n', '.env': 'x' }), /credential path admitted/);
  expect(
    'a symlink in the context is refused',
    context({}, (root) => symlinkSync(join(root, 'scripts/a.js'), join(root, 'link.js'))),
    /context symlink/
  );
  expect('an empty copied context fails closed', context({ '.dockerignore': '*\n' }), /empty backend context/);
  expect(
    'fewer than two build verifiers is underscanned (floor)',
    context({ 'package.json': JSON.stringify({ scripts: { build: 'nest build' } }) }),
    /underscanned backend build verifiers/
  );
  expect('a literal import escaping the context is rejected', context({ 'scripts/b.mjs': "import '../../outside.mjs';" }), /outside backend context/);
  expect(
    'an ignored spawn target is missing from the context',
    context({
      'scripts/a.js': spawnOf("process.execPath, [require('node:path').resolve(__dirname, '../dist/guard.mjs')]"),
      'dist/guard.mjs': 'export const guard = true;',
    }),
    /missing backend context target/
  );
  expect(
    'createRequire anchored outside the context is rejected',
    context({ 'scripts/b.mjs': "import { createRequire } from 'node:module'; createRequire(new URL('../../package.json', import.meta.url));" }),
    /outside backend context/
  );
  expect('a workspace-only package is an undeclared dependency', context({ 'scripts/a.js': "require('typescript');" }), /undeclared backend dependency: typescript/);
  expect(
    'a manifest dependency absent from the lockfile is undeclared',
    context({
      'package.json': JSON.stringify({ ...SELFTEST_BUILD, dependencies: { 'left-pad': '1.0.0' } }),
      'scripts/a.js': "require('left-pad');",
    }),
    /undeclared backend dependency: left-pad/
  );
  expect('a non-node spawned executable is unresolved', context({ 'scripts/a.js': spawnOf("'bash', ['x.sh']") }), /unresolved spawned executable/);
  expect('computed spawn arguments are unresolved', context({ 'scripts/a.js': spawnOf('process.execPath') }), /unresolved spawn arguments/);
  expect('a computed spawn target is unresolved', context({ 'scripts/a.js': spawnOf('process.execPath, [process.env.TARGET]') }), /unresolved spawn target/);
  expect(
    'a clean context with a declared dependency, local import and node spawn passes',
    context({
      'package.json': JSON.stringify({ ...SELFTEST_BUILD, dependencies: { 'left-pad': '1.0.0' } }),
      'package-lock.json': JSON.stringify({ packages: { 'node_modules/left-pad': {} } }),
      'scripts/a.js': `require('left-pad'); ${spawnOf("process.execPath, [require('node:path').resolve(__dirname, 'c.mjs')]")}`,
      'scripts/b.mjs': "import './helper.mjs';",
      'scripts/helper.mjs': "import 'node:path';",
      'scripts/c.mjs': 'export {};',
    }),
    'PASS'
  );
  expect('the minimal two-verifier context passes', context({}), 'PASS');
  return failures;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--selftest')) {
    const failures = selftest();
    if (failures.length) {
      for (const f of failures) console.error(`backend-build-hermetic: SELFTEST FAIL ${f}`);
      process.exit(1);
    }
    console.log(`backend-build-hermetic: SELFTEST PASS ${selftestCases} hostile cases classified`);
    process.exit(0);
  }
  try {
    const result = checkBackendBuildHermetic(process.argv[2] ?? backend);
    console.log(
      `PASS: backend-only build context (${result.copied} files, ${result.verifiers} verifiers, ${result.scripts} scripts, ${result.targets} static targets)`
    );
  } catch (error) {
    console.error(`FAIL: backend-only build context: ${error.message}`);
    process.exitCode = 1;
  }
}
