import { HttpException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  MemoryTable,
  asPrisma,
  governedMemory,
} from '../release-control/governed/testing/governed-memory.spec-helper';
import { GovernedRecords } from '../release-control/governed/governed-records.service';
import type { PlatformOperatorAuthority } from '../release-control/governed/governed.ports';
import { JobRetentionPurgeService } from './job-retention-purge.service';
import { JobRetentionPoliciesService } from './governed-job-retention.service';

const DRAFTER = randomUUID();
const APPROVER = randomUUID();
const named: PlatformOperatorAuthority = {
  isNamedOperator: async (person) => [DRAFTER, APPROVER].includes(person),
};

function setup(port: PlatformOperatorAuthority | undefined = named) {
  const db = Object.assign(
    governedMemory({
      job_retention_policies: new MemoryTable([['queue', 'version']]),
      job_queue: new MemoryTable(),
    }),
    { $queryRaw: jest.fn(), $executeRaw: jest.fn() },
  );
  db.job_queue.rows.push({ queue: 'report', status: 'completed' });
  const prisma = asPrisma(db);
  const service = new JobRetentionPoliciesService(
    new GovernedRecords(prisma),
    port,
  );
  return { db, prisma, service };
}

const body = (
  completedRetentionDays = 4,
  effectiveAt = '2020-01-01T00:00:00Z',
) => ({
  queue: 'report',
  completedRetentionDays,
  terminalRetentionDays: 8,
  effectiveAt,
  reason: 'synthetic test decision',
});

async function code(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    return ((error as HttpException).getResponse() as { code: string }).code;
  }
  return 'NO_REFUSAL';
}

/** The version the purge picks: it deletes one job under the advisory lock. */
async function purged(s: ReturnType<typeof setup>) {
  s.db.$queryRaw.mockResolvedValue([{ held: true }]);
  s.db.$executeRaw.mockResolvedValue(1);
  return new JobRetentionPurgeService(s.prisma).purge();
}

async function publish(
  s: ReturnType<typeof setup>,
  dto: ReturnType<typeof body>,
) {
  const d = await s.service.draft(DRAFTER, randomUUID(), dto);
  await s.service.publish(APPROVER, randomUUID(), d.id);
}

describe('J202 governed job retention', () => {
  it('GR-06 with no published policy the queue is refused and nothing deleted, as before', async () => {
    const s = setup();
    await s.service.draft(DRAFTER, randomUUID(), body());
    expect(await purged(s)).toEqual({
      purged: {},
      refused: ['report'],
      fenced: false,
    });
    expect(s.db.$executeRaw).not.toHaveBeenCalled();
  });

  it('GR-AC2/AC3 publishing writes the version the purge uses; drafts and future ones are not used', async () => {
    const s = setup();
    await publish(s, body(4));
    await publish(s, body(6));
    await publish(s, body(9, '2999-01-01T00:00:00Z'));
    await s.service.draft(DRAFTER, randomUUID(), body(11));
    const rows = s.db.job_retention_policies.rows;
    expect(rows.map((r) => [r.version, r.completed_retention_days])).toEqual([
      [1, 4],
      [2, 6],
      [3, 9],
    ]);
    expect(rows[0].created_by).toBe(DRAFTER);
    const log = jest.fn();
    const purge = new JobRetentionPurgeService(s.prisma);
    Object.assign(purge, { logger: { log, warn: jest.fn() } });
    s.db.$queryRaw.mockResolvedValue([{ held: true }]);
    s.db.$executeRaw.mockResolvedValue(1);
    await purge.purge();
    expect(log.mock.calls[0][0]).toContain('policy_version=2');
  });

  it('GR-AC2 refuses the drafter, an unnamed operator and the default port', async () => {
    const s = setup();
    const d = await s.service.draft(DRAFTER, randomUUID(), body());
    expect(await code(s.service.publish(DRAFTER, randomUUID(), d.id))).toBe(
      'GOVERNED_SELF_APPROVAL_REFUSED',
    );
    expect(
      await code(s.service.publish(randomUUID(), randomUUID(), d.id)),
    ).toBe('GOVERNED_OPERATOR_NOT_NAMED');
    const unbound = new JobRetentionPoliciesService(
      new GovernedRecords(s.prisma),
    );
    expect(await code(unbound.draft(DRAFTER, randomUUID(), body()))).toBe(
      'GOVERNED_OPERATOR_NOT_NAMED',
    );
    expect(s.db.job_retention_policies.rows).toEqual([]);
  });
});
