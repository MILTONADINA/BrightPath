// INV-VERIFY-222: every repository path CLAUDE.md and AGENTS.md cite is tracked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EXCEPTIONS, ROOT, check, citations } from './check-instruction-paths.mjs';

const TRACKED = ['docs/architecture/MASTERPIECE_WORKFLOW.md', 'docs/ops/BRANCHING_STRATEGY.md',
  'backend/src/common/testing/controller-route-scan.ts', 'scripts/ci-local-gates.sh', 'CLAUDE.md', 'AGENTS.md'];

function planted(t, claude, agents = '') {
  const root = mkdtempSync(join(tmpdir(), 'instruction-paths-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, 'CLAUDE.md'), claude);
  writeFileSync(join(root, 'AGENTS.md'), agents);
  return root;
}

test('the real CLAUDE.md and AGENTS.md cite only tracked paths, and every exception is still used', () => {
  const out = spawnSync(process.execPath, [join(ROOT, 'scripts/check-instruction-paths.mjs')], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(out.status, 0, out.stdout + out.stderr);
  const { missing, staleExceptions, checked } = check(ROOT);
  assert.deepEqual([...missing, ...staleExceptions], []);
  assert.ok(checked >= 60, `only ${checked} citations recognised; the extractor regressed`);
});

test('a planted missing path fails: the retired engineering-graph references (CLAUDE.md on main, 2026-12-17)', (t) => {
  const root = planted(t, [
    'Use `docs/architecture/ENGINEERING_GRAPH.md` for work selection.',
    'Run `scripts/masterpiece/engineering_graph.py next --evidence-dir <dir>` on resume.',
    'Normative under [docs/ops/BRANCHING_STRATEGY.md](docs/ops/BRANCHING_STRATEGY.md).',
  ].join('\n'), 'See [the workflow](docs/architecture/MASTERPIECE_WORKFLOW.md) and `MASTERPIECE_WORKFLOW.md`.');
  const { missing } = check(root, TRACKED, ['CLAUDE.md', 'AGENTS.md'], new Map());
  assert.deepEqual(missing, [
    'CLAUDE.md:1: docs/architecture/ENGINEERING_GRAPH.md (root) is not a tracked path',
    'CLAUDE.md:2: scripts/masterpiece/engineering_graph.py (root) is not a tracked path', // argument of a command span
  ]);
  const fixed = planted(t, 'Run `node scripts/ci-local-gates.sh --fast <dir>` and `docs/ops/BRANCHING_STRATEGY.md`.');
  assert.deepEqual(check(fixed, TRACKED, ['CLAUDE.md'], new Map()).missing, []);
});

test('each citation kind resolves only against tracked paths: link, root, suffix, bare name', (t) => {
  const root = planted(t, [
    '[gone](docs/ops/GONE.md) [ok](docs/ops/BRANCHING_STRATEGY.md#rules)',
    '`common/testing/controller-route-scan.ts` `common/testing/missing-scan.ts`',
    '`ci-local-gates.sh` `no-such-gate.sh`',
  ].join('\n'));
  assert.deepEqual(check(root, TRACKED, ['CLAUDE.md'], new Map()).missing, [
    'CLAUDE.md:1: docs/ops/GONE.md (link) is not a tracked path',
    'CLAUDE.md:2: common/testing/missing-scan.ts (suffix) is not a tracked path',
    'CLAUDE.md:3: no-such-gate.sh (name) is not a tracked path',
  ]);
});

test('prose that is not a repository path is not checked', () => {
  const top = new Set(['docs', 'scripts']);
  const text = '`feature/*` `@brightpath/shared/api` `/api` `-helper.ts` `https://x.y/z` `.insert()/.update()` `apps/*` `<dir>/x.md`';
  assert.deepEqual(citations(text, 'CLAUDE.md', top), []);
});

test('a reviewed exception that no longer matches any citation fails (the list cannot go stale)', (t) => {
  const root = planted(t, 'See `scripts/ci-local-gates.sh`.');
  const { staleExceptions } = check(root, TRACKED, ['CLAUDE.md'], new Map([['backend/.env', 'reason']]));
  assert.deepEqual(staleExceptions, ['exception backend/.env matches no citation; remove it']);
  for (const [path, reason] of EXCEPTIONS) assert.ok(reason.length > 20, `${path} has no reviewed reason`);
});
