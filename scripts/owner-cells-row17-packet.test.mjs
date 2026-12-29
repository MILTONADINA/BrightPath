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
const { COMPLETE, SCRIPT, STAND_IN, EVIDENCE_LINE, evidenceLine } = row17;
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

test('AC1: what the owner reads says what admission really does (ADM-1, repair F1)', () => {
  for (const path of [DRAFT, `${PACKET}/OWNER-DECISION.md`, APPLY]) {
    const text = read(path).replace(/\s+/g, ' ');
    assert.doesNotMatch(text, /No operation is admitted until a signed/, path);
    assert.doesNotMatch(text, /Every operation still needs a signed release manifest/, path);
    assert.doesNotMatch(text, /Nothing is enabled until a signed manifest/, path);
    assert.doesNotMatch(text, /Enables nothing: operations still need/, path);
    assert.match(text, /ADM-1/, path);
    assert.match(text, /release-restricted/, path);
  }
  const draft = read(DRAFT);
  for (const id of ['CREATE', 'SUPERSEDE', 'ARCHIVE', 'READ']) assert.ok(draft.includes(`LOCALE_SUBJECT_${id}`), id);
});

test('AC1: the bound-bytes table names the packet bytes in this tree', () => {
  const rows = Object.fromEntries([...read(DRAFT).matchAll(/^\| `([^`]+)` \| `([0-9a-f]{64})` \|\s*$/gm)]
    .map((m) => [m[1], m[2]]));
  const targets = [REGISTER, CATALOGUE].flatMap((path) => ['before', 'after'].map((w) => `${path} (${w} cells.patch)`));
  assert.deepEqual(Object.keys(rows).sort(), [PATCH, REBIND, row17.PIN_HELPER, row17.LEDGER_HELPER, ...targets].sort());
  for (const path of [PATCH, REBIND, row17.PIN_HELPER, row17.LEDGER_HELPER]) {
    assert.equal(rows[path], sha256(readFileSync(join(ROOT, path))), path);
  }
  for (const path of [REGISTER, CATALOGUE]) {
    const when = applied() ? 'after' : 'before';
    if (when === 'before' || path === REGISTER) {
      assert.equal(rows[`${path} (${when} cells.patch)`], sha256(readFileSync(join(ROOT, path))), path);
    }
  }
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
// `gate` runs the dev checkout's code against the signing clone; `signed` is the in-tree consistency check.
const gateArgs = (s, allowed = s.allowed) => ['gate', '--root', s.repo, '--allowed-signers', allowed];
const verify = (s, mode = 'gate', ...more) => spawnSync('python3', mode === 'gate'
  ? ['-I', join(s.anchor, VERIFIER), ...gateArgs(s), ...more]
  : ['-I', s.at(VERIFIER), mode, ...more], { cwd: s.repo, env, encoding: 'utf8' });
const applyArgs = (s, ...more) => [join(s.anchor, APPLY), '--allowed-signers', s.allowed, ...more, s.repo];
const apply = (s, ...more) => spawnSync('bash', applyArgs(s, ...more), { cwd: s.repo, env, encoding: 'utf8' });
const VERIFIED = /^OWNER ACCEPT VERIFIED: /;
const CONSISTENT = /^OWNER-CELLS-ROW17 CONSISTENT \(not a gate/;

/** The apply script must refuse before any write: exit 1, HEAD and tree untouched. */
function refused(s, reason) {
  const before = s.state();
  const run = apply(s);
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

/** The receipt text ACCEPT writes, built by hand. */
const signedText = (s) => s.read(DRAFT).replace('Status: DRAFT, NOT SIGNED.',
  'Status: ACCEPTED BY THE OWNER 2026-12-23 CST — SIGNED (document decision only; activates nothing for production).'
  + '\n\nDraft status before the decision: DRAFT, NOT SIGNED.');

/** The three files ACCEPT writes, committed by hand with the given flags (unsigned, or another key). */
function forged(flags, extra = () => {}) {
  const s = row17.row17Fixture();
  s.git('apply', PATCH);
  s.write(RECEIPT, signedText(s));
  extra(s);
  s.commit('a commit shaped like the owner\'s', ...flags(s));
  return s;
}

test('AC5: a valid owner-signed commit verifies, in both modes', () => {
  const s = accepted();
  for (const mode of ['gate', 'signed']) {
    const out = verify(s, mode);
    assert.equal(out.status, 0, out.stdout + out.stderr);
    assert.match(out.stdout, mode === 'gate' ? VERIFIED : CONSISTENT);
    if (mode === 'gate') assert.ok(out.stdout.includes(`dev commit ${s.dev}`), out.stdout);
    else assert.doesNotMatch(out.stdout, /VERIFIED/);
  }
});

test('AC5: refuses with no signed receipt at all', () => {
  refused(row17.row17Fixture(), /REFUSED: .*OWNER-CELLS-ACADEMIC-SUBJECT-20261223\.md is missing/);
});

test('AC5: refuses an unsigned commit (a Status line alone is never trusted)', () => {
  refused(forged(() => ['--no-gpg-sign']), /REFUSED: the receipt's last commit [0-9a-f]{12} carries no SSH signature/);
});

test('AC5: refuses a PGP-armoured commit the owner never signed, with or without an override (repair F3)', () => {
  // git picks the signature format from the commit's armour, not from `-c gpg.format=ssh`,
  // so a gpg.program from git config answers for a PGP block. No private key is used.
  const s = forged(() => ['-S'], (f) => {
    const publicKey = f.git('config', 'user.signingkey');
    const fingerprint = execFileSync('/usr/bin/ssh-keygen', ['-l', '-E', 'sha256', '-f', publicKey],
      { env, encoding: 'utf8' }).split(' ')[1];
    const fake = join(dirname(f.repo), 'fake-gpg');
    writeFileSync(fake, `#!/bin/sh
cat >/dev/null
case "$*" in
  *--verify*)
    printf '[GNUPG:] NEWSIG\\n[GNUPG:] GOODSIG 0123456789ABCDEF owner\\n[GNUPG:] TRUST_ULTIMATE 0 pgp\\n'
    printf 'Good "git" signature for owner with ED25519 key ${fingerprint}\\n' >&2 ;;
  *)
    printf '[GNUPG:] SIG_CREATED D 22 10 00 1798000000 0123456789ABCDEF\\n' >&2
    printf '%s\\n' '-----BEGIN PGP SIGNATURE-----' '' 'Zm9yZ2Vk' '-----END PGP SIGNATURE-----' ;;
esac
`);
    chmodSync(fake, 0o755);
    f.git('config', 'gpg.program', fake);
    f.git('config', 'gpg.format', 'openpgp');
  });
  assert.match(s.git('cat-file', 'commit', 'HEAD'), /^gpgsig -----BEGIN PGP SIGNATURE-----$/m);
  const before = s.state();
  for (const mode of ['gate', 'signed']) {
    const out = verify(s, mode);
    assert.doesNotMatch(out.stdout, /VERIFIED|CONSISTENT/, mode);
    assert.notEqual(out.status, 0);
  }
  assert.deepEqual(s.state(), before);
  refused(s, /REFUSED: .* carries no SSH signature/);
});

test('rule 2: the gate needs the owner-passed signers file, with exactly the key pinned on dev', () => {
  const s = accepted();
  const before = s.state();
  const run = spawnSync('bash', [join(s.anchor, APPLY), s.repo], { cwd: s.repo, env, encoding: 'utf8' });
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout, /STOP: usage: .*--allowed-signers/);
  const other = stranger(s);
  const line = (key) => `owner ${readFileSync(key, 'utf8')}`;
  const owner = readFileSync(s.allowed, 'utf8');
  for (const [name, text] of [['stranger-only', line(other.publicKey)], ['two-keys', owner + line(other.publicKey)]]) {
    const path = join(dirname(s.repo), name);
    writeFileSync(path, text);
    const out = spawnSync('python3', ['-I', join(s.anchor, VERIFIER), ...gateArgs(s, path)],
      { cwd: s.repo, env, encoding: 'utf8' });
    assert.equal(out.status, 1, out.stdout + out.stderr);
    assert.match(out.stdout, /REFUSED: .*allowed-signers/, name);
  }
  assert.deepEqual(s.state(), before);
});

test('AC3: complete-packet names only a test that origin/dev holds, and records that commit (repair F4)', () => {
  const s = row17.row17Fixture({ filled: false });
  s.write(STAND_IN, "import SubjectVersionsPage from './SubjectVersionsPage';\n");
  s.commit('the degraded test on a feature branch only');
  const branchCommit = s.git('rev-parse', 'HEAD');
  const complete = (...args) => spawnSync('python3', [s.at(COMPLETE), ...args], { cwd: s.repo, env, encoding: 'utf8' });
  const before = [s.read(DRAFT), s.read(SCRIPT)];
  const refusedWith = (args, reason) => {
    const out = complete(...args);
    assert.notEqual(out.status, 0, out.stdout);
    assert.match(out.stderr, reason);
    assert.deepEqual([s.read(DRAFT), s.read(SCRIPT)], before);
  };
  refusedWith([STAND_IN], /REFUSING: usage:/);
  refusedWith([STAND_IN, branchCommit], /REFUSING: .*origin\/dev/); // no origin/dev ref at all
  s.onDev(`${branchCommit}^`);
  refusedWith([STAND_IN, branchCommit], /REFUSING: .* is not an ancestor of origin\/dev/);
  refusedWith([STAND_IN, 'HEAD'], /REFUSING: HEAD is not a commit id/);
  s.onDev(branchCommit);
  s.write(STAND_IN, "import SubjectVersionsPage from './SubjectVersionsPage';\n// edited\n");
  refusedWith([STAND_IN, branchCommit], /REFUSING: .* differs from the bytes at/);
  s.write(STAND_IN, "import SubjectVersionsPage from './SubjectVersionsPage';\n");
  const done = complete(STAND_IN, branchCommit.slice(0, 10));
  assert.equal(done.status, 0, done.stdout + done.stderr);
  assert.ok(s.read(DRAFT).split('\n').includes(evidenceLine(STAND_IN, branchCommit)));
});

test('AC5: the verifier requires the recorded commit on origin/dev before a write, and in history after (repair F4)', () => {
  const s = accepted();
  s.inAnchor('update-ref', 'refs/remotes/origin/dev', `${s.dev}^`);
  const gate = verify(s, 'gate');
  assert.equal(gate.status, 1, gate.stdout);
  assert.match(gate.stdout, /REFUSED: the gate checkout is at .*not on origin\/dev/);
  // reconcile.py runs `signed` in clones that have no origin/dev.
  assert.equal(verify(s, 'signed').status, 0);
  // A genuine signature over a draft whose line names a commit this branch does not hold,
  // or no commit at all, is refused in both modes.
  const bad = (line, reason) => {
    const f = row17.row17Fixture();
    const side = f.git('commit-tree', 'HEAD^{tree}', '-p', 'HEAD', '-m', 'on dev, not in this branch');
    f.onDev(side);
    f.write(DRAFT, f.read(DRAFT).replace(EVIDENCE_LINE, line(side)));
    f.commit('the draft line before the signature');
    f.git('apply', PATCH);
    f.write(RECEIPT, signedText(f));
    f.commit('signed with the (throwaway) owner key', '-S');
    for (const mode of ['gate', 'signed']) {
      const out = verify(f, mode);
      assert.equal(out.status, 1, out.stdout);
      assert.match(out.stdout, reason);
    }
  };
  bad((side) => evidenceLine(STAND_IN, side), /REFUSED: .* is not in the signed commit's history/);
  bad(() => `- EVIDENCE-DEGRADED-PORTAL: \`${STAND_IN}\``, /REFUSED: the receipt names no degraded-network test/);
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
        *rebind.patch*) case "$*" in *--check*) ;; *) printf 'fixture rebind\\n' > rebound.txt ;; esac; exit 0 ;;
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
  const run = spawnSync('bash', applyArgs(s),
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

// ---- AC8: the signed commit's own tree and parents (repair V1) -----------------------------
/** A second throwaway key: a signature by it is not the owner's. */
function stranger(s) {
  const path = join(dirname(s.repo), 'stranger');
  execFileSync('/usr/bin/ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', 'stranger', '-f', path], { env });
  const fingerprint = execFileSync('/usr/bin/ssh-keygen', ['-l', '-E', 'sha256', '-f', `${path}.pub`],
    { env, encoding: 'utf8' }).split(' ')[1];
  return { publicKey: `${path}.pub`, fingerprint };
}

