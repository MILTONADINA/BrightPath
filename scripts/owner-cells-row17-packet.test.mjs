// Spec clause: INV-AUTHZ-323 (method; the clause names the 12-18 cells, and
// widening it to register row 17 is recorded in the packet's report.json).
// Spec: docs/evidence/owner-cells-packet-20261223/SPEC.md (AC1, AC2, AC5).
// The row 17 packet changes exactly two owner-only register cells and the code
// table that mirrors them, only through the owner's own signed commit, and its
// apply script changes nothing unless that commit verifies. Signatures use the
// 12-18 method: throwaway repositories and throwaway keys, never the owner's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import * as row17 from './owner-cells-row17-fixture.mjs';

const { ROOT, PACKET, DRAFT, PATCH, REBIND, REGISTER, CATALOGUE, RECEIPT, VERIFIER, APPLY, env, sha256 } = row17;
const read = (path) => readFileSync(join(ROOT, path), 'utf8');

function filesOf(patch) {
  return [...patch.matchAll(/^diff --git a\/(\S+) b\/(\S+)$/gm)].map((m) => {
    assert.equal(m[1], m[2], 'no rename or copy');
    return m[1];
  });
}

function changedLines(patch, file) {
  const start = patch.indexOf(`diff --git a/${file} b/${file}`);
  assert.notEqual(start, -1, `the patch changes ${file}`);
  const next = patch.indexOf('\ndiff --git ', start + 1);
  const body = patch.slice(start, next === -1 ? undefined : next).split('\n');
  return {
    removed: body.filter((l) => l.startsWith('-') && !l.startsWith('---')).map((l) => l.slice(1)),
    added: body.filter((l) => l.startsWith('+') && !l.startsWith('+++')).map((l) => l.slice(1)),
  };
}

const applied = () => spawnSync('git', ['apply', '--reverse', '--check', PATCH], { cwd: ROOT, env }).status === 0;

test('AC1: the draft is marked DRAFT, NOT SIGNED and states exactly what a signature attests', () => {
  const draft = read(DRAFT);
  assert.equal(draft.split('\n').filter((l) => l.startsWith('Status: ')).join(), 'Status: DRAFT, NOT SIGNED.');
  assert.match(draft, /ACCEPT attests `APPLIES` for exactly these two cells/);
  assert.match(draft, /It activates nothing for production\./);
  assert.match(draft, /It grants no authority to any person, role or school\./);
  const cells = [...draft.matchAll(/^\| 6 \| `([A-Z0-9-]+)` \(profile row 17\) \| `([A-Z0-9-]+)` \| PENDING \| APPLIES \|$/gm)];
  assert.deepEqual(cells.map((m) => [m[1], m[2]]),
    [['BP-ACADEMIC-SUBJECT-001', 'BP-GLOBAL-AC-005'], ['BP-ACADEMIC-SUBJECT-001', 'BP-GLOBAL-AC-006']]);
});

test('AC1: every listed evidence file exists, and there is one degraded-network placeholder line', () => {
  const draft = read(DRAFT);
  const section = draft.slice(draft.indexOf('\n## Evidence'), draft.indexOf('\n## Bound bytes'));
  const listed = [...section.matchAll(/^- `([^`]+)`$/gm)].map((m) => m[1]);
  for (const path of [
    'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json',
    'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json',
    'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json',
    'backend/src/locale-policy/locale-policy.AC-005.replay.spec.ts',
    'backend/src/locale-policy/locale-policy.AC-006.school-date.spec.ts',
    'apps/portal/src/pages/settings/locale-policy/BP-GLOBAL-AC-006.school-date.test.tsx',
  ]) assert.ok(listed.includes(path), path);
  for (const path of listed) assert.ok(existsSync(join(ROOT, path)), path);
  assert.equal(draft.split('\n').filter((l) => l.includes('EVIDENCE-DEGRADED-PORTAL')).length, 1);
});

test('AC1: the bound-bytes table names the packet bytes in this tree', () => {
  const rows = Object.fromEntries([...read(DRAFT).matchAll(/^\| `([^`]+)` \| `([0-9a-f]{64})` \|\s*$/gm)]
    .map((m) => [m[1], m[2]]));
  const register = `${REGISTER} (before cells.patch)`;
  assert.deepEqual(Object.keys(rows).sort(), [PATCH, REBIND, row17.PIN_HELPER, row17.LEDGER_HELPER, register].sort());
  for (const path of [PATCH, REBIND, row17.PIN_HELPER, row17.LEDGER_HELPER]) {
    assert.equal(rows[path], sha256(readFileSync(join(ROOT, path))), path);
  }
  if (!applied()) assert.equal(rows[register], sha256(readFileSync(join(ROOT, REGISTER))), register);
});

