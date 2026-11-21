#!/usr/bin/env node
/**
 * INV-VERIFY-010 — evidence MUST live inside the mount that reads it.
 *
 * The clause's worked example: a cascade-drift test parsed `supabase/migrations`,
 * which is absent from the backend-only Docker mount, so it saw 1 of 149
 * migrations and stayed green. A check that reads a tree it cannot see does not
 * fail; it certifies nothing and reports success.
 *
 * The mechanical, falsifiable half of the clause is its last sentence: an
 * `existsSync()` fallback MUST NOT turn the missing evidence into a pass. This
 * scan finds the shape that does exactly that — a DIRECTORY-WALKING function
 * that answers an absent root with a silent empty return:
 *
 *     function files(dir, accept) {
 *       if (!existsSync(dir)) return [];      // <-- missing tree reads as "clean"
 *       for (const name of readdirSync(dir)) { ... }
 *     }
 *
 * Detection is syntactic (TypeScript AST), not a text grep, so qualifiers and
 * formatting do not matter: `!existsSync(p)`, `!fs.existsSync(p)`,
 * `!nodeFs.existsSync(p)` and `existsSync(p) === false` are the same test, and
 * `return`, `return []`, `return {}`, `return true`, `return ''`, `return 0`,
 * `return null` and `continue` are the same silent pass. A row is exempt only
 * when it carries `// justified:` explaining why absence is genuinely the
 * answer — the repository's existing convention.
 *
 * Non-vacuity (INV-VERIFY-002): the scan asserts a floor of files parsed and of
 * walker functions inspected, so a renamed or moved corpus fails instead of
 * reporting a clean zero.
 *
 * Usage:
 *   node scripts/scan-mount-fallback-evidence.mjs
 *   node scripts/scan-mount-fallback-evidence.mjs --selftest
 *   node scripts/scan-mount-fallback-evidence.mjs --root <dir>
 */
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CORPUS_ROOTS = ['scripts', '.claude/hooks'];
const SKIP_DIRECTORIES = new Set(['node_modules', '.git']);

/** Floors, not scans: a moved corpus fails instead of passing on zero files. */
const MIN_FILES = 200;
const MIN_WALKERS = 20;

const ENUMERATORS = new Set([
  'readdirSync',
  'readdir',
  'opendirSync',
  'opendir',
  'globSync',
  'glob',
  'walkFiles',
  'walkDir',
]);