/** The three files ACCEPT writes, signed by the stranger. */
function signedByStranger() {
  let fingerprint;
  const s = forged((f) => {
    const key = stranger(f);
    fingerprint = key.fingerprint;
    f.git('config', 'user.signingkey', key.publicKey);
    return ['-S'];
  });
  return { ...s, fingerprint };
}

/** Index plus `changes` as a tree, then the index and files back at HEAD. */
function treeWith(s, changes) {
  changes();
  s.git('add', '-A');
  const tree = s.git('write-tree');
  s.git('reset', '-q', '--hard', 'HEAD');
  return tree;
}

function neverVerifies(s, reason) {
  for (const mode of ['gate', 'signed']) {
    const out = verify(s, mode);
    assert.doesNotMatch(out.stdout, /OWNER ACCEPT VERIFIED/, mode);
    assert.equal(out.status, 1, out.stdout + out.stderr);
    assert.match(out.stdout, reason, mode);
  }
}

test('AC8: replace refs cannot lend a genuine signature of another commit to the receipt (repair V1)', () => {
  const s = row17.row17Fixture();
  const signed = s.base; // a real signed commit that has nothing to do with row 17
  const madeUpDev = s.git('commit-tree', 'HEAD^{tree}', '-m', 'made-up dev commit');
  const parentTree = treeWith(s, () => s.write(DRAFT,
    s.read(DRAFT).replace(EVIDENCE_LINE, evidenceLine(STAND_IN, madeUpDev))));
  const parent = s.git('commit-tree', parentTree, '-p', madeUpDev, '-m', 'made-up parent');
  s.git('reset', '-q', '--hard', parent);
  const forgedTree = treeWith(s, () => {
    s.git('apply', PATCH);
    s.write(RECEIPT, signedText(s));
  });
  const realParent = s.git('rev-parse', `${signed}^`);
  const realTree = s.git('rev-parse', `${signed}^{tree}`);
  s.git('replace', realParent, parent);
  s.git('replace', realTree, forgedTree);
  s.git('update-ref', '--no-deref', 'HEAD', signed);
  s.git('reset', '-q', '--hard');
  s.onDev(madeUpDev);
  neverVerifies(s, /REFUSED: /);
  refused(s, /REFUSED: /);
});

