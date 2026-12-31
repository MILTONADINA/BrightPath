import { Prisma } from '@prisma/client';
import { SecurityRoundObservationsService } from './security-round-observations.service';
import * as ops from './security-operations.helper';

const actor = { tenantId: 't1', schoolId: 'o1', userId: 'u1' } as never;
const dup = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });
const now = new Date('2026-11-18T10:00:00Z');
const dto = {
  id: 'obs1',
  checkpoint: ' Gate ',
  captured_at: '2026-11-18T09:59:00Z',
  location_present: true,
} as never;
const scope = { tenant_id: 't1', organization_id: 'o1' };

function digestFor() {
  return ops.securityIntentDigest('security_round_observation.record', actor, {
    roundId: 'r1',
    ...(dto as object),
  });
}
const stored = (over: object = {}) => ({
  id: 'obs1',
  round_id: 'r1',
  officer_id: 'u1',
  checkpoint: 'Gate',
  status: 'clear',
  captured_at: new Date('2026-11-18T09:59:00Z'),
  synced_at: now,
  location_present: true,
  late: false,
  request_digest: digestFor(),
  ...over,
});

function build(over: Record<string, unknown> = {}) {
  const prisma = {
    security_round_assignment_revocations: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    security_round_observations: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
    },
    security_round_assignments: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'asg1',
        window_end: new Date('2026-11-18T18:00:00Z'),
        round_id: 'r1',
        officer_id: 'u1',
      }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    $transaction: jest.fn(),
    ...over,
  };
  return {
    prisma,
    service: new SecurityRoundObservationsService(prisma as never),
  };
}

describe('SecurityRoundObservationsService', () => {
  it('record: a concurrent duplicate reconciles to the stored winner', async () => {
    const { prisma, service } = build();
    prisma.$transaction.mockRejectedValue(dup());
    prisma.security_round_observations.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(stored());
    const out = await service.record(actor, 'r1', dto, now);
    expect(out.outcome).toBe('duplicate_reconciled');
    expect(
      prisma.security_round_observations.findFirst.mock.calls[1][0].where,
    ).toEqual({ id: 'obs1', ...scope });
  });

  it('record: a race whose winner vanished is not found; other errors propagate', async () => {
    const { prisma, service } = build();
    prisma.$transaction.mockRejectedValue(dup());
    await expect(service.record(actor, 'r1', dto, now)).rejects.toBeDefined();
    const err = new Error('db');
    prisma.$transaction.mockRejectedValue(err);
    await expect(service.record(actor, 'r1', dto, now)).rejects.toBe(err);
  });

  it('record: a duplicate owned by another officer or round is refused, a changed body conflicts', async () => {
    const other = build();
    other.prisma.security_round_observations.findFirst.mockResolvedValue(
      stored({ officer_id: 'u2' }),
    );
    await expect(
      other.service.record(actor, 'r1', dto, now),
    ).rejects.toBeDefined();
    const round = build();
    round.prisma.security_round_observations.findFirst.mockResolvedValue(
      stored({ round_id: 'r2' }),
    );
    await expect(
      round.service.record(actor, 'r1', dto, now),
    ).rejects.toBeDefined();
    const changed = build();
    changed.prisma.security_round_observations.findFirst.mockResolvedValue(
      stored({ request_digest: 'different' }),
    );
    await expect(
      changed.service.record(actor, 'r1', dto, now),
    ).rejects.toBeDefined();
    expect(changed.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('get: needs the caller own assignment and reads only own observations', async () => {
    const none = build({
      security_round_assignments: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    });
    await expect(none.service.get(actor, 'r1')).rejects.toBeDefined();
    const { prisma, service } = build();
    await service.get(actor, 'r1').catch(() => undefined);
    expect(
      prisma.security_round_assignments.findFirst.mock.calls[0][0].where,
    ).toEqual({ ...scope, round_id: 'r1', officer_id: 'u1' });
    expect(
      prisma.security_round_observations.findMany.mock.calls[0][0].where,
    ).toEqual({ ...scope, round_id: 'r1', officer_id: 'u1' });
  });

  it('listOwnAssignments: scopes to the officer and pages with a cursor', async () => {
    const mk = (i: number) => ({
      id: `a${i}`,
      created_at: new Date(2026, 0, i + 1),
    });
    const { prisma, service } = build();
    prisma.security_round_assignments.findMany.mockResolvedValue([
      mk(3),
      mk(2),
      mk(1),
    ]);
    const page = await service.listOwnAssignments(actor, { limit: 2 } as never);
    expect(page.data).toHaveLength(2);
    expect(page.has_more).toBe(true);
    expect(page.next_cursor).not.toBeNull();
    const args = prisma.security_round_assignments.findMany.mock.calls[0][0];
    expect(args.where).toMatchObject({ ...scope, officer_id: 'u1' });
    expect(args.take).toBe(3);
  });
});
