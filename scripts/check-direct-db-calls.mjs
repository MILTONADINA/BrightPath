#!/usr/bin/env node
/**
 * INV-CONTRACT-012: browser surfaces do not bypass the NestJS API with
 * PostgREST `.from()` or database `.rpc()` calls.
 *
 * The former script walked `<repo>/src` (a directory that does not exist),
 * crashed before opening a file, and was invoked by no gate. This guard derives
 * both client roots from the repository, floors each one independently, parses
 * TypeScript so comments/examples are not findings, and treats the receiver's
 * local name as irrelevant (an injected/wrapped client is still a bypass).
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

const ROOTS = [
  ['apps/portal/src', 2_000],
  ['apps/marketing/src', 20],
];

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

function receiverOf(expression) {
  if (ts.isPropertyAccessExpression(expression)) return expression.expression;
  if (ts.isElementAccessExpression(expression)) return expression.expression;
  return null;
}

function isStandardFrom(receiver) {
  if (!receiver) return false;
  while (
    ts.isParenthesizedExpression(receiver) ||
    ts.isAsExpression(receiver) ||
    ts.isTypeAssertionExpression(receiver) ||
    ts.isNonNullExpression(receiver)
  ) {
    receiver = receiver.expression;
  }
  if (!ts.isIdentifier(receiver)) return false;
  return new Set([
    'Array',
    'BigInt64Array',
    'BigUint64Array',
    'Float32Array',
    'Float64Array',
    'Int8Array',
    'Int16Array',
    'Int32Array',
    'Uint8Array',
    'Uint8ClampedArray',
    'Uint16Array',
    'Uint32Array',
  ]).has(receiver.text);
}

/** Return line/method evidence for PostgREST/RPC calls in one source file. */
export function directDatabaseCallsIn(source, kind = ts.ScriptKind.TSX) {
  const sourceFile = ts.createSourceFile(
    'client-source.tsx',
    source,
    ts.ScriptTarget.Latest,
    true,
    kind,
  );
  const findings = [];
  function visit(node) {
    if (ts.isCallExpression(node)) {
      const method = methodName(node.expression);
      const receiver = receiverOf(node.expression);
      if (
        (method === 'rpc' || (method === 'from' && !isStandardFrom(receiver))) &&
        receiver
      ) {
        findings.push({
          line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1,
          method,
          text: node.getText(sourceFile).slice(0, 160),
        });
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  return findings;
}

function walk(root, out = []) {
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, entry.name);
    if (entry.isDirectory()) {
      if (!['node_modules', 'dist', 'build', 'coverage', 'tests', '__tests__'].includes(entry.name)) {
        walk(path, out);
      }
    } else if (
      /\.tsx?$/.test(entry.name) &&
      !/\.(?:test|spec)\.[cm]?tsx?$/.test(entry.name)
    ) {
      out.push(path);
    }
  }
  return out;
}

export function selftest() {
  const cases = [
    ['supabase.from("students").select("*")', 1],
    ['supabase.rpc("get_vendor_metrics")', 1],
    ['this.client.rpc("settle_payment")', 1],
    ['(db as PostgrestClient)["from"]("grades")', 1],
    ['Array.from(rows); Uint8Array.from(bytes)', 0],
    ['// supabase.rpc("example")\nconst note = "db.from(ignored)";', 0],
  ];
  return cases.flatMap(([source, expected], index) => {
    const actual = directDatabaseCallsIn(source).length;
    return actual === expected
      ? []
      : [`case ${index + 1}: expected ${expected}, got ${actual}`];
  });
}

function main() {
  const proofFailures = selftest();
  if (proofFailures.length > 0) {
    console.error('FAIL: direct-database detector self-test failed:');
    proofFailures.forEach((failure) => console.error(`  ${failure}`));
    process.exit(1);
  }
  if (process.argv.includes('--selftest')) {
    console.log('PASS: direct-database detector (6 mutation shapes)');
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
      console.error(
        `FAIL: scanned only ${rootFiles.length} source files under ${root} (floor ${floor}).`,
      );
      process.exit(1);
    }
    files.push(...rootFiles);
  }

  const findings = [];
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    for (const finding of directDatabaseCallsIn(source, kind)) {
      findings.push(`${file}:${finding.line}: .${finding.method}() — ${finding.text}`);
    }
  }

  if (findings.length > 0) {
    console.error(
      'FAIL: browser business data bypasses the canonical NestJS API via Supabase:',
    );
    findings.forEach((finding) => console.error(`  ${finding}`));
    process.exit(1);
  }
  console.log(
    `PASS: ${files.length} portal/marketing source files contain no direct PostgREST/RPC calls`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) main();