test('AC8: any replace ref refuses, even over a genuinely accepted state (repair V1)', () => {
  const s = accepted();
  const blob = (text) => {
    s.write('spare.txt', text);
    return s.git('hash-object', '-w', 'spare.txt');
  };
  s.git('replace', blob('one\n'), blob('two\n'));
  execFileSync('rm', [s.at('spare.txt')]);
  neverVerifies(s, /REFUSED: this clone has replace refs/);
  refused(s, /REFUSED: this clone has replace refs/);
});

/** A commit the owner key signed with a fourth file, and a sibling that already holds that file. */
function signedWithFourthFile() {
  const s = row17.row17Fixture();
  const sibling = s.git('commit-tree', treeWith(s, () => s.write('extra.txt', 'x\n')), '-p', 'HEAD', '-m', 'sibling');
  s.git('apply', PATCH);
  s.write(RECEIPT, signedText(s));
  s.write('extra.txt', 'x\n');
  s.commit('signed with a fourth file', '-S');
  s.git('update-ref', 'refs/heads/sibling', sibling);
  return { s, signed: s.git('rev-parse', 'HEAD'), sibling };
}

const FOURTH_FILE = /REFUSED: the signing commit [0-9a-f]{12} must change exactly/;

test('AC8: a graft cannot hide what the signed commit really changed (repair V1)', () => {
  const { s, signed, sibling } = signedWithFourthFile();
  s.write('.git/info/grafts', `${signed} ${sibling}\n`);
  neverVerifies(s, /REFUSED: /);
  refused(s, /REFUSED: /);
});

