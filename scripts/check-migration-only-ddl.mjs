#!/usr/bin/env node
/**
 * INV-CONTRACT-013: schema and privilege changes travel only through the
 * tracked Supabase migration chain. In particular, no repository executable
 * may expose an arbitrary-SQL RPC or send DDL directly through a database
 * driver. The detector parses JS/TS so prose and fixtures are not findings and
 * separately handles active shell commands.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import ts from 'typescript';

const ROOTS = [
  ['scripts', 100],
  ['backend', 2_000],
  ['apps', 2_000],
  ['packages', 5],
  ['supabase/functions', 300],
];
const SOURCE_EXTENSIONS = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx', '.sh', '.bash']);
const SKIP_DIRS = new Set(['node_modules', 'dist', 'coverage', 'build', '.dart_tool', '.next']);
const DDL = /\b(?:ALTER|COMMENT\s+ON|CREATE|DROP|GRANT|REVOKE|TRUNCATE)\s+(?:OR\s+REPLACE\s+)?(?:DATABASE|EXTENSION|FUNCTION|INDEX|MATERIALIZED\s+VIEW|POLICY|ROLE|SCHEMA|SEQUENCE|TABLE|TRIGGER|TYPE|VIEW)\b/i;
const EXEC_RPC = /(?:^|\/)rpc\/(?:exec|exec_sql)(?:\b|[/?#])/i;

function methodName(expression) {
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text;
  if (
    ts.isElementAccessExpression(expression) &&
    expression.argumentExpression &&
    (ts.isStringLiteral(expression.argumentExpression) ||
      ts.isNoSubstitutionTemplateLiteral(expression.argumentExpression))
  ) {
    return expression.argumentExpression.text;
  }
  return null;
}

function staticText(expression) {
  if (!expression) return '';
  if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) {
    return expression.text;
  }
  if (ts.isTemplateExpression(expression)) {
    return [expression.head.text, ...expression.templateSpans.map((span) => span.literal.text)].join('*');
  }
  if (
    ts.isBinaryExpression(expression) &&
    expression.operatorToken.kind === ts.SyntaxKind.PlusToken
  ) {
    return `${staticText(expression.left)}${staticText(expression.right)}`;
  }
  if (
    ts.isParenthesizedExpression(expression) ||
    ts.isAsExpression(expression) ||
    ts.isTypeAssertionExpression(expression)
  ) {
    return staticText(expression.expression);
  }
  return '';
}

function lineOf(sourceFile, node) {
  return sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
}

/** Find executable arbitrary-SQL transports or direct DDL calls in JS/TS. */
export function directExecutionFindingsIn(source, fileName = 'source.ts') {
  const kind = fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sourceFile = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, kind);
  const findings = [];

  function add(node, shape) {
    findings.push({ line: lineOf(sourceFile, node), shape });
  }

  function visit(node) {
    if (ts.isCallExpression(node)) {
      const method = methodName(node.expression);
      const first = staticText(node.arguments[0]);

      if (method === 'rpc' && /^(?:exec|exec_sql)$/i.test(first)) {
        add(node, `arbitrary SQL RPC .${method}('${first}')`);
      }
      if (method === 'fetch' || (ts.isIdentifier(node.expression) && node.expression.text === 'fetch')) {
        if (EXEC_RPC.test(first)) add(node, 'arbitrary SQL RPC endpoint');
      }
      if (
        ['query', 'execute', '$executeRaw', '$executeRawUnsafe'].includes(method ?? '') &&
        DDL.test(first)
      ) {
        add(node, `direct DDL through .${method}()`);
      }
    }

    if (ts.isTaggedTemplateExpression(node)) {
      const method = methodName(node.tag) ?? (ts.isIdentifier(node.tag) ? node.tag.text : '');
      const sql = staticText(node.template);
      if (['query', 'execute', '$executeRaw', '$executeRawUnsafe'].includes(method) && DDL.test(sql)) {
        add(node, `direct DDL through ${method} tagged template`);
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return findings;
}

/** Find active arbitrary-SQL transports in a shell program. */
export function shellExecutionFindingsIn(source) {
  const findings = [];
  const lines = source.split('\n');
  let command = '';
  let startLine = 0;

  const inspect = () => {
    if (!command) return;
    if (EXEC_RPC.test(command)) {
      findings.push({ line: startLine, shape: 'arbitrary SQL RPC endpoint' });
    }
    if (/\bpsql\b/.test(command) && /(?:^|\s)(?:-c|--command)(?:\s|=)/.test(command) && DDL.test(command)) {
      findings.push({ line: startLine, shape: 'direct DDL through psql command' });
    }
    command = '';
  };

  lines.forEach((raw, index) => {
    const trimmed = raw.trim();
    if (!command && (!trimmed || trimmed.startsWith('#'))) return;
    if (!command) startLine = index + 1;
    command += ` ${raw.replace(/\\\s*$/, '')}`;
    if (!/\\\s*$/.test(raw)) inspect();
  });
  inspect();
  return findings;
}

function walk(root, out = []) {
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(path, out);
      continue;
    }
    if (
      SOURCE_EXTENSIONS.has(extname(entry.name)) &&
      !/\.(?:test|spec)\.[^.]+$/.test(entry.name)
    ) {
      out.push(path);
    }
  }
  return out;
}

