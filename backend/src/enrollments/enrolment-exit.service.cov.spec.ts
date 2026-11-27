jest.mock('./enrolment-exit-scope.helper', () => ({
  discloseEnrolmentExit: jest.fn(),
  readEnrolmentExit: jest.fn(),
  resolveEnrolmentExitCtx: jest.fn(),
  toEnrolmentExitView: jest.fn(),
}));
jest.mock('./enrolment-exit-write.helper', () => ({
  assertMinimalWithdrawalInput: jest.fn(),
  writeEnrolmentExit: jest.fn(),
}));
jest.mock('../common/tenant-timezone.util', () => ({
  startOfTenantLocalDay: jest.fn().mockResolvedValue(new Date('2026-01-01')),
}));
jest.mock('../domain-persistence/domain-persistence-identity.helper', () => ({
  intentReused: jest.fn(() => new Error('INTENT_REUSED')),
  isUniqueViolation: jest.fn(),
  requestDigest: jest.fn(() => 'digest-1'),
}));

import { ErrorCode } from '../common/errors/error-codes';
import { isUniqueViolation } from '../domain-persistence/domain-persistence-identity.helper';
import { EnrolmentExitService } from './enrolment-exit.service';
import {
  discloseEnrolmentExit,
  readEnrolmentExit,
  resolveEnrolmentExitCtx,
  toEnrolmentExitView,
} from './enrolment-exit-scope.helper';
import { writeEnrolmentExit } from './enrolment-exit-write.helper';

const ACTOR = {
  tenantId: 'ten-1',
  actorId: 'u1',
  scope: { tenantWide: false, organizationIds: ['org-1'] },
};
jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual('../auth/role-grants/school-capability-grants.helper'),
  schoolCapabilityGrants: jest.fn(async () => [
    { organizationId: 'org-1', capability: 'BP-PROGRESSION-WITHDRAW-001' },
  ]),
}));
const CTX = {
  tenantId: 'ten-1',
  organizationId: 'org-1',
  enrolmentId: 'enr-1',
};
const DTO = {
  intent_id: 'i1',
  effective_at: '2026-01-01T00:00:00Z',
  reason_code: 'moved',
} as never;
const m = (f: unknown) => f as jest.Mock;

function build(prior: unknown = null) {
  const prisma = {
    enrolment_exits: { findFirst: jest.fn().mockResolvedValue(prior) },
    $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb({ tx: true })),
  };
  return {
    prisma,
    svc: new EnrolmentExitService(prisma as never, { audit: true } as never),
  };
}

describe('EnrolmentExitService.withdraw replay and race edges', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    m(resolveEnrolmentExitCtx).mockResolvedValue(CTX);
    m(discloseEnrolmentExit).mockImplementation((_a, _c, exit) => ({
      view: exit,
    }));
    m(toEnrolmentExitView).mockReturnValue({ view: 'new' });
    m(writeEnrolmentExit).mockResolvedValue({ exit: { id: 'x' }, events: [] });
  });

  it('refuses an effective time in the future before any write', async () => {
    const { prisma, svc } = build();
    const future = {
      ...(DTO as object),
      effective_at: new Date(Date.now() + 86_400_000).toISOString(),
    } as never;
    await expect(svc.withdraw(ACTOR, 'enr-1', future)).rejects.toMatchObject({
      code: ErrorCode.VALIDATION_FIELD_INVALID,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('replays a stored intent for the same enrolment and digest', async () => {
    const { prisma, svc } = build({
      organization_id: 'org-1',
      enrolment_id: 'enr-1',
      request_digest: 'digest-1',
    });
    m(readEnrolmentExit).mockResolvedValue({ id: 'stored' });
    const out = await svc.withdraw(ACTOR, 'enr-1', DTO);
    expect(out).toEqual({ view: { id: 'stored' } });
    expect(prisma.enrolment_exits.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 'ten-1', intent_id: 'i1' },
      select: {
        organization_id: true,
        enrolment_id: true,
        request_digest: true,
      },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a stored intent that belongs to another school, enrolment or request', async () => {
    for (const prior of [
      {
        organization_id: 'org-2',
        enrolment_id: 'enr-1',
        request_digest: 'digest-1',
      },
      {
        organization_id: 'org-1',
        enrolment_id: 'enr-9',
        request_digest: 'digest-1',
      },
      {
        organization_id: 'org-1',
        enrolment_id: 'enr-1',
        request_digest: 'other',
      },
    ]) {
      const { svc } = build(prior);
      await expect(svc.withdraw(ACTOR, 'enr-1', DTO)).rejects.toThrow(
        'INTENT_REUSED',
      );
    }
  });

  it('refuses a stored intent whose exit can no longer be read in scope', async () => {
    const { svc } = build({
      organization_id: 'org-1',
      enrolment_id: 'enr-1',
      request_digest: 'digest-1',
    });
    m(readEnrolmentExit).mockResolvedValue(null);
    await expect(svc.withdraw(ACTOR, 'enr-1', DTO)).rejects.toThrow(
      'INTENT_REUSED',
    );
  });

  it('writes the exit and returns the view when no prior intent exists', async () => {
    const { svc } = build();
    expect(await svc.withdraw(ACTOR, 'enr-1', DTO)).toEqual({ view: 'new' });
    expect(writeEnrolmentExit).toHaveBeenCalledWith(
      { tx: true },
      { audit: true },
      expect.objectContaining({ ctx: CTX, digest: 'digest-1' }),
    );
  });

  it('rethrows a non-unique write failure', async () => {
    const { svc } = build();
    const boom = new Error('db down');
    m(writeEnrolmentExit).mockRejectedValue(boom);
    m(isUniqueViolation).mockReturnValue(false);
    await expect(svc.withdraw(ACTOR, 'enr-1', DTO)).rejects.toBe(boom);
  });

  it('after losing a same-intent race, replays the winner; otherwise says the enrolment already has an exit', async () => {
    const { prisma, svc } = build();
    m(writeEnrolmentExit).mockRejectedValue(new Error('unique'));
    m(isUniqueViolation).mockReturnValue(true);
    prisma.enrolment_exits.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        organization_id: 'org-1',
        enrolment_id: 'enr-1',
        request_digest: 'digest-1',
      });
    m(readEnrolmentExit).mockResolvedValue({ id: 'winner' });
    expect(await svc.withdraw(ACTOR, 'enr-1', DTO)).toEqual({
      view: { id: 'winner' },
    });

    prisma.enrolment_exits.findFirst.mockResolvedValue(null);
    await expect(svc.withdraw(ACTOR, 'enr-1', DTO)).rejects.toMatchObject({
      code: ErrorCode.ENROLMENT_EXIT_NOT_ACTIVE,
    });
  });
});
