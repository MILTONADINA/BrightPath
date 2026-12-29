#!/usr/bin/env node
/**
 * INV-CONTRACT-012: client surfaces do not bypass the NestJS API with
 * PostgREST, database RPC, Edge Function, Realtime, or Storage SDK calls.
 *
 * The former script walked `<repo>/src` (a directory that does not exist),
 * crashed before opening a file, and was invoked by no gate. This guard derives
 * both client roots from the repository, floors each one independently, parses
 * TypeScript so comments/examples are not findings, and treats the receiver's
 * local name as irrelevant (an injected/wrapped client is still a bypass).
 */
import { readFileSync, readdirSync, realpathSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkAgentToolConfig } from './agent-tool-config.mjs';
import { parseTapCounts, summaryProblems } from './run-governance-bootstrap-proof.mjs';

// Focused configuration fixtures need neither the TypeScript parser nor client
// source proofs. Avoid loading that compiler in every isolated attack process.
const agentConfigOnly = process.argv.includes('--agent-config-only');
const ts = agentConfigOnly ? undefined : (await import('typescript')).default;

const ROOTS = [
  ['apps/portal/src', 2_000],
  ['apps/marketing/src', 20],
];
const FLUTTER_ROOT = ['apps/flutter/lib', 350];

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

function unwrap(expression) {
  while (
    ts.isParenthesizedExpression(expression) ||
    ts.isAsExpression(expression) ||
    ts.isTypeAssertionExpression(expression) ||
    ts.isNonNullExpression(expression)
  ) {
    expression = expression.expression;
  }
  return expression;
}

