import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ConductProtectiveMeasureService } from './conduct-protective-measure.service';
import * as authority from './conduct-safety-authority.helper';
import * as scope from './conduct-case-scope.helper';
import * as review from './conduct-measure-review.helper';
import * as policy from './conduct-protective-measure.policy';
import * as intake from './conduct-intake.helper';

jest.mock('./conduct-safety-authority.helper', () => ({
  assertSafetyAuthority: jest.fn(),
}));
jest.mock('./conduct-case-scope.helper', () => ({
  assertConductCaseInActorSchool: jest.fn(),
}));
jest.mock('./conduct-measure-review.helper', () => ({
  listMeasureEscalations: jest.fn(),
  withReviewState: jest.fn(),
}));
jest.mock('./conduct-protective-measure.policy', () => ({
  ...jest.requireActual('./conduct-protective-measure.policy'),
  assertProtectiveMeasure: jest.fn(),
}));
jest.mock('./conduct-intake.helper', () => ({
  intakeRequestDigest: jest.fn(),
  runConductGate: jest.fn((fn: () => void) => fn()),
}));

const NOW = new Date('2026-05-01T08:00:00Z');
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });
const dto = {
  intent_id: 'intent-1',
  action: 'no_contact',
  reason_code: 'R1',
  review_by: '2026-05-02T08:00:00Z',
  expires_at: '2026-05-03T08:00:00Z',
} as never;
const row = {
  id: 'm1',
  intent_id: 'intent-1',
  request_digest: 'digest-1',
  action: 'no_contact',
  safety_authority_id: 'auth-1',
  created_at: NOW,
  review_by: new Date('2026-05-02T08:00:00Z'),
  expires_at: new Date('2026-05-03T08:00:00Z'),
};

