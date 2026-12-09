#!/usr/bin/env node
/** INV-SEC-144: names only; never loads dotenv or reads a runtime environment. */
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, relative, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const NAME = /^[A-Z][A-Z0-9_]*$/;
export const MIN_SOURCE_FILES = 7800;

export function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return entry.isFile() &&
      path.endsWith('.ts') &&
      !/(?:\.(?:spec|test|spec-helper|fixture|d)|-test-fixture)\.ts$/.test(path) &&
      !/(?:\/testing\/|\/fixtures\/)/.test(path)
      ? [path]
      : [];
  });
}

/** Includes optional reads too: no guessed 'required' allowlist can hide a new name. */
export function environmentNames(source, file = 'source.ts') {
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const names = new Set();
  const constants = new Map();
  function collect(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer)
      constants.set(node.name.text, node.initializer);
    ts.forEachChild(node, collect);
  }
  collect(ast);
  function literal(node, seen = new Set()) {
    if (!node) return null;
    if (ts.isStringLiteralLike(node)) return node.text;
    if (ts.isIdentifier(node) && !seen.has(node.text))
      return literal(constants.get(node.text), new Set([...seen, node.text]));
    return null;
  }
  function envObject(node, seen = new Set()) {
    const text = node.getText(ast);
    if (ts.isIdentifier(node) && constants.has(text)) {
      if (seen.has(text)) return false;
      return envObject(constants.get(text), new Set([...seen, text]));
    }
    if (ts.isBinaryExpression(node))
      return envObject(node.left, seen) || envObject(node.right, seen);
    return text === 'process.env' || /(?:^|\.)(?:env|environment)$/i.test(text);
  }
  function add(name, allowLower = false) {
    if (name && (NAME.test(name) || (allowLower && /^[A-Za-z_][A-Za-z0-9_]*$/.test(name))))
      names.add(name);
  }
  function namedConstants(node) {
    if (ts.isStringLiteralLike(node) && node.text.includes('_')) add(node.text);
    ts.forEachChild(node, namedConstants);
  }
  function visit(node) {
    // Reviewed indirect-key declarations (maps/arrays included), not values.
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      /(?:_ENV|_ENV_NAMES|_VARIABLES|_KEY_VARIABLE|SERVER_SECRET_RULES)$/.test(node.name.text)
    ) {
      namedConstants(node.initializer);
      if (ts.isObjectLiteralExpression(node.initializer))
        for (const p of node.initializer.properties) if (p.name) add(p.name.getText(ast));
    }
    if (ts.isPropertyAccessExpression(node) && envObject(node.expression))
      add(node.name.text, node.expression.getText(ast) === 'process.env');
    if (ts.isElementAccessExpression(node) && envObject(node.expression))
      add(literal(node.argumentExpression), node.expression.getText(ast) === 'process.env');
    if (
      ts.isVariableDeclaration(node) &&
      node.initializer &&
      envObject(node.initializer) &&
      ts.isObjectBindingPattern(node.name)
    )
      for (const element of node.name.elements)
        add((element.propertyName ?? element.name).getText(ast).replace(/['"]/g, ''));
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      if (
        ts.isPropertyAccessExpression(callee) &&
        ['get', 'getOrThrow'].includes(callee.name.text) &&
        /config|cfg/i.test(callee.expression.getText(ast))
      )
        add(literal(node.arguments[0]), true);
      // Config loaders often pass env plus a literal key into a bounds/TTL helper.
      if (node.arguments.some((arg) => envObject(arg)))
        for (const arg of node.arguments) add(literal(arg));
      if (ts.isIdentifier(callee) && callee.text === 'validatedSecret')
        add(literal(node.arguments[0]));
    }
    // Joi schemas and named key maps feed dynamic env[name] accessors.
    if (ts.isPropertyAssignment(node) && /^Joi\./.test(node.initializer.getText(ast)))
      add(node.name.getText(ast).replace(/['"]/g, ''));
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return [...names].sort();
}

export function templateNames(text) {
  return new Set([...text.matchAll(/^\s*(?:#\s*)?([A-Za-z_][A-Za-z0-9_]*)=/gm)].map((m) => m[1]));
}

export function tableNames(text) {
  // Only the backend appendix counts; a prose mention or a Flutter row does not.
  const section = text.split('### A.1 Backend (Vercel)')[1]?.split('### A.2')[0] ?? '';
  return new Set(
    [...section.matchAll(/^\|([^|]+)\|/gm)].flatMap((row) =>
      [...row[1].matchAll(/`([A-Za-z_][A-Za-z0-9_]*)`/g)].map((m) => m[1])
    )
  );
}

export function checkDocumentation(names, template, guide) {
  const example = templateNames(template);
  const tables = tableNames(guide);
  return names.flatMap((name) => [
    ...(!example.has(name) ? [`${name}: missing from backend/.env.production.example`] : []),
    ...(!tables.has(name) ? [`${name}: missing from deployment guide backend table`] : []),
  ]);
}

export function census(root = ROOT) {
  const files = sourceFiles(join(root, 'backend/src'));
  if (files.length < MIN_SOURCE_FILES)
    throw new Error(`backend source census too small: ${files.length} (floor ${MIN_SOURCE_FILES})`);
  const names = new Set();
  for (const file of files)
    for (const name of environmentNames(readFileSync(file, 'utf8'), relative(root, file)))
      names.add(name);
  // Finite computed families are expanded from their canonical source enums.
  for (const name of computedFamilyNames(
    readFileSync(join(root, 'backend/src/app-version/app-version.helpers.ts'), 'utf8'),
    'APP_VERSION_PLATFORMS',
    ['APP_VERSION_', 'APP_STORE_URL_'],
    [['CURRENT', 'MINIMUM'], ['']],
    true
  ))
    names.add(name);
  for (const name of computedFamilyNames(
    readFileSync(
      join(root, 'backend/src/communication/email/system-email/system-email-issuance.types.ts'),
      'utf8'
    ),
    'SYSTEM_EMAIL_PURPOSES',
    ['SYSTEM_EMAIL_MAX_'],
    [['']],
    false
  ))
    names.add(name);
  // Version ids are owner-selected, not enumerable. V1 demonstrates the exact
  // name shape; the guide explains one distinct key of each kind per listed id.
  names.add('BFF_HANDLE_KEY_V1');
  names.add('BFF_ENCRYPTION_KEY_V1');
  return { files: files.length, names: [...names].sort() };
}

export function computedFamilyNames(source, constant, prefixes, suffixes, upper) {
  const ast = ts.createSourceFile('family.ts', source, ts.ScriptTarget.Latest, true);
  let members = [];
  function visit(node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(ast) === constant) {
      let value = node.initializer;
      while (value && ts.isAsExpression(value)) value = value.expression;
      if (value && ts.isArrayLiteralExpression(value)) {
        members = value.elements.filter(ts.isStringLiteralLike).map((item) => item.text);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  if (!members.length) throw new Error(`computed environment family missing: ${constant}`);
  return members.flatMap((member) =>
    prefixes.flatMap((prefix, index) =>
      suffixes[index].map(
        (suffix) => `${prefix}${upper ? member.toUpperCase() : member}${suffix ? '_' + suffix : ''}`
      )
    )
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = census();
  if (process.argv.includes('--names')) console.log(result.names.join('\n'));
  else {
    const errors = checkDocumentation(
      result.names,
      readFileSync(join(ROOT, 'backend/.env.production.example'), 'utf8'),
      readFileSync(join(ROOT, 'docs/deployment/DEPLOYMENT_GUIDE.md'), 'utf8')
    );
    for (const error of errors) console.error(`FAIL: ${error}`);
    if (errors.length) process.exitCode = 1;
    else
      console.log(
        `PASS: production env census (${result.files} source files, ${result.names.length} names in template AND backend table)`
      );
  }
}
