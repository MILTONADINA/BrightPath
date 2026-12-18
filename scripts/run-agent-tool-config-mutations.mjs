#!/usr/bin/env node
/** INV-SEC-127 / INV-VERIFY-001: replay rejection/preservation proofs on guard copies. */
// INV-VERIFY-038: historical revisions are read-only inputs, never maintenance destinations.
// All writes below target fresh replay copies, not a reviewed baseline.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { singleTapCounts } from './lib/node-test-count.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const guard = readFileSync(join(ROOT, 'scripts/agent-tool-config.mjs'), 'utf8');
const gate = readFileSync(join(ROOT, 'scripts/check-direct-db-calls.mjs'), 'utf8');
const tests = readFileSync(join(ROOT, 'scripts/agent-tool-config.test.mjs'), 'utf8');
const rootDeclaration = "const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');";

function replaceOnce(source, before, after) {
  assert.equal(source.split(before).length, 2, `mutation anchor must occur once: ${before}`);
  return source.replace(before, after);
}

function replay(
  source,
  name,
  pattern,
  expectedFailures,
  expectedTests,
  assertions = expectedFailures ? { '0 !== 1': expectedFailures } : {}
) {
  // Keep disposable suites outside the watched source tree so concurrent
  // registration/inventory guards cannot mistake them for production tests.
  const root = mkdtempSync(join(tmpdir(), 'bp-sec-016-replay-'));
  try {
    const checker = join(root, 'agent-tool-config.mjs');
    const boundary = join(root, 'check-direct-db-calls.mjs');
    const suite = join(root, 'agent-tool-config.test.mjs');
    writeFileSync(
      checker,
      replaceOnce(source, rootDeclaration, `const ROOT = ${JSON.stringify(ROOT)};`)
    );
    writeFileSync(
      boundary,
      replaceOnce(
        gate,
        "'./run-governance-bootstrap-proof.mjs'",
        JSON.stringify(pathToFileURL(join(ROOT, 'scripts/run-governance-bootstrap-proof.mjs')).href)
      )
    );
    writeFileSync(
      suite,
      replaceOnce(
        replaceOnce(
          replaceOnce(tests, rootDeclaration, `const ROOT = ${JSON.stringify(ROOT)};`),
          // The copy lives outside scripts/, so its relative helper import must point at the tree.
          "from './test-temp-root.mjs';",
          `from ${JSON.stringify(pathToFileURL(join(ROOT, 'scripts/test-temp-root.mjs')).href)};`
        ),
        "const GATE = join(ROOT, 'scripts/check-direct-db-calls.mjs');",
        `const GATE = ${JSON.stringify(boundary)};`
      )
    );
    const result = spawnSync(
      process.execPath,
      [
        '--test',
        '--test-concurrency=1',
        '--test-reporter=tap',
        `--test-name-pattern=${pattern}`,
        suite,
      ],
      { cwd: ROOT, encoding: 'utf8', maxBuffer: 2 ** 24, timeout: 600_000 }
    );
    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
    process.stdout.write(output);
    assert.ifError(result.error);
    assert.equal(result.signal, null, `${name}: interrupted process`);
    assert.equal(result.status, expectedFailures ? 1 : 0, `${name}: unexpected exit`);
    for (const [field, expected] of Object.entries({
      tests: expectedTests,
      pass: expectedTests - expectedFailures,
      fail: expectedFailures,
      cancelled: 0,
      skipped: 0,
      todo: 0,
    })) {
      const value = singleTapCounts(output)[field];
      assert.equal(typeof value, 'number', `${name}: missing/duplicate ${field} summary`);
      assert.equal(value, expected, `${name}: unexpected ${field}`);
    }
    for (const [assertion, expected] of Object.entries(assertions)) {
      assert.equal(
        output.split(assertion).length - 1,
        expected,
        `${name}: failure must reproduce the original rejection/preservation assertion`
      );
    }
    console.log(
      `${expectedFailures ? 'EXPECTED-RED' : 'GREEN'}: ${name}; exit=${result.status}; tests=${expectedTests}; failures=${expectedFailures}`
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const args = process.argv.slice(2);
assert.ok(
  args.length === 0 ||
    (args.length === 2 && ['--baseline', '--r5-baseline', '--r6-baseline'].includes(args[0])),
  'usage: node scripts/run-agent-tool-config-mutations.mjs [--baseline REV | --r5-baseline REV | --r6-baseline REV]'
);
if (args.length) {
  assert.match(args[1], /^[a-f0-9]{7,40}$/, 'baseline must be an explicit commit identifier');
  const historicalSource = execFileSync(
    'git',
    ['show', `${args[1]}:scripts/agent-tool-config.mjs`],
    {
      cwd: ROOT,
      encoding: 'utf8',
    }
  );
  if (args[0] === '--baseline') {
    replay(historicalSource, `pre-fix baseline ${args[1]}`, '^R3 ', 5, 5);
  } else if (args[0] === '--r5-baseline') {
    replay(historicalSource, `R5 pre-fix baseline ${args[1]}`, '^R5 ', 5, 5, {
      '0 !== 1': 4,
      '1 !== 0': 1,
    });
  } else {
    replay(historicalSource, `R6 pre-fix baseline ${args[1]}`, '^R6 ', 6, 6);
  }
}
replay(guard, 'R3 fixed guards', '^R3 ', 0, 5);
for (const [name, before, after] of [
  [
    'gemini-httpUrl',
    'if (/^(?:url|httpUrl|serverUrl|endpoint)$/i.test(key) && mcp)',
    'if (/^(?:url|serverUrl|endpoint)$/i.test(key) && mcp)',
  ],
  [
    'escaped-shell-fetch',
    'problems.push(...invocationProblems(words(argv[2]), inMcp, root, cwd, depth + 1));',
    'return problems;',
  ],
  ['pinned-remote-bridge', 'if (inMcp) {', 'if (false) {'],
  ['yaml-shared-alias', 'const context = inMcp ? 2 : 1;', 'const context = 1;'],
  ['no-install-overridden', 'if (localOnly && (fetchEnabled || packageFlag))', 'if (false)'],
]) {
  replay(replaceOnce(guard, before, after), `disabled ${name} guard`, `^R3 ${name}:`, 1, 1);
}
replay(guard, 'R3 restored guards', '^R3 ', 0, 5);
console.log('PASS: all five R3 guard mutations rejected; restored guards pass; exit=0');

replay(guard, 'R5 fixed guards', '^R5 ', 0, 5);
for (const [name, before, after, assertions] of [
  [
    'npm-global-option',
    'const runner = fetchInvocation(argv, root, cwd);',
    "if (binaryName(argv[0]) === 'npm' && !['exec', 'x'].includes(argv[1])) return [];\n  const runner = fetchInvocation(argv, root, cwd);",
    { '0 !== 1': 1 },
  ],
  [
    'npm-exec-alias',
    'const runner = fetchInvocation(argv, root, cwd);',
    "if (binaryName(argv[0]) === 'npm' && argv.includes('x')) return [];\n  const runner = fetchInvocation(argv, root, cwd);",
    { '0 !== 1': 1 },
  ],
  [
    'pnpm-global-option',
    'const runner = fetchInvocation(argv, root, cwd);',
    "if (['pnpm', 'yarn'].includes(binaryName(argv[0])) && argv[1] !== 'dlx') return [];\n  const runner = fetchInvocation(argv, root, cwd);",
    { '0 !== 1': 1 },
  ],
  [
    'direct-executable-path',
    'const argv = [...(direct ? [value.command] : words(value.command)), ...args];',
    'const argv = [...words(value.command), ...args];',
    { '1 !== 0': 1 },
  ],
  [
    'endpoint-schema',
    'if (/^(?:url|httpUrl|serverUrl|endpoint)$/i.test(key) && mcp)',
    "if (typeof child === 'string' && /^(?:url|httpUrl|serverUrl|endpoint)$/i.test(key) && mcp)",
    { '0 !== 1': 1 },
  ],
]) {
  replay(
    replaceOnce(guard, before, after),
    `disabled ${name} guard`,
    `^R5 ${name}:`,
    1,
    1,
    assertions
  );
}
replay(guard, 'R5 restored guards', '^R5 ', 0, 5);
console.log('PASS: all five R5 guard mutations detected; restored guards pass; exit=0');

replay(guard, 'R6 fixed guards', '^R6 ', 0, 6);
for (const [name, before, after] of [
  ['launcher-grammar', 'unsupported(binary);', 'return problems;'],
  ['bunx-latest', 'unsupported(binary);', 'return problems;'],
  [
    'repository-containment',
    'function containedPath(path, root, cwd = root) {',
    'function containedPath(path, root, cwd = root) {\n  return path;',
  ],
  [
    'command-schema',
    "if ('command' in value || 'args' in value)",
    "if (typeof value.command === 'string')",
  ],
  ['vscode-servers', 'mcpServers|mcp_servers|mcp|servers', 'mcpServers|mcp_servers|mcp'],
  [
    'exact-version',
    'if (!(python ? PYTHON_PIN : NPM_PIN).test(spec)) {',
    'if (!(python ? PYTHON_PIN : /@[0-9]+\\.[0-9]+\\.[0-9]+(?:-[0-9A-Za-z.-]+)?(?:\\+[0-9A-Za-z.-]+)?$/).test(spec)) {',
  ],
]) {
  const mutant = replaceOnce(guard, before, after);
  replay(mutant, `disabled R6 ${name} guard`, `^R6 ${name}:`, 1, 1);
}
replay(
  replaceOnce(guard, ".replace(/\\.(?:cmd|exe)$/i, '');", ".replace(/\\.cmd$/i, '');"),
  'disabled R6 interpreter-exe guard',
  '^R6 repository-containment:',
  1,
  1
);
replay(guard, 'R6 restored guards', '^R6 ', 0, 6);
console.log('PASS: all seven R6 guard mutations detected; restored guards pass; exit=0');
