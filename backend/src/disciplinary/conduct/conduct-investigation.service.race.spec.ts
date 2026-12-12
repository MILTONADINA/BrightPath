import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ConductInvestigationService } from './conduct-investigation.service';
import * as scope from './conduct-case-scope.helper';
import * as conflict from './conduct-conflict-gate';
import * as gate from './conduct-investigation-gate';
import * as intake from './conduct-intake.helper';

jest.mock('./conduct-case-scope.helper', () => ({
  assertConductCaseInActorSchool: jest.fn(),
}));
jest.mock('./conduct-conflict-gate', () => ({
  assertConflictCleared: jest.fn(),
}));
jest.mock('./conduct-investigation-gate', () => ({
  assertInvestigationPreconditions: jest.fn(),
}));
jest.mock('./conduct-intake.helper', () => ({
  intakeRequestDigest: jest.fn(),
}));

const NOW = new Date('2026-05-01T08:00:00Z');
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });
const dto = { intent_id: 'intent-1', investigator_user_id: 'inv-1' } as never;

describe('ConductInvestigationService.assign', () => {
  const prisma = {
    behavior_incidents: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    profiles: { findFirst: jest.fn() },
    conduct_investigations: { findFirst: jest.fn(), create: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };
  const service = new ConductInvestigationService(prisma as never);

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.behavior_incidents.findFirst.mockResolvedValue({
      id: 'inc-1',
      student_id: 's1',
    });
    prisma.students.findFirst.mockResolvedValue({ organization_id: 'o1' });
    (scope.assertConductCaseInActorSchool as jest.Mock).mockResolvedValue('o1');
    prisma.profiles.findFirst.mockResolvedValue({ id: 'inv-1' });
    (intake.intakeRequestDigest as jest.Mock).mockReturnValue('digest-1');
    prisma.conduct_investigations.findFirst.mockResolvedValue(null);
    (gate.assertInvestigationPreconditions as jest.Mock).mockResolvedValue({
      policyVersionId: 'pv1',
    });
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
      fn(prisma),
    );
    prisma.conduct_investigations.create.mockResolvedValue({ id: 'invest-1' });
  });

  it('assigns after the conflict gate, binding tenant, school and policy version', async () => {
    await expect(
      service.assign('t1', 'a1', 'inc-1', dto, NOW),
    ).resolves.toEqual({ id: 'invest-1', replayed: false });
    expect(conflict.assertConflictCleared).toHaveBeenCalledWith(
      prisma,
      't1',
      'inc-1',
      'inv-1',
      'investigator',
    );
    expect(prisma.profiles.findFirst.mock.calls[0][0].where).toEqual({
      id: 'inv-1',
      tenant_id: 't1',
      organization_id: 'o1',
      status: 'active',
    });
    expect(
      prisma.conduct_investigations.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
      policy_version_id: 'pv1',
      assigned_by: 'a1',
      assigned_at: NOW,
    });
    expect(prisma.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'conduct.investigator.assigned',
    );
  });

  it('404s an unknown case and an investigator outside the school', async () => {
    prisma.behavior_incidents.findFirst.mockResolvedValue(null);
    await expect(
      service.assign('t1', 'a1', 'inc-1', dto, NOW),
    ).rejects.toBeInstanceOf(NotFoundException);
    prisma.behavior_incidents.findFirst.mockResolvedValue({
      id: 'inc-1',
      student_id: 's1',
    });
    prisma.profiles.findFirst.mockResolvedValue(null);
    await expect(
      service.assign('t1', 'a1', 'inc-1', dto, NOW),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('replays an identical assignment and refuses a changed one', async () => {
    prisma.conduct_investigations.findFirst.mockResolvedValue({
      id: 'old',
      request_digest: 'digest-1',
    });
    await expect(
      service.assign('t1', 'a1', 'inc-1', dto, NOW),
    ).resolves.toEqual({ id: 'old', replayed: true });
    prisma.conduct_investigations.findFirst.mockResolvedValue({
      id: 'old',
      request_digest: 'other',
    });
    await expect(
      service.assign('t1', 'a1', 'inc-1', dto, NOW),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(gate.assertInvestigationPreconditions).not.toHaveBeenCalled();
  });

  it('returns the concurrent winner after a unique violation', async () => {
    prisma.conduct_investigations.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'winner', request_digest: 'digest-1' });
    prisma.$transaction.mockRejectedValue(unique());
    await expect(
      service.assign('t1', 'a1', 'inc-1', dto, NOW),
    ).resolves.toEqual({ id: 'winner', replayed: true });
  });

  it('rethrows a unique violation without a winner and other errors unchanged', async () => {
    const dup = unique();
    prisma.$transaction.mockRejectedValue(dup);
    await expect(service.assign('t1', 'a1', 'inc-1', dto, NOW)).rejects.toBe(
      dup,
    );
    const boom = new Error('db');
    prisma.$transaction.mockRejectedValue(boom);
    await expect(service.assign('t1', 'a1', 'inc-1', dto, NOW)).rejects.toBe(
      boom,
    );
  });
});