function propertyPath(expression) {
  expression = unwrap(expression);
  if (ts.isIdentifier(expression)) return [expression.text];
  if (ts.isPropertyAccessExpression(expression)) {
    const parent = propertyPath(expression.expression);
    return parent ? [...parent, expression.name.text] : null;
  }
  if (
    ts.isElementAccessExpression(expression) &&
    expression.argumentExpression &&
    (ts.isStringLiteral(expression.argumentExpression) ||
      ts.isNoSubstitutionTemplateLiteral(expression.argumentExpression))
  ) {
    const parent = propertyPath(expression.expression);
    return parent ? [...parent, expression.argumentExpression.text] : null;
  }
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
      const callPath = propertyPath(node.expression);
      const edgeInvoke =
        callPath?.at(-2) === 'functions' && callPath?.at(-1) === 'invoke';
      const realtimeChannel = method === 'channel';
      const directData =
        method === 'rpc' || (method === 'from' && !isStandardFrom(receiver));
      if ((directData || edgeInvoke || realtimeChannel) && receiver) {
        const findingMethod = edgeInvoke ? 'functions.invoke' : method;
        findings.push({
          line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1,
          method: findingMethod,
          text: node.getText(sourceFile).slice(0, 160),
        });
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  return findings;
}

/**
 * Replace Dart comments and string contents with spaces while retaining every
 * newline. The direct-boundary guard must not treat documentation/examples as
 * executable calls, and preserving newlines keeps diagnostics reviewable.
 */
function dartCodeOnly(source) {
  const out = [...source];
  let index = 0;
  const blank = (position) => {
    if (out[position] !== '\n') out[position] = ' ';
  };
  while (index < source.length) {
    if (source.startsWith('//', index)) {
      while (index < source.length && source[index] !== '\n') blank(index++);
      continue;
    }
    if (source.startsWith('/*', index)) {
      let depth = 0;
      while (index < source.length) {
        if (source.startsWith('/*', index)) {
          depth += 1;
          blank(index++);
          blank(index++);
        } else if (source.startsWith('*/', index)) {
          depth -= 1;
          blank(index++);
          blank(index++);
          if (depth === 0) break;
        } else {
          blank(index++);
        }
      }
      continue;
    }

    const rawPrefix =
      (source[index] === 'r' || source[index] === 'R') &&
      (source[index + 1] === "'" || source[index + 1] === '"');
    const quoteIndex = rawPrefix ? index + 1 : index;
    const quote = source[quoteIndex];
    if (quote === "'" || quote === '"') {
      const raw = rawPrefix;
      const triple = source.slice(quoteIndex, quoteIndex + 3) === quote.repeat(3);
      const closing = triple ? quote.repeat(3) : quote;
      const start = index;
      index = quoteIndex + closing.length;
      while (index < source.length) {
        if (!raw && source[index] === '\\') {
          blank(index++);
          if (index < source.length) blank(index++);
          continue;
        }
        if (source.startsWith(closing, index)) {
          index += closing.length;
          break;
        }
        index += 1;
      }
      for (let position = start; position < index; position += 1) blank(position);
      continue;
    }
    index += 1;
  }
  return out.join('');
}

function lineAt(source, position) {
  return source.slice(0, position).split('\n').length;
}

/** Return direct Supabase business-transport calls from Flutter production code. */
export function directFlutterSupabaseCallsIn(source) {
  const code = dartCodeOnly(source);
  const aliases = new Set();
  const aliasPatterns = [
    /\bSupabaseClient\s+([A-Za-z_]\w*)\b/g,
    /\b(?:final|var|late\s+final)\s+([A-Za-z_]\w*)\s*=\s*Supabase\s*\.\s*instance\s*\.\s*client\b/g,
  ];
  for (const pattern of aliasPatterns) {
    for (const match of code.matchAll(pattern)) aliases.add(match[1]);
  }

  const patterns = [
    {
      regex:
        /\bSupabase\s*\.\s*instance\s*\.\s*client\s*\.\s*(from|rpc|channel|storage|functions)\b/g,
      method: (match) => match[1],
    },
    ...[...aliases].map((alias) => ({
      regex: new RegExp(
        `\\b${alias}\\s*\\.\\s*(from|rpc|channel|storage|functions)\\b`,
        'g',
      ),
      method: (match) => match[1],
    })),
  ];

  const findings = [];
  const seen = new Set();
  for (const { regex, method } of patterns) {
    for (const match of code.matchAll(regex)) {
      const key = `${match.index}:${method(match)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const line = lineAt(code, match.index);
      findings.push({
        line,
        method: method(match),
        text: source.split('\n')[line - 1]?.trim().slice(0, 160) ?? '',
      });
    }
  }
  return findings.sort((left, right) => left.line - right.line);
}

function walk(
  root,
  out = [],
  sourcePattern = /\.tsx?$/,
  testPattern = /\.(?:test|spec)\.[cm]?tsx?$/,
) {
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, entry.name);
    if (entry.isDirectory()) {
      if (!['node_modules', 'dist', 'build', 'coverage', 'tests', '__tests__'].includes(entry.name)) {
        walk(path, out, sourcePattern, testPattern);
      }
    } else if (
      sourcePattern.test(entry.name) &&
      !testPattern.test(entry.name)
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
    ['supabase.functions.invoke("settle-payment", { body })', 1],
    ['client["functions"]["invoke"]("send-email")', 1],
    ['supabase.channel("tenant-feed").on("postgres_changes", {}, cb)', 1],
    ['Array.from(rows); Uint8Array.from(bytes)', 0],
    ['// supabase.rpc("example")\nconst note = "db.from(ignored)";', 0],
    ['auth.invoke("local-method"); thing.channels("plural")', 0],
  ];
  const failures = cases.flatMap(([source, expected], index) => {
    const actual = directDatabaseCallsIn(source).length;
    return actual === expected
      ? []
      : [`TypeScript case ${index + 1}: expected ${expected}, got ${actual}`];
  });
  const dartCases = [
    ["Supabase.instance.client.channel('messages')", 1],
    ["Supabase.instance.client.from('students').select()", 1],
    ['final db = Supabase.instance.client; db.rpc(\'danger\');', 1],
    ['void run(SupabaseClient client) { client.functions.invoke(\'x\'); }', 1],
    ['Supabase.instance.client.auth.refreshSession()', 0],
    ["// Supabase.instance.client.channel('example')\nfinal note = '.rpc()';", 0],
    ['Map<String, dynamic>.from(row); MethodChannel(\'safe\');', 0],
  ];
  failures.push(
    ...dartCases.flatMap(([source, expected], index) => {
      const actual = directFlutterSupabaseCallsIn(source).length;
      return actual === expected
        ? []
        : [`Dart case ${index + 1}: expected ${expected}, got ${actual}`];
    }),
  );
  return failures;
}

function main() {
  const proofFailures = agentConfigOnly ? [] : selftest();
  if (proofFailures.length > 0) {
    console.error('FAIL: direct-database detector self-test failed:');
    proofFailures.forEach((failure) => console.error(`  ${failure}`));
    process.exit(1);
  }
  if (process.argv.includes('--selftest')) {
    const proof = spawnSync(
      process.execPath,
      [
        '--test',
        '--test-concurrency=1',
        '--test-reporter=tap',
        fileURLToPath(new URL('./agent-tool-config.test.mjs', import.meta.url)),
      ],
      { encoding: 'utf8', maxBuffer: 2 ** 24, timeout: 600_000 }
    );
    const output = `${proof.stdout ?? ''}${proof.stderr ?? ''}`;
    const problem = summaryProblems(output, proof.status, 11);
    if (proof.error || problem) {
      console.error(`FAIL: INV-SEC-127 self-test: ${proof.error?.message ?? problem}`);
      console.error(output);
      process.exit(1);
    }
    console.log('PASS: canonical-client-boundary detector (17 mutation shapes)');
    const count = parseTapCounts(output).tests;
    console.log(
      `PASS: INV-SEC-127 tracked agent configuration attack self-test (${count} tests; floor 11)`
    );
    return;
  }

  try {
    const rootFlag = process.argv.indexOf('--agent-config-root');
    const { files: configs, findings: configFindings } = checkAgentToolConfig(
      rootFlag < 0 ? undefined : process.argv[rootFlag + 1]
    );
    if (configFindings.length > 0) {
      configFindings.forEach((finding) => console.error(`FAIL: ${finding}`));
      process.exit(1);
    }
    console.log(
      `PASS: INV-SEC-127 ${configs.length} tracked agent configuration files; no hosted database MCP or unpinned fetched tool`
    );
  } catch (error) {
    console.error(`FAIL: INV-SEC-127: ${error.message}`);
    process.exit(1);
  }
  if (agentConfigOnly) return;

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

  let flutterFiles;
  try {
    flutterFiles = walk(
      FLUTTER_ROOT[0],
      [],
      /\.dart$/,
      /_test\.dart$/,
    ).sort();
  } catch (error) {
    console.error(`FAIL: could not scan ${FLUTTER_ROOT[0]}: ${error.message}`);
    process.exit(1);
  }
  if (flutterFiles.length < FLUTTER_ROOT[1]) {
    console.error(
      `FAIL: scanned only ${flutterFiles.length} source files under ${FLUTTER_ROOT[0]} (floor ${FLUTTER_ROOT[1]}).`,
    );
    process.exit(1);
  }

  const findings = [];
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    for (const finding of directDatabaseCallsIn(source, kind)) {
      findings.push(`${file}:${finding.line}: .${finding.method}() — ${finding.text}`);
    }
  }
  for (const file of flutterFiles) {
    const source = readFileSync(file, 'utf8');
    for (const finding of directFlutterSupabaseCallsIn(source)) {
      findings.push(`${file}:${finding.line}: .${finding.method} — ${finding.text}`);
    }
  }

  if (findings.length > 0) {
    console.error(
      'FAIL: client business data bypasses the canonical NestJS API via Supabase transport:',
    );
    findings.forEach((finding) => console.error(`  ${finding}`));
    process.exit(1);
  }
  console.log(
    `PASS: ${files.length + flutterFiles.length} portal/marketing/Flutter source files contain no direct Supabase business transport calls`,
  );
}

// INV-SEC-127: compare resolved paths. Node resolves symbolic links for
// import.meta.url but not for argv[1], and a skipped main() exits 0.
function startedAsMainModule() {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (startedAsMainModule()) main();