describe('ConductProtectiveMeasureService', () => {
  const prisma = {
    behavior_incidents: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    conduct_protective_measures: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };
  const service = new ConductProtectiveMeasureService(prisma as never);

  beforeEach(() => {
    jest.resetAllMocks();
    (intake.runConductGate as jest.Mock).mockImplementation((fn: () => void) =>
      fn(),
    );
    (intake.intakeRequestDigest as jest.Mock).mockReturnValue('digest-1');
    (authority.assertSafetyAuthority as jest.Mock).mockResolvedValue('auth-1');
    prisma.behavior_incidents.findFirst.mockResolvedValue({ student_id: 's1' });
    prisma.students.findFirst.mockResolvedValue({
      id: 's1',
      organization_id: 'o1',
    });
    prisma.conduct_protective_measures.findFirst.mockResolvedValue(null);
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
      fn(prisma),
    );
    prisma.conduct_protective_measures.create.mockResolvedValue(row);
  });

  it('records a measure scoped to the tenant and the learner school and audits it', async () => {
    const out = await service.record('t1', 'a1', 'inc-1', dto, NOW);
    expect(out).toMatchObject({ id: 'm1', replayed: false });
    expect(authority.assertSafetyAuthority).toHaveBeenCalledWith(
      prisma,
      't1',
      'a1',
      'o1',
    );
    expect(
      prisma.conduct_protective_measures.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
      student_id: 's1',
      behavior_incident_id: 'inc-1',
      request_digest: 'digest-1',
      created_by: 'a1',
    });
    expect(prisma.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't1',
      school_id: 'o1',
      action: 'conduct.protective_measure.recorded',
    });
    expect(policy.assertProtectiveMeasure).toHaveBeenCalled();
  });

  it('US-60.1 behaviour: recording a measure writes only the measure and its audit, never the allegation, evidence or learner status', async () => {
    const touched = new Set<string>();
    const recorded = new Proxy(prisma, {
      get(target, key, receiver) {
        if (typeof key === 'string') touched.add(key);
        return Reflect.get(target, key, receiver);
      },
    });
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
      fn(recorded),
    );
    const recording = new ConductProtectiveMeasureService(recorded as never);
    await expect(
      recording.record('t1', 'a1', 'inc-1', dto, NOW),
    ).resolves.toMatchObject({ replayed: false });
    expect([...touched].sort()).toEqual(
      [
        '$executeRaw',
        '$transaction',
        'audit_facts',
        'audit_logs',
        'behavior_incidents',
        'conduct_protective_measures',
        'students',
      ].sort(),
    );
    for (const call of [
      ...prisma.conduct_protective_measures.create.mock.calls,
      ...prisma.audit_logs.create.mock.calls,
    ]) {
      expect(Object.keys(call[0].data)).not.toContain('learner_status');
    }
  });

  it('replays an identical earlier request without writing', async () => {
    prisma.conduct_protective_measures.findFirst.mockResolvedValue(row);
    await expect(
      service.record('t1', 'a1', 'inc-1', dto, NOW),
    ).resolves.toMatchObject({ replayed: true });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses the same intent bound to a different request', async () => {
    prisma.conduct_protective_measures.findFirst.mockResolvedValue({
      ...row,
      request_digest: 'other',
    });
    await expect(
      service.record('t1', 'a1', 'inc-1', dto, NOW),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('returns the concurrent winner after a unique violation', async () => {
    prisma.conduct_protective_measures.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row);
    prisma.$transaction.mockRejectedValue(unique());
    await expect(
      service.record('t1', 'a1', 'inc-1', dto, NOW),
    ).resolves.toMatchObject({ replayed: true });
  });

  it('conflicts when a unique violation has no readable winner, and rethrows other errors', async () => {
    prisma.$transaction.mockRejectedValue(unique());
    await expect(
      service.record('t1', 'a1', 'inc-1', dto, NOW),
    ).rejects.toBeInstanceOf(ConflictException);
    const boom = new Error('db');
    prisma.$transaction.mockRejectedValue(boom);
    await expect(service.record('t1', 'a1', 'inc-1', dto, NOW)).rejects.toBe(
      boom,
    );
  });

  it('answers 404 for an unknown incident or a student outside the tenant', async () => {
    prisma.behavior_incidents.findFirst.mockResolvedValue(null);
    await expect(
      service.record('t1', 'a1', 'inc-1', dto, NOW),
    ).rejects.toBeInstanceOf(NotFoundException);
    prisma.behavior_incidents.findFirst.mockResolvedValue({ student_id: 's1' });
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(
      service.record('t1', 'a1', 'inc-1', dto, NOW),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.behavior_incidents.findFirst.mock.calls[0][0].where).toEqual({
      id: 'inc-1',
      tenant_id: 't1',
      deleted_at: null,
    });
  });

  it('lists measures newest first within the actor school and clamps the page size', async () => {
    (scope.assertConductCaseInActorSchool as jest.Mock).mockResolvedValue('o1');
    prisma.conduct_protective_measures.findMany.mockResolvedValue([row]);
    (review.withReviewState as jest.Mock).mockResolvedValue(['view']);
    await expect(
      service.listForIncident('t1', 'a1', 'inc-1', 1000, NOW),
    ).resolves.toEqual(['view']);
    expect(prisma.conduct_protective_measures.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 't1',
        organization_id: 'o1',
        behavior_incident_id: 'inc-1',
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
    await service.listForIncident('t1', 'a1', 'inc-1', 0, NOW);
    expect(
      prisma.conduct_protective_measures.findMany.mock.calls[1][0].take,
    ).toBe(1);
    expect(review.withReviewState).toHaveBeenCalledWith(
      prisma,
      't1',
      'o1',
      [row],
      NOW,
    );
  });

  it('delegates escalations to the review helper', async () => {
    (review.listMeasureEscalations as jest.Mock).mockResolvedValue(['esc']);
    await expect(service.escalations('t1', 'a1', NOW)).resolves.toEqual([
      'esc',
    ]);
    expect(review.listMeasureEscalations).toHaveBeenCalledWith(
      prisma,
      't1',
      'a1',
      NOW,
    );
  });
});