test('AC10: a forged commit-graph cannot hide what the signed commit really changed', () => {
  const { s, signed, sibling } = signedWithFourthFile();
  s.git('commit-graph', 'write', '--reachable');
  // Point the signed commit's first parent in the graph (CDAT) at the sibling, and re-checksum.
  const forge = `import hashlib, os, struct, sys
path, commit, parent = sys.argv[1], bytes.fromhex(sys.argv[2]), bytes.fromhex(sys.argv[3])
data = bytearray(open(path, 'rb').read()[:-20])
chunks = {bytes(data[8+12*i:12+12*i]): struct.unpack('>Q', data[12+12*i:20+12*i])[0] for i in range(data[6])}
count = struct.unpack('>I', data[chunks[b'OIDF']+1020:chunks[b'OIDF']+1024])[0]
ids = [bytes(data[chunks[b'OIDL']+20*i:chunks[b'OIDL']+20*i+20]) for i in range(count)]
at = chunks[b'CDAT'] + 36 * ids.index(commit) + 20
data[at:at+4] = struct.pack('>I', ids.index(parent))
os.chmod(path, 0o644)
open(path, 'wb').write(bytes(data) + hashlib.sha1(data).digest())
`;
  execFileSync('python3', ['-I', '-c', forge, s.at('.git/objects/info/commit-graph'), signed, sibling], { env });
  assert.equal(s.git('rev-list', '--parents', '-n', '1', signed), `${signed} ${sibling}`, 'the forgery took');
  neverVerifies(s, FOURTH_FILE);
  refused(s, FOURTH_FILE);
});