test('AC2: the signed patch changes exactly row 17 AC-005/006 and the subject row of the code table', () => {
  const patch = read(PATCH);
  assert.deepEqual(filesOf(patch).sort(), [CATALOGUE, REGISTER].sort());
  const header = read(REGISTER).split('\n')[0].split(',');
  const register = changedLines(patch, REGISTER);
  assert.equal(register.removed.length, 1);
  assert.equal(register.added.length, 1);
  const before = register.removed[0].split(',');
  const after = register.added[0].split(',');
  assert.equal(after.length, before.length);
  const offset = before.length - header.length;
  assert.deepEqual(before.flatMap((value, j) => (value === after[j] ? [] : [[before[3], header[j - offset], value, after[j]]])), [
    ['BP-ACADEMIC-SUBJECT-001', 'BP_GLOBAL_AC_005', 'PENDING', 'APPLIES'],
    ['BP-ACADEMIC-SUBJECT-001', 'BP_GLOBAL_AC_006', 'PENDING', 'APPLIES'],
  ]);
  const code = changedLines(patch, CATALOGUE);
  const real = (lines) => lines.filter((l) => !l.startsWith('//'));
  assert.deepEqual(real(code.removed), ["  'BP-ACADEMIC-SUBJECT-001': ATOMIC,"]);
  assert.deepEqual(real(code.added), ["  'BP-ACADEMIC-SUBJECT-001': OWNER_SETTLED_ALL_APPLIES,"]);
});

test('AC2: the live register and code table stay PENDING until a verified owner-signed commit', () => {
  if (applied()) {
    const out = spawnSync('python3', ['-I', join(ROOT, VERIFIER), 'signed'], { cwd: ROOT, env, encoding: 'utf8' });
    assert.equal(out.status, 0, out.stdout + out.stderr);
    return;
  }
  assert.equal(existsSync(join(ROOT, RECEIPT)), false);
  assert.ok(read(REGISTER).split('\n').includes(changedLines(read(PATCH), REGISTER).removed[0]));
  assert.ok(read(CATALOGUE).includes("  'BP-ACADEMIC-SUBJECT-001': ATOMIC,\n"));
});

test('AC2: the follow-up patch never touches the register or a receipt', () => {
  const files = filesOf(read(REBIND));
  assert.ok(files.length > 0);
  for (const file of files) {
    assert.ok(file !== REGISTER && !file.startsWith('docs/product/receipts/'), file);
    assert.ok(file !== CATALOGUE, file);
  }
});

// ---- AC5: the apply script and verifier, in throwaway repositories ------------------------
const verify = (s, mode = 'gate') => spawnSync('python3', ['-I', s.at(VERIFIER), mode, '--allowed-signers', s.allowed],
  { cwd: s.repo, env, encoding: 'utf8' });

/** The apply script must refuse before any write: exit 1, HEAD and tree untouched. */
function refused(s, reason) {
  const before = s.state();
  const run = spawnSync('bash', [s.at(APPLY), '--allowed-signers', s.allowed], { cwd: s.repo, env, encoding: 'utf8' });
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout, reason);
  assert.match(run.stdout, /STOP: .* has no verified owner-signed ACCEPT for these bytes; nothing applied/);
  assert.deepEqual(s.state(), before);
}

function accepted() {
  const s = row17.row17Fixture();
  const out = s.sign('ACCEPT');
  assert.equal(out.status, 0, out.stdout + out.stderr);
  return s;
}

/** The three files ACCEPT writes, committed by hand with the given flags (unsigned, or another key). */
function forged(flags, extra = () => {}) {
  const s = row17.row17Fixture();
  s.git('apply', PATCH);
  s.write(RECEIPT, s.read(DRAFT).replace('Status: DRAFT, NOT SIGNED.',
    'Status: ACCEPTED BY THE OWNER 2026-12-23 CST — SIGNED (document decision only; activates nothing).'
    + '\n\nDraft status before the decision: DRAFT, NOT SIGNED.'));
  extra(s);
  s.commit('a commit shaped like the owner\'s', ...flags(s));
  return s;
}

test('AC5: a valid owner-signed commit verifies, in both modes', () => {
  const s = accepted();
  for (const mode of ['gate', 'signed']) {
    const out = verify(s, mode);
    assert.equal(out.status, 0, out.stdout + out.stderr);
    assert.match(out.stdout, /^OWNER ACCEPT VERIFIED: /);
  }
});

test('AC5: refuses with no signed receipt at all', () => {
  refused(row17.row17Fixture(), /REFUSED: .*OWNER-CELLS-ACADEMIC-SUBJECT-20261223\.md is missing/);
});