export function selftest() {
  const javascriptCases = [
    ["await db.rpc('exec_sql', { sql })", 1],
    ["fetch(base + '/rest/v1/rpc/exec', { body })", 1],
    ['fetch(`${base}/rest/v1/rpc/exec_sql`, options)', 1],
    ["await client.query('ALTER TABLE pupils ADD COLUMN x text')", 1],
    ['await prisma.$executeRaw`CREATE INDEX x ON pupils(id)`', 1],
    ["await db.rpc('settle_payment', args)", 0],
    ["const note = \"fetch('/rest/v1/rpc/exec_sql')\"; // client.query('DROP TABLE x')", 0],
  ];
  const shellCases = [
    ['curl https://example.test/rest/v1/rpc/exec_sql', 1],
    ['psql "$DB" -c \'CREATE TABLE unsafe(id int)\'', 1],
    ['# curl https://example.test/rest/v1/rpc/exec_sql', 0],
    ['supabase db reset', 0],
  ];
  const failures = [];
  javascriptCases.forEach(([source, expected], index) => {
    const actual = directExecutionFindingsIn(source).length;
    if (actual !== expected) failures.push(`javascript case ${index + 1}: expected ${expected}, got ${actual}`);
  });
  shellCases.forEach(([source, expected], index) => {
    const actual = shellExecutionFindingsIn(source).length;
    if (actual !== expected) failures.push(`shell case ${index + 1}: expected ${expected}, got ${actual}`);
  });
  return failures;
}

function main() {
  const proofFailures = selftest();
  if (proofFailures.length > 0) {
    console.error('FAIL: migration-only detector self-test failed:');
    proofFailures.forEach((failure) => console.error(`  ${failure}`));
    process.exit(1);
  }
  if (process.argv.includes('--selftest')) {
    console.log('PASS: migration-only detector (11 mutation/control shapes)');
    return;
  }

  const files = [];
  for (const [root, floor] of ROOTS) {
    let rootFiles;
    try {
      rootFiles = walk(root).sort();
    } catch (error) {
      console.error(`FAIL: could not scan ${root}: ${error.message}`);
      process.exit(1);
    }
    if (rootFiles.length < floor) {
      console.error(`FAIL: scanned only ${rootFiles.length} executable sources under ${root} (floor ${floor}).`);
      process.exit(1);
    }
    files.push(...rootFiles);
  }

  const findings = [];
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    const detected = ['.sh', '.bash'].includes(extname(file))
      ? shellExecutionFindingsIn(source)
      : directExecutionFindingsIn(source, file);
    detected.forEach((finding) => findings.push(`${file}:${finding.line}: ${finding.shape}`));
  }

  if (findings.length > 0) {
    console.error('FAIL: executable SQL bypasses the tracked migration chain:');
    findings.forEach((finding) => console.error(`  ${finding}`));
    process.exit(1);
  }
  console.log(`PASS: ${files.length} executable sources contain no direct schema/privilege execution bypass`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
