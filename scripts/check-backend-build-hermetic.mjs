#!/usr/bin/env node
// INV-VERIFY-138: cheap static proof, not a substitute for the real image build.
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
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
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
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
