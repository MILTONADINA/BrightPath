// INV-VERIFY-001: real enforcement-removal proofs precede certification.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { assertRemovalProofExecutes } from './checker-removal-gate-harness.mjs';
import {
  analyze,
  gateBlocks,
  gateInvocations,
  isProofSuite,
  looksLikeSelftestHost,
  PROOF_SUITES,
  staleProofSuites,
  unprovenInvocations,
} from './check-gate-mutation-proofs.mjs';

const gateText = readFileSync('scripts/ci-local-gates.sh', 'utf8');
const supports = (script) => looksLikeSelftestHost(readFileSync(script, 'utf8'));
const removalCheckers = [
  ['45', 'scripts/scan-edge-unchecked-writes.mjs'],
  ['6', 'scripts/check-edge-control-plane-rows.mjs'],
];

for (const [gate, checker, proof] of [
  ['88', 'scripts/check-grant-before-rls.mjs', 'scripts/check-grant-before-rls.test.mjs'],
  ['62', 'scripts/check-migration-rls.mjs', 'scripts/check-migration-rls.test.mjs'],
]) {
  test(`${checker}: actual removal suite runs before certification in gate [${gate}]`, (t) => {
    assertRemovalProofExecutes(gateText, gate, checker, proof, t);
    // Supplement execution evidence with the existing cheap command/status checks.
    const { joined, blocks } = gateBlocks(gateText);
    const index = blocks.findIndex((block) => block.id === gate);
    assert.ok(index >= 0, 'the existing gate must remain');
    const section = joined.slice(blocks[index].start, blocks[index + 1]?.start);
    const proofCommand = new RegExp(
      String.raw`^[ \t]*node_test_floor[ \t]+'[^'\n]+'[ \t]+${proof.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[ \t]+[1-9]\d*[ \t]*$`,
      'm'
    ).exec(section);
    const proofAt = proofCommand?.index ?? -1;
    const plainAt = gateInvocations(section).invocations.find(
      (invocation) => invocation.script === checker && !invocation.args.includes('--selftest')
    )?.order;
    assert.ok(proofAt >= 0, 'the actual enforcement-removal suite must run as an unmasked command');
    assert.ok(
      plainAt > proofAt,
      'removal proof must precede the plain checker, not follow certification'
    );
    assert.match(section.slice(proofAt, plainAt), /\[ \$\? -ne 0 \] && fail=1/);
    assert.match(
      section.slice(proofAt + proofCommand[0].length),
      /^\n\[ \$\? -ne 0 \] && fail=1(?:\n|$)/,
      'the proof exit status must feed fail directly, without an intervening command'
    );
  });
}