function walkSources(root, out = []) {
  for (const entry of readdirSync(root, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (SKIP_DIRECTORIES.has(entry.name)) continue;
    const full = join(root, entry.name);
    if (entry.isDirectory()) walkSources(full, out);
    else if (/\.(?:mjs|cjs|js)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function calleeName(node) {
  if (ts.isIdentifier(node)) return node.text;
  if (ts.isPropertyAccessExpression(node)) return node.name.text;
  return null;
}

function isExistsSyncCall(node) {
  return ts.isCallExpression(node) && calleeName(node.expression) === 'existsSync';
}

/** `!existsSync(p)`, `!fs.existsSync(p)`, `existsSync(p) === false`, ... */
function isAbsentTest(node) {
  let test = node;
  while (ts.isParenthesizedExpression(test)) test = test.expression;
  if (ts.isPrefixUnaryExpression(test) && test.operator === ts.SyntaxKind.ExclamationToken) {
    return isExistsSyncCall(test.operand) || isAbsentTest(test.operand);
  }
  if (ts.isBinaryExpression(test) && test.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken) {
    const { left, right } = test;
    return (isExistsSyncCall(left) && right.kind === ts.SyntaxKind.FalseKeyword) ||
      (isExistsSyncCall(right) && left.kind === ts.SyntaxKind.FalseKeyword);
  }
  if (
    ts.isBinaryExpression(test) &&
    (test.operatorToken.kind === ts.SyntaxKind.EqualsEqualsToken)
  ) {
    return (isExistsSyncCall(test.left) && test.right.kind === ts.SyntaxKind.FalseKeyword) ||
      (isExistsSyncCall(test.right) && test.left.kind === ts.SyntaxKind.FalseKeyword);
  }
  return false;
}

/** A statement list that only abandons the function with a legitimate-looking value. */
function isSilentPass(statements) {
  if (statements.length === 0) return true;
  if (statements.length > 1) return false;
  return isSilentExit(statements[0]);
}

function isSilentExit(statement) {
  if (ts.isBlock(statement)) return isSilentPass(statement.statements);
  if (ts.isContinueStatement(statement) || ts.isBreakStatement(statement)) return true;
  if (!ts.isReturnStatement(statement)) return false;
  if (!statement.expression) return true;
  const value = statement.expression;
  if (ts.isArrayLiteralExpression(value)) return value.elements.length === 0;
  if (ts.isObjectLiteralExpression(value)) return value.properties.length === 0;
  if (value.kind === ts.SyntaxKind.TrueKeyword || value.kind === ts.SyntaxKind.FalseKeyword) return true;
  if (value.kind === ts.SyntaxKind.NullKeyword) return true;
  if (ts.isNumericLiteral(value)) return value.text === '0';
  if (ts.isStringLiteral(value)) return value.text === '';
  return false;
}

function functionName(node) {
  if (node.name && ts.isIdentifier(node.name)) return node.name.text;
  const parent = node.parent;
  if (parent && ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) return parent.name.text;
  if (parent && ts.isPropertyAssignment(parent)) return parent.name.getText();
  return '<anonymous>';
}

function blockOf(node) {
  return ts.isFunctionLike(node) && node.body && ts.isBlock(node.body) ? node.body : null;
}

/**
 * Every silent-pass-if whose enclosing function also enumerates a directory.
 * Nested functions are attributed to themselves, never to their parent.
 */
function scanSource(path, text) {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const findings = [];
  let walkers = 0;

  function visitFunction(node) {
    const body = blockOf(node);
    if (!body) return;
    const enumerates = [];
    const silentIfs = [];

    (function collect(current) {
      if (ts.isFunctionLike(current) && current !== node) return;
      if (ts.isCallExpression(current)) {
        const name = calleeName(current.expression);
        if (name && ENUMERATORS.has(name)) enumerates.push(current);
      }
      if (ts.isIfStatement(current) && isAbsentTest(current.expression) && isSilentPass([current.thenStatement])) {
        silentIfs.push(current);
      }
      ts.forEachChild(current, collect);
    })(body);

    if (enumerates.length > 0) {
      walkers += 1;
      for (const candidate of silentIfs) {
        const { line } = source.getLineAndCharacterOfPosition(candidate.getStart(source));
        const lineText = text.split('\n')[line] ?? '';
        if (lineText.includes('// justified:')) continue;
        findings.push({
          path,
          line: line + 1,
          function: functionName(node),
          column: candidate.getStart(source),
          text: candidate.expression.getText(source),
        });
      }
    }
    (function descend(container) {
      ts.forEachChild(container, (child) => {
        if (ts.isFunctionLike(child)) visitFunction(child);
        else descend(child);
      });
    })(body);
  }

  (function visit(node) {
    if (ts.isFunctionLike(node)) {
      visitFunction(node);
      return;
    }
    ts.forEachChild(node, visit);
  })(source);

  return { findings, walkers };
}

export function scan(paths) {
  const findings = [];
  let walkers = 0;
  let parsed = 0;
  for (const path of paths) {
    let text;
    try {
      text = readFileSync(path, 'utf8');
    } catch (error) {
      findings.push({ path, line: 0, function: '<unreadable>', text: error.message });
      continue;
    }
    parsed += 1;
    const result = scanSource(path, text);
    walkers += result.walkers;
    findings.push(...result.findings);
  }
  return { findings, parsed, walkers };
}

function corpusPaths(root) {
  const paths = [];
  for (const corpusRoot of CORPUS_ROOTS) {
    const full = join(root, corpusRoot);
    try {
      paths.push(...walkSources(full));
    } catch (error) {
      throw new Error(
        `cannot walk ${corpusRoot}: ${error.message}. INV-VERIFY-010 fails closed on a missing ` +
          'corpus rather than reporting a clean zero (INV-VERIFY-002).',
      );
    }
  }
  return paths.sort();
}

const SELFTEST_FIXTURES = [
  {
    name: 'a walker that answers an absent root with [] is a finding',
    source: `import { existsSync, readdirSync } from 'node:fs';
export function files(dir, accept) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir)) out.push(name);
  return out;
}
`,
    expected: /files/,
  },
  {
    name: 'a qualified receiver is the same test',
    source: `import fs from 'node:fs';
export function accepted(root, dir) {
  const abs = root + '/' + dir;
  if (fs.existsSync(abs) === false) return;
  return fs.readdirSync(abs).sort();
}
`,
    expected: /accepted/,
  },
  {
    name: 'a nested walk helper is attributed to itself',
    source: `import { existsSync, readdirSync } from 'node:fs';
export function outer(root) {
  const walk = (dir) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) walk(name);
  };
  return walk(root);
}
`,
    expected: /walk/,
  },
  {
    name: 'a hard failure on an absent root passes',
    source: `import { existsSync, readdirSync } from 'node:fs';
export function files(dir) {
  if (!existsSync(dir)) throw new Error('missing evidence tree: ' + dir);
  return readdirSync(dir).map((name) => name);
}
`,
    expected: null,
  },
  {
    name: 'a read (not a walk) may answer absence with a default',
    source: `import { existsSync, readFileSync } from 'node:fs';
export function optionalRecord(path) {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, 'utf8'));
}
`,
    expected: null,
  },
  {
    name: 'a justified absence stays exempt',
    source: `import { existsSync, readdirSync } from 'node:fs';
export function optionalTrees(dir) {
  if (!existsSync(dir)) return []; // justified: the directory is optional fixture input
  return readdirSync(dir);
}
`,
    expected: null,
  },
  {
    name: 'the silent pass may not be hidden behind continue',
    source: `import { existsSync, readdirSync } from 'node:fs';
export function eachRoot(roots) {
  const out = [];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    for (const name of readdirSync(root)) out.push(name);
  }
  return out;
}
`,
    expected: /eachRoot/,
  },
];

function runSelftest() {
  const scratch = mkdtempSync(join(tmpdir(), 'bp-inv-verify-010-'));
  const failures = [];
  let passed = 0;
  try {
    for (const fixture of SELFTEST_FIXTURES) {
      const dir = join(scratch, fixture.name.replace(/[^a-z0-9]+/gi, '-'));
      mkdirSync(dir, { recursive: true });
      const path = join(dir, 'fixture.mjs');
      writeFileSync(path, fixture.source, 'utf8');
      const found = scanSource('fixture.mjs', fixture.source).findings;
      const text = found.map((finding) => `${finding.function}:${finding.text}`).join('\n');
      if (fixture.expected === null) {
        if (found.length > 0) failures.push(`${fixture.name}: unexpected finding ${text}`);
        else passed += 1;
        continue;
      }
      if (!fixture.expected.test(text)) {
        failures.push(`${fixture.name}: expected ${fixture.expected} — got "${text || 'no finding'}"`);
      } else {
        passed += 1;
      }
      rmSync(dir, { recursive: true, force: true });
    }
    if (!/cannot walk/.test(singleFailure(() => corpusPaths(join(scratch, 'absent-root'))))) {
      failures.push('an absent corpus root did not fail closed');
    } else {
      passed += 1;
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
  if (failures.length > 0) {
    console.log(`FAIL: INV-VERIFY-010 self-test (${failures.length} case(s))`);
    for (const failure of failures) console.log(`  ${failure}`);
    return 1;
  }
  console.log(
    `PASS: INV-VERIFY-010 self-test — ${passed} cases (silent return, qualified receiver, nested ` +
      'walker, hard failure, non-walker read, justified absence, continue, absent corpus) behave',
  );
  return 0;
}

function singleFailure(evaluate) {
  try {
    evaluate();
    return 'no failure';
  } catch (error) {
    return error.message;
  }
}

function main(argv) {
  if (argv.includes('--selftest')) return runSelftest();
  const flag = argv.indexOf('--root');
  const root = flag >= 0 && argv[flag + 1] ? resolve(argv[flag + 1]) : REPO_ROOT;
  let paths;
  try {
    paths = corpusPaths(root);
  } catch (error) {
    console.log(`FAIL: ${error.message}`);
    return 1;
  }
  const { findings, parsed, walkers } = scan(paths);
  const problems = [];
  if (parsed < MIN_FILES) {
    problems.push(`parsed only ${parsed} gate sources (floor ${MIN_FILES}); the corpus moved (INV-VERIFY-002)`);
  }
  if (walkers < MIN_WALKERS) {
    problems.push(`inspected only ${walkers} directory walkers (floor ${MIN_WALKERS}); discovery broke`);
  }
  if (problems.length > 0 || findings.length > 0) {
    console.log('FAIL: INV-VERIFY-010 — an absent evidence tree must not read as a pass');
    for (const problem of problems) console.log(`  ${problem}`);
    for (const finding of findings) {
      console.log(
        `  ${relative(root, resolve(root, finding.path))}:${finding.line} ${finding.function}() answers ` +
          `"${finding.text}" with a silent pass around a directory walk; make the absence a hard failure`,
      );
    }
    return 1;
  }
  console.log(
    `PASS: INV-VERIFY-010 — ${parsed} gate sources, ${walkers} directory walkers; no absent-root ` +
      'fallback turns missing evidence into a pass',
  );
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}

export { CORPUS_ROOTS, MIN_FILES, MIN_WALKERS, SELFTEST_FIXTURES, corpusPaths, scanSource };
