import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const payload = {
  actor: {
    tenantId: '11111111-1111-4111-8111-111111111111',
    schoolId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    userId: '10000000-0000-4000-8000-000000000001',
  },
  assignment: {
    id: '80000000-0000-4000-8000-000000000003',
    roundId: '80000000-0000-4000-8000-000000000009',
    officerId: '80000000-0000-4000-8000-000000000001',
    windowStart: '2026-12-22T08:00:00Z',
    windowEnd: '2026-12-22T10:00:00Z',
    requiredCheckpoints: ['Gate A'],
    completionRule: {
      requireLocationFix: true,
      requireCaptureInWindow: true,
      allowLate: false,
    },
    reasonReference: 'school-round-plan-1',
    evidenceReference: 'round-plan-evidence-1',
  },
};

describe('J130/J140 committed-chain persistence and process handoff', () => {
  it('runs real writers, revoked offline replay, retained failed results, corrections, audit rollback, history and RLS refusals', () => {
    const backend = resolve(__dirname, '../..');
    const output = execFileSync(
      process.execPath,
      [
        resolve(__dirname, 'security-audit-lifecycle.pglite-runner.cjs'),
        resolve(backend, '..'),
        JSON.stringify(payload),
      ],
      {
        cwd: backend,
        encoding: 'utf8',
        timeout: 180000,
        maxBuffer: 1024 * 1024,
        env: {
          PATH: process.env.PATH,
          NODE_PATH: process.env.NODE_PATH,
          TMPDIR: process.env.TMPDIR,
          TS_NODE_PROJECT: resolve(backend, 'tsconfig.json'),
        },
      },
    );
    const lines = output.trim().split('\n');
    expect(lines).toContain(`R2_HANDOFF=${JSON.stringify(payload)}`);
    expect(lines.at(-1)).toMatch(
      /^PGLITE_R2_PASS migrations=\d+ replay_failures=0 prisma_drift=0 round_assignments=2 revocations=1 offline_replay=refused evidence_versions=13 failed_invalid=retained corrections=append_only audit_rollback=atomic rls=denied$/,
    );
    console.log(output.trim());
  }, 190000);
});