for (const [gate, checker] of removalCheckers) {
  test(`${checker}: --selftest executes original, guard-removed and restored assertions`, () => {
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const result = spawnSync(process.execPath, [checker, '--selftest'], {
      env,
      encoding: 'utf8',
      timeout: 60_000,
      maxBuffer: 2 * 1024 * 1024,
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const name = checker.slice('scripts/'.length);
    for (const [phase, status] of [
      ['original', 0],
      ['guard-removed', 1],
      ['restored', 0],
    ]) {
      assert.ok(
        result.stdout.includes(`G6.2 ${name} phase=${phase} exit=${status}`),
        `${checker}: --selftest must run the real removal proof (${phase}), not just classify inputs`
      );
    }
    assert.match(result.stdout, /code: 'ERR_ASSERTION'/);
    assert.match(result.stdout, /^# tests 1$/m);
    assert.match(result.stdout, /^# pass 1$/m);
    assert.match(result.stdout, /^# fail 0$/m);
    assert.match(result.stdout, /^# skipped 0$/m);
  });

  test(`${checker}: inventory recognizes a supported proof actually wired first in gate [${gate}]`, (t) => {
    assertRemovalProofExecutes(gateText, gate, checker, '--selftest', t);
    assert.equal(supports(checker), true, 'checker must implement the supported selftest protocol');
    const invocations = gateInvocations(gateText).invocations.filter(
      (item) => item.script === checker
    );
    assert.equal(invocations.length, 2, 'both proof and plain certification remain explicit');
    assert.deepEqual(
      invocations.map((item) => item.gate),
      [gate, gate]
    );
    assert.match(invocations[0].args, /--selftest\b/);
    assert.doesNotMatch(invocations[1].args, /--selftest\b/);
    assert.deepEqual(
      analyze(gateText, supports).findings.filter((item) => item.script === checker),
      []
    );
    assert.deepEqual(
      unprovenInvocations(gateText, supports).filter((item) => item.script === checker),
      []
    );
    const withoutProof = gateText.replace(`node ${checker} --selftest`, `node ${checker}`);
    assert.ok(analyze(withoutProof, supports).findings.some((item) => item.script === checker));
  });
}

const wiringMutations = [
  {
    label: 'selftest adapter: absent removal evidence accepted',
    target: 'revert-proof-fixture.mjs',
    testName: 'selftest adapter rejects a named test without any enforcement removal',
    mutate: (source) => source.replace('!hasRemovalProof ||', 'false ||'),
  },
  ...[
    ['88', 'grant-before-RLS replay mutation proof', 'check-grant-before-rls'],
    ['62', 'migration RLS lint mutation proof', 'check-migration-rls'],
  ].flatMap(([gate, label, name]) =>
    [
      ['no-op', (command) => `: ${command}`],
      ['commented-out', (command) => `# ${command}`],
      ['masked with true', (command) => `${command} || true`],
      ['masked with colon', (command) => `${command} || :`],
      ['piped status', (command) => `${command} | tee /dev/null`],
    ].map(([mode, disable]) => ({
      label: `${name}: ${mode} removal proof`,
      target: 'ci-local-gates.sh',
      executionFailure: mode === 'no-op',
      testName: `scripts/${name}.mjs: actual removal suite runs before certification in gate [${gate}]`,
      mutate: (source) => {
        const proof = new RegExp(
          String.raw`node_test_floor '${label}'[\\\s]+scripts/${name}\.test\.mjs \d+`
        );
        assert.match(source, proof, 'the actual proof command must be found');
        return source.replace(proof, (command) => disable(command));
      },
    }))
  ),
  ...[
    ['88', 'grant-before-RLS replay mutation proof', 'check-grant-before-rls'],
    ['62', 'migration RLS lint mutation proof', 'check-migration-rls'],
  ].flatMap(([gate, label, name]) =>
    [
      ['if-false', (block) => `if false; then\n${block}fi\n`],
      ['heredoc-noop', (block) => `: <<'REMOVAL_PROOF_NOOP'\n${block}REMOVAL_PROOF_NOOP\n`],
      ['duplicate', (block) => block + block],
    ].map(([mode, disable]) => ({
      label: `${name}: ${mode} removal proof`,
      target: 'ci-local-gates.sh',
      executionFailure: true,
      testName: `scripts/${name}.mjs: actual removal suite runs before certification in gate [${gate}]`,
      mutate: (source) => {
        const proof = new RegExp(
          String.raw`node_test_floor '${label}'[\\\s]+scripts/${name}\.test\.mjs \d+\n\[ \$\? -ne 0 \] && fail=1\n`
        );
        assert.match(source, proof, 'the actual proof and its status handler must be found');
        return source.replace(proof, (block) => disable(block));
      },
    }))
  ),
  ...[
    ['88', 'grant-before-RLS replay mutation proof', 'check-grant-before-rls'],
    ['62', 'migration RLS lint mutation proof', 'check-migration-rls'],
  ].map(([gate, label, name]) => ({
    label: `${name}: late removal proof`,
    target: 'ci-local-gates.sh',
    executionFailure: true,
    testName: `scripts/${name}.mjs: actual removal suite runs before certification in gate [${gate}]`,
    mutate: (source) => {
      const proof = new RegExp(
        String.raw`node_test_floor '${label}'[\\\s]+scripts/${name}\.test\.mjs \d+\n\[ \$\? -ne 0 \] && fail=1\n`
      );
      const block = source.match(proof)?.[0];
      assert.ok(block, 'the actual removal suite must be found exactly');
      const without = source.replace(block, '');
      const plain = `node scripts/${name}.mjs\n[ $? -ne 0 ] && fail=1\n`;
      assert.ok(without.includes(plain));
      return without.replace(plain, plain + block);
    },
  })),
  ...removalCheckers.flatMap(([gate, checker]) => [
    {
      label: `${checker}: bypassed removal selftest`,
      target: checker.slice('scripts/'.length),
      testName: `${checker}: --selftest executes original, guard-removed and restored assertions`,
      mutate: (source) => source.replace('runGuardRemovalSelftest(\n', '(() => 0)(\n'),
    },
    {
      label: `${checker}: missing in-gate proof`,
      target: 'ci-local-gates.sh',
      executionFailure: true,
      testName: `${checker}: inventory recognizes a supported proof actually wired first in gate [${gate}]`,
      mutate: (source) => source.replace(`node ${checker} --selftest\n`, ''),
    },
  ]),
  ...removalCheckers.flatMap(([gate, checker]) =>
    [
      ['no-op', (block) => `: ${block}`],
      ['if-false', (block) => `if false; then\n${block}fi\n`],
      ['heredoc-noop', (block) => `: <<'REMOVAL_PROOF_NOOP'\n${block}REMOVAL_PROOF_NOOP\n`],
      ['duplicate', (block) => block + block],
      ['late', (block, plain) => plain + block],
    ].map(([mode, disable]) => ({
      label: `${checker}: ${mode} removal selftest`,
      target: 'ci-local-gates.sh',
      executionFailure: true,
      testName: `${checker}: inventory recognizes a supported proof actually wired first in gate [${gate}]`,
      mutate: (source) => {
        const block = `node ${checker} --selftest\n[ $? -ne 0 ] && fail=1\n`;
        assert.ok(
          source.includes(block),
          'the actual selftest and its status handler must be found'
        );
        if (mode !== 'late') return source.replace(block, disable(block));
        const plain = `node ${checker}\n[ $? -ne 0 ] && fail=1\n`;
        const without = source.replace(block, '');
        assert.ok(without.includes(plain));
        return without.replace(plain, disable(block, plain));
      },
    }))
  ),
  ...['check-grant-before-rls', 'check-migration-rls'].flatMap((name) =>
    ['if-false', 'heredoc-noop'].map((mode) => ({
      label: `execution validation: ${name} ${mode}`,
      target: 'checker-removal-gate-harness.mjs',
      testName: `wiring mutation is killed and restored: ${name}: ${mode} removal proof`,
      mutate: (source) =>
        source.replace(
          'for (const { result, trace, proofExit } of runs) {',
          'for (const { result, trace, proofExit } of []) {'
        ),
    }))
  ),
];

for (const mutation of wiringMutations) {
  test(`wiring mutation is killed and restored: ${mutation.label}`, (t) => {
    const root = mkdtempSync(join(tmpdir(), 'brightpath-removal-wiring-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const scripts = join(root, 'scripts');
    mkdirSync(scripts);
    symlinkSync(resolve('node_modules'), join(root, 'node_modules'));
    const dependencies = new Set([
      ...gateInvocations(gateText).invocations.map((item) => item.script),
      'scripts/revert-proof-fixture.mjs',
      'scripts/checker-removal-gate-harness.mjs',
      'scripts/shrink-only-ratchet.mjs',
      'scripts/generate-operation-catalogue.mjs',
      'scripts/check-release-catalogue.mjs',
      'scripts/scan-edge-unchecked-writes.test.mjs',
      'scripts/edge-control-plane-rows.test.mjs',
    ]);
    for (const path of dependencies) {
      if (path !== `scripts/${mutation.target}`) {
        mkdirSync(dirname(join(root, path)), { recursive: true });
        symlinkSync(resolve(path), join(root, path));
      }
    }
    copyFileSync(new URL(import.meta.url), join(scripts, 'checker-removal-wiring.test.mjs'));
    if (mutation.target !== 'ci-local-gates.sh') {
      writeFileSync(join(scripts, 'ci-local-gates.sh'), gateText);
    }
    const target = join(scripts, mutation.target);
    const original = readFileSync(`scripts/${mutation.target}`, 'utf8');
    const mutated = mutation.mutate(original);
    assert.notEqual(mutated, original, 'mutation must change the actual source');
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const run = (phase, source, status) => {
      writeFileSync(target, source);
      const pattern = `^${mutation.testName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`;
      const result = spawnSync(
        process.execPath,
        [
          '--test',
          '--test-reporter=tap',
          '--test-concurrency=1',
          '--test-name-pattern',
          pattern,
          'scripts/checker-removal-wiring.test.mjs',
        ],
        { cwd: root, env, encoding: 'utf8', timeout: 60_000, maxBuffer: 2 * 1024 * 1024 }
      );
      t.diagnostic(`wiring ${mutation.label} phase=${phase} exit=${result.status}`);
      assert.ifError(result.error);
      assert.equal(result.signal, null);
      assert.equal(result.status, status, result.stdout + result.stderr);
      for (const counter of [
        'tests 1',
        `pass ${1 - status}`,
        `fail ${status}`,
        'cancelled 0',
        'skipped 0',
        'todo 0',
      ]) {
        assert.match(result.stdout, new RegExp(`^# ${counter}$`, 'm'));
      }
      if (status === 1) {
        assert.match(result.stdout, /code: 'ERR_ASSERTION'/);
        if (mutation.executionFailure) {
          assert.match(
            result.stdout,
            /removal proof must (make the gate section fail|execute exactly once before its checker)/,
            'disabled, reordered or duplicate proofs must fail execution validation, not just text checks'
          );
        }
      }
    };
    run('original', original, 0);
    try {
      run('guard-removed', mutated, 1);
    } finally {
      run('restored', original, 0);
    }
    assert.equal(readFileSync(`scripts/${mutation.target}`, 'utf8'), original);
  });
}

for (const [label, source] of [
  ['an empty proof file', ''],
  [
    'a named test without any enforcement removal',
    "import test from 'node:test'; test('proof', () => {});",
  ],
]) {
  test(`selftest adapter rejects ${label}`, (t) => {
    const root = mkdtempSync(join(tmpdir(), 'brightpath-removal-adapter-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const fixture = join(root, 'proof.test.mjs');
    writeFileSync(fixture, source);
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const result = spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        "import { runGuardRemovalSelftest } from './scripts/revert-proof-fixture.mjs'; process.exitCode = runGuardRemovalSelftest(new URL(process.argv[1]), 'proof');",
        pathToFileURL(fixture).href,
      ],
      { env, encoding: 'utf8', timeout: 60_000 }
    );
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, 1, 'selftest must fail closed without a real removal proof');
    assert.match(result.stderr, /FAIL: enforcement-removal selftest/);
  });
}

test('an argparse --selftest option makes a Python checker a selftest host; a bare mention does not', () => {
  const argparseHost = 'parser = argparse.ArgumentParser()\nparser.add_argument("--selftest", action="store_true")\n';
  const mentionOnly = '# run other checkers with --selftest\nparser = argparse.ArgumentParser()\n';
  assert.equal(looksLikeSelftestHost(argparseHost), true);
  assert.equal(looksLikeSelftestHost(mentionOnly), false);
  assert.equal(supports('scripts/masterpiece/blueprint_reconciliation.py'), true);
});

test('loop.py --self-test is a hyphenated mutation proof that runs before loop.py status', () => {
  assert.equal(supports('scripts/masterpiece/loop.py'), true);
  const loop = gateInvocations(gateText).invocations.filter((item) => item.script === 'scripts/masterpiece/loop.py');
  assert.deepEqual(
    loop.map((item) => item.args.trim()),
    ['--self-test', 'status >/dev/null'],
    'the self-test must be the first loop.py invocation in the battery',
  );
  assert.deepEqual(
    analyze(gateText, supports).findings.filter((item) => item.script === 'scripts/masterpiece/loop.py'),
    [],
  );
});

test('the listed proof suites prove themselves only as listed, bare and with their evidence', () => {
  const provesItself = (script) => isProofSuite(script, readFileSync(script, 'utf8'));
  for (const suite of PROOF_SUITES) {
    assert.equal(provesItself(suite.script), true, `${suite.script} lost its evidence`);
    assert.ok(suite.reason.length > 20, `${suite.script} needs a stated reason`);
  }
  assert.deepEqual(staleProofSuites(gateText), []);
  const unproven = unprovenInvocations(gateText, supports, provesItself).map((item) => item.script);
  for (const suite of PROOF_SUITES) assert.equal(unproven.includes(suite.script), false);
  // An unlisted test file, or a listed one run with arguments, stays unproven.
  const probe = 'hr; echo "[30] Probe."\npython3 scripts/test-security-workflow-guards.py\n' +
    `python3 ${PROOF_SUITES[0].script} --extra\n`;
  const plainSupports = () => false;
  assert.equal(unprovenInvocations(probe, plainSupports, provesItself).length, 2);
});