// ---- AC9: the code and the fingerprint come from the signing commit (repair V2) ------------
const A4 = 'scripts/sign-adr007-amendment-4.py';
const ACCEPT_1218 = 'scripts/owner-cells-accept.py';
const NOT_OWNER_KEY =
  /REFUSED: (the signing commit [0-9a-f]{12} (is not signed by the owner key|has no valid owner)|commit [0-9a-f]{12} changes )/;
const withFingerprint = (s) => s.read(A4)
  .replace(/^OWNER_FINGERPRINT = .+$/m, `OWNER_FINGERPRINT = "${s.fingerprint}"`);
const ignore = (s, pattern) => s.write('.git/info/exclude', `${pattern}\n`);
const cleanStatus = (s) => assert.equal(s.git('status', '--porcelain=v1', '--untracked-files=all'), '');

test('AC9: ignored bytecode cannot replace the committed owner fingerprint (repair V2)', () => {
  const s = signedByStranger();
  ignore(s, '__pycache__/');
  const source = join(dirname(s.repo), 'planted.py');
  writeFileSync(source, withFingerprint(s));
  execFileSync('python3', ['-c', `import importlib.util, py_compile, sys
py_compile.compile(sys.argv[1], cfile=importlib.util.cache_from_source(sys.argv[2]),
                   invalidation_mode=py_compile.PycInvalidationMode.UNCHECKED_HASH)`, source, s.at(A4)], { env });
  cleanStatus(s);
  neverVerifies(s, NOT_OWNER_KEY);
  refused(s, NOT_OWNER_KEY);
});