test('AC5: refuses an unsigned commit (a Status line alone is never trusted)', () => {
  refused(forged(() => ['--no-gpg-sign']), /REFUSED: the signing commit [0-9a-f]{12} has no valid owner SSH signature/);
});

test('AC5: refuses a commit signed by a key that is not the owner key', () => {
  refused(forged((s) => {
    const path = join(dirname(s.repo), 'stranger');
    execFileSync('/usr/bin/ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', 'stranger', '-f', path], { env });
    s.git('config', 'user.signingkey', `${path}.pub`);
    return ['-S'];
  }), /REFUSED: the signing commit [0-9a-f]{12} (is not signed by the owner key|has no valid owner SSH signature)/);
});

test('AC5: refuses an owner-signed commit that carries a fourth file, or a different cell change', () => {
  refused(forged(() => ['-S'], (s) => s.write('extra.txt', 'x\n')), /REFUSED: the signing commit [0-9a-f]{12} must change exactly/);
  refused(forged(() => ['-S'], (s) => s.write(REGISTER, `${s.read(REGISTER)}\n`)),
    /REFUSED: docs\/product\/PRODUCT_REQUIREMENT_REGISTER\.csv in the signing commit is not the reviewed patch/);
});

test('AC5: refuses edited patch, follow-up patch or helper bytes after a valid signature', () => {
  for (const path of [REBIND, row17.PIN_HELPER, row17.LEDGER_HELPER]) {
    const s = accepted();
    s.write(path, `${s.read(path)}\n`);
    s.commit('edited after the owner signed');
    refused(s, /REFUSED: .* is [0-9a-f]{12}, the owner's receipt names [0-9a-f]{12}/);
  }
});

test('AC5: refuses a receipt edited after the signature, and a signed REJECT', () => {
  const s = accepted();
  s.write(RECEIPT, `${s.read(RECEIPT)}\n`);
  s.commit('unsigned edit after the owner signed', '--no-gpg-sign');
  refused(s, /REFUSED: the receipt was changed after the commit that added it/);
  const r = row17.row17Fixture();
  assert.equal(r.sign('REJECT').status, 0);
  refused(r, /REFUSED: .* is not accepted by the owner \(Status: REJECTED BY THE OWNER/);
});

test('AC5: a late failure restores HEAD, tracked bytes and untracked files', () => {
  const s = accepted();
  const head = s.git('rev-parse', 'HEAD');
  const tree = s.git('rev-parse', 'HEAD^{tree}');
  const bin = join(dirname(s.repo), 'bin');
  mkdirSync(bin);
  const executable = (name, body) => {
    writeFileSync(join(bin, name), `#!/bin/sh\n${body}\n`);
    chmodSync(join(bin, name), 0o755);
  };
  const real = (name) => execFileSync('which', [name], { encoding: 'utf8' }).trim();
  // Orchestration proof only, as in the 12-18 test: real signature gate, real
  // commit, reset and clean; the generators and checks are controlled doubles.
  // `git apply` of the follow-up patch is faked because the fixture does not
  // hold the files it changes.
  executable('git', `if [ "$1" = cat-file ] && [ "$3" = '1033ef052^{commit}' ]; then exit 0; fi
    if [ "$1" = apply ]; then
      case "$*" in
        *rebind.patch*) [ "$2" = --check ] || printf 'fixture rebind\\n' > rebound.txt; exit 0 ;;
      esac
    fi
    exec "${real('git')}" "$@"`);
  executable('python3', `case "$*" in
    *verify-owner-commit.py*) exec "${real('python3')}" "$@" ;;
    *) exit 0 ;;
  esac`);
  executable('node', `"${real('git')}" rev-parse HEAD > "${join(bin, 'late-head')}"
    case "$*" in
      *--test*) printf 'late untracked output\\n' > untracked.txt; echo 'INJECTED LATE FAILURE'; exit 23 ;;
      *) exit 0 ;;
    esac`);
  const run = spawnSync('bash', [s.at(APPLY), '--allowed-signers', s.allowed],
    { cwd: s.repo, env: { ...env, PATH: `${bin}:${env.PATH}` }, encoding: 'utf8' });
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout, /OWNER ACCEPT VERIFIED:/);
  assert.match(run.stdout, /INJECTED LATE FAILURE/);
  assert.match(run.stdout, /exited 23; the tree is restored/);
  assert.notEqual(readFileSync(join(bin, 'late-head'), 'utf8').trim(), head);
  assert.equal(s.git('rev-parse', 'HEAD'), head);
  assert.equal(s.git('rev-parse', 'HEAD^{tree}'), tree);
  assert.equal(s.git('status', '--porcelain=v1', '--untracked-files=all'), '');
});
