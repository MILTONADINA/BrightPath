#!/usr/bin/env node
/**
 * INV-SEC-144: names only; never loads dotenv or reads a runtime environment.
 * `--selftest` (INV-VERIFY-001) proves each detector fires on a hostile case
 * before the real tree is read.
 */
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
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

/** Hostile cases: each must be classified exactly as the real census would. */
export function selftest() {
  const failures = [];
  const expect = (name, ok) => ok || failures.push(name);
  const has = (source, name) => environmentNames(source).includes(name);
  const throws = (fn, pattern) => {
    try {
      fn();
      return false;
    } catch (error) {
      return pattern.test(String(error?.message));
    }
  };
  const guide = (rows) => `### A.1 Backend (Vercel)\n${rows}\n### A.2 Web Portal`;
  expect(
    'a direct process.env read is found',
    has('process.env.HOSTILE_DIRECT;', 'HOSTILE_DIRECT')
  );
  expect(
    'a bracket read through a constant key is found',
    has("const K = 'HOSTILE_BRACKET'; process.env[K];", 'HOSTILE_BRACKET')
  );
  expect(
    'an aliased env object read is found',
    has('const env = process.env; env.HOSTILE_ALIAS;', 'HOSTILE_ALIAS')
  );
  expect(
    'a destructured env read is found',
    has('const { HOSTILE_DESTRUCTURED: x } = process.env;', 'HOSTILE_DESTRUCTURED')
  );
  expect(
    'a ConfigService get read is found',
    has("this.config.getOrThrow<string>('HOSTILE_CONFIG_KEY');", 'HOSTILE_CONFIG_KEY')
  );
  expect(
    'a reviewed indirect key map is found',
    has("const POLICY_ENV = { ttl: 'HOSTILE_TTL_SECONDS' };", 'HOSTILE_TTL_SECONDS')
  );
  expect(
    'an env-plus-literal helper key is found',
    has("seconds(env, 'HOSTILE_BOUND');", 'HOSTILE_BOUND')
  );
  expect(
    'a validatedSecret key is found',
    has("validatedSecret('HOSTILE_VALIDATED');", 'HOSTILE_VALIDATED')
  );
  expect(
    'a Joi schema requirement is found',
    has('const s = { HOSTILE_JOI: Joi.string().required() };', 'HOSTILE_JOI')
  );
  expect(
    'comments, strings and Map.get are not environment reads',
    environmentNames(
      "// process.env.NOT_REAL\nconst t = \"config.get('NOT_REAL_B')\";\nmap.get('NOT_REAL_C');"
    ).length === 0
  );
  expect(
    'a name missing from the template fails',
    checkDocumentation(['HOSTILE_X'], '', guide('| `HOSTILE_X` | Yes | owner |')).length === 1
  );
  expect(
    'a name missing from the backend table fails',
    checkDocumentation(['HOSTILE_X'], 'HOSTILE_X=CHANGE_ME', guide('')).length === 1
  );
  expect(
    'prose, prefixes and other tables cannot satisfy the backend table',
    !tableNames(
      guide('HOSTILE_X in prose\n| `HOSTILE_X_EXTRA` | Yes | owner |') +
        '\n| `HOSTILE_X` | Yes | portal |'
    ).has('HOSTILE_X')
  );
  expect(
    'a name in both template and backend table is clean',
    checkDocumentation(['CLEAN_X'], '# CLEAN_X=CHANGE_ME', guide('| `CLEAN_X` | Yes | owner |'))
      .length === 0
  );
  expect(
    'a computed family expands every source enum member',
    computedFamilyNames(
      "const P = ['ios', 'web'] as const;",
      'P',
      ['APP_V_'],
      [['CURRENT']],
      true
    ).join() === 'APP_V_IOS_CURRENT,APP_V_WEB_CURRENT'
  );
  expect(
    'a missing computed family enum fails',
    throws(() => computedFamilyNames('', 'MISSING_ENUM', [], [], false), /family missing/)
  );
  const fixture = mkdtempSync(join(tmpdir(), 'env-census-selftest-'));
  try {
    const src = join(fixture, 'backend/src');
    mkdirSync(join(src, 'testing'), { recursive: true });
    for (const file of ['real.ts', 'a.spec.ts', 'b.fixture.ts', 'c.d.ts', 'testing/d.ts', 'e.js'])
      writeFileSync(join(src, file), 'process.env.FIXTURE_NAME;');
    const walked = sourceFiles(src).map((file) => relative(src, file));
    expect(
      'the walk keeps production sources and drops specs and fixtures',
      walked.join() === 'real.ts'
    );
    expect(
      'an underscanned source tree fails the floor',
      throws(() => census(fixture), /source census too small: 1 \(floor/)
    );
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
  return failures;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--selftest')) {
    const failures = selftest();
    if (failures.length) {
      for (const f of failures) console.error(`production-env-census: SELFTEST FAIL ${f}`);
      process.exit(1);
    }
    console.log('production-env-census: SELFTEST PASS 18 hostile cases classified');
    process.exit(0);
  }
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