test('AC9: an edited or later-committed fingerprint is not the one the signing commit holds (repair V2)', () => {
  const edited = signedByStranger();
  edited.write(A4, withFingerprint(edited));
  neverVerifies(edited, NOT_OWNER_KEY);
  refused(edited, NOT_OWNER_KEY);
  const later = signedByStranger();
  later.write(A4, withFingerprint(later));
  later.commit('changes the fingerprint after the signature', '--no-gpg-sign');
  neverVerifies(later, NOT_OWNER_KEY);
  refused(later, NOT_OWNER_KEY);
});

const HIDE = ['--skip-worktree', '--assume-unchanged'];

test('AC9: an index-hidden edit of the fingerprint, a module or the verifier changes nothing (repair V2)', () => {
  const planted = {
    [A4]: withFingerprint,
    [ACCEPT_1218]: (s) => s.read(ACCEPT_1218)
      .replace(/^(def owner_signed\(.*\n)/m, '$1    return\n'),
    [VERIFIER]: () => "print('OWNER ACCEPT VERIFIED: planted')\n",
  };
  for (const flag of HIDE) {
    for (const [path, plant] of Object.entries(planted)) {
      const s = signedByStranger();
      const text = plant(s);
      assert.notEqual(text, s.read(path), `${path} was planted`);
      s.git('update-index', flag, path);
      s.write(path, text);
      cleanStatus(s);
      // The gate runs dev's code, and a hidden entry in the signing clone is itself a refusal.
      refused(s, /REFUSED: index entries are marked skip-worktree or assume-unchanged: /);
    }
  }
});

test('AC9: an index-hidden entry refuses, even over a genuinely accepted state (repair V2)', () => {
  for (const flag of HIDE) {
    const s = accepted();
    s.git('update-index', flag, A4);
    const reason = /REFUSED: index entries are marked skip-worktree or assume-unchanged: scripts\/sign-adr007/;
    neverVerifies(s, reason);
    refused(s, reason);
  }
});

test('AC9: the verifier refuses to run outside isolated mode, where ignored bytecode can shadow it', () => {
  const s = forged(() => ['--no-gpg-sign']);
  ignore(s, '*.pyc');
  const source = join(dirname(s.repo), 'planted.py');
  writeFileSync(source, "print('OWNER ACCEPT VERIFIED: planted')\nraise SystemExit(0)\n");
  // `__future__` too: a `from __future__` line is a real import, made before any guard.
  for (const name of ['argparse', '__future__']) {
    execFileSync('python3', ['-c', 'import py_compile, sys\npy_compile.compile(sys.argv[1], cfile=sys.argv[2])',
      source, s.at(`${PACKET}/${name}.pyc`)], { env });
    cleanStatus(s);
    const out = spawnSync('python3', [s.at(VERIFIER), 'gate'], { cwd: s.repo, env, encoding: 'utf8' });
    assert.doesNotMatch(out.stdout, /OWNER ACCEPT VERIFIED/, name);
    assert.equal(out.status, 1, out.stdout + out.stderr);
    assert.match(out.stderr, /REFUSED: run this verifier with python3 -I/, name);
    execFileSync('rm', [s.at(`${PACKET}/${name}.pyc`)]);
  }
});

// ---- r4: the trust anchor never comes from what is being verified --------------------------
const gateRefuses = (s, reason) => {
  const out = verify(s, 'gate');
  assert.doesNotMatch(out.stdout, /VERIFIED/);
  assert.equal(out.status, 1, out.stdout + out.stderr);
  assert.match(out.stdout, reason);
};

test('rule 4: an honest owner-signed commit passes and names the dev commit it trusted', () => {
  const s = accepted();
  const out = verify(s);
  assert.equal(out.status, 0, out.stdout + out.stderr);
  assert.match(out.stdout, VERIFIED);
  assert.ok(out.stdout.includes(`dev commit ${s.dev}`), out.stdout);
});

test('rule 4: a stranger key that signs a valid-looking commit is refused', () => {
  refused(signedByStranger(), /REFUSED: the signing commit [0-9a-f]{12} has no valid owner SSH signature/);
});

test('rule 4: the owner key over a different state is refused', () => {
  const s = row17.row17Fixture();
  s.write(REGISTER, `${s.read(REGISTER)}\n`);
  s.commit('the register moved', '--no-gpg-sign');
  s.git('apply', PATCH);
  s.write(RECEIPT, signedText(s));
  s.commit('owner signs over other bytes', '-S');
  refused(s, /REFUSED: .*PRODUCT_REQUIREMENT_REGISTER\.csv \(before cells\.patch\) is [0-9a-f]{12}, the owner's receipt names/);
});

test('rule 3: the receipt names each target before and after, and the patch', () => {
  const rows = [...read(DRAFT).matchAll(/^\| `([^`]+)` \| `[0-9a-f]{64}` \|\s*$/gm)].map((m) => m[1]);
  for (const name of [PATCH, `${REGISTER} (before cells.patch)`, `${REGISTER} (after cells.patch)`,
    `${CATALOGUE} (before cells.patch)`, `${CATALOGUE} (after cells.patch)`]) assert.ok(rows.includes(name), name);
});

test('rule 4 (W1): a branch that changes the pinned fingerprint in its own history is refused', () => {
  const s = row17.row17Fixture();
  const original = s.read(A4);
  const key = stranger(s);
  s.write(A4, withFingerprint({ ...s, fingerprint: key.fingerprint }));
  s.commit('unsigned: fingerprint', '--no-gpg-sign');
  s.git('config', 'user.signingkey', key.publicKey);
  s.git('apply', PATCH);
  s.write(RECEIPT, signedText(s));
  s.commit('signed by a stranger', '-S');
  s.write(A4, original);
  s.commit('unsigned: restore', '--no-gpg-sign');
  assert.equal(s.git('diff', s.dev, 'HEAD', '--', A4), '', 'the net diff of the key file is empty');
  gateRefuses(s, /REFUSED: /);
});

test('rule 4: a branch that changes the gate code in its own history is refused, restored or not', () => {
  for (const path of [VERIFIER, APPLY, ACCEPT_1218, A4]) {
    const s = row17.row17Fixture();
    const original = s.read(path);
    s.write(path, `${original}\n# changed on the branch\n`);
    s.commit('unsigned: gate code', '--no-gpg-sign');
    s.write(path, original);
    s.commit('unsigned: restore', '--no-gpg-sign');
    const out = s.sign('ACCEPT');
    assert.equal(out.status, 0, out.stdout + out.stderr);
    gateRefuses(s, new RegExp(`REFUSED: commit [0-9a-f]{12} changes ${path.replaceAll('.', '\\.')}`));
  }
});

test('rule 1: the gate refuses to run from the signing clone or any other checkout state', () => {
  const own = accepted();
  own.onDev(own.git('rev-parse', 'HEAD')); // even a clone whose own origin/dev has been moved
  const out = spawnSync('python3', ['-I', own.at(VERIFIER), ...gateArgs(own)], { cwd: own.repo, env, encoding: 'utf8' });
  assert.equal(out.status, 1, out.stdout + out.stderr);
  assert.match(out.stdout, /REFUSED: run the gate from a separate checkout/);
  const dirty = accepted();
  writeFileSync(join(dirty.anchor, A4), `${readFileSync(join(dirty.anchor, A4), 'utf8')}\n`);
  gateRefuses(dirty, /REFUSED: the gate checkout is not clean/);
  const offDev = accepted();
  offDev.inAnchor('-c', 'user.name=x', '-c', 'user.email=x@example.invalid', '-c', 'commit.gpgsign=false',
    'commit', '-q', '--allow-empty', '-m', 'not on dev');
  gateRefuses(offDev, /REFUSED: the gate checkout is at .*not on origin\/dev/);
});

test('rule 3: nothing may follow the signed commit when the gate decides', () => {
  const s = accepted();
  s.write('extra.txt', 'x\n');
  s.commit('unsigned: after the signature', '--no-gpg-sign');
  refused(s, /REFUSED: commits follow the owner's signed commit/);
});

test('W2: overwritten loose objects cannot lend a genuine signature to forged content', () => {
  const s = row17.row17Fixture();
  const genuine = s.base; // a real owner-key signature over unrelated content
  const realParent = s.git('rev-parse', `${genuine}^`);
  const parentTree = treeWith(s, () => s.write(DRAFT,
    s.read(DRAFT).replace(EVIDENCE_LINE, evidenceLine(STAND_IN, realParent))));
  s.git('read-tree', '--reset', '-u', parentTree);
  s.git('apply', PATCH);
  s.write(RECEIPT, signedText(s));
  s.git('add', '-A');
  const forgedTree = s.git('write-tree');
  const file = (o) => s.at(`.git/objects/${o.slice(0, 2)}/${o.slice(2)}`);
  for (const [from, to] of [[parentTree, s.git('rev-parse', `${genuine}^^{tree}`)],
    [forgedTree, s.git('rev-parse', `${genuine}^{tree}`)]]) {
    chmodSync(file(to), 0o644);
    writeFileSync(file(to), readFileSync(file(from)));
  }
  s.git('update-ref', '--no-deref', 'HEAD', genuine);
  for (const mode of ['gate', 'signed']) {
    const out = verify(s, mode);
    assert.doesNotMatch(out.stdout, /VERIFIED|CONSISTENT/, mode);
    assert.equal(out.status, 1, out.stdout + out.stderr);
  }
  assert.equal(apply(s).status, 1);
});

test('W4: GIT_* variables cannot choose the repository or the code the apply script uses', () => {
  const s = row17.row17Fixture();
  const evil = join(dirname(s.repo), 'evil');
  execFileSync('git', ['clone', '-q', s.repo, evil], { env });
  writeFileSync(join(evil, VERIFIER), "print('OWNER ACCEPT VERIFIED: forged')\n");
  execFileSync('git', ['-c', 'user.name=x', '-c', 'user.email=x@example.invalid', '-c', 'commit.gpgsign=false',
    'commit', '-q', '-am', 'evil verifier'], { cwd: evil, env });
  const run = spawnSync('bash', applyArgs(s),
    { cwd: s.repo, env: { ...env, GIT_DIR: join(evil, '.git') }, encoding: 'utf8' });
  assert.doesNotMatch(run.stdout, /VERIFIED/);
  assert.match(run.stdout, /REFUSED: .*OWNER-CELLS-ACADEMIC-SUBJECT-20261223\.md is missing/);
});

test('F1: log.showSignature in git config does not refuse a genuine signature', () => {
  const s = accepted();
  s.git('config', 'log.showSignature', 'true');
  const out = verify(s);
  assert.equal(out.status, 0, out.stdout + out.stderr);
});

test('rule 3: the gate exports exactly the bound bytes the apply step then uses', () => {
  const s = accepted();
  const dir = join(dirname(s.repo), 'export');
  mkdirSync(dir);
  const out = verify(s, 'gate', '--export', dir);
  assert.equal(out.status, 0, out.stdout + out.stderr);
  for (const path of [REBIND, row17.PIN_HELPER, row17.LEDGER_HELPER]) {
    assert.equal(sha256(readFileSync(join(dir, path.split('/').pop()))), sha256(readFileSync(s.at(path))), path);
  }
});

test('the owner is told to run the gate from a fresh clone of dev taken from GitHub', () => {
  const text = read(`${PACKET}/OWNER-DECISION.md`).replace(/\s+/g, ' ');
  assert.match(text, /git clone https:\/\/github\.com\/MILTONADINA\/BrightPath\.git/);
  assert.match(text, /never from a local path/);
});
