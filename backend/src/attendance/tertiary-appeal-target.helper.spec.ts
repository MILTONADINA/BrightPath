import { resolveAppealTarget } from './tertiary-appeal-target.helper';
import {
  actor,
  asPrisma,
  LEARNER,
  prismaMock,
  SCHOOL,
  TENANT,
} from './tertiary-attendance-fixture.spec-helper';

const ID = '88888888-8888-4888-8888-888888888888';
const scope = { tenant_id: TENANT, organization_id: SCHOOL };

describe('resolveAppealTarget', () => {
  it('resolves an eligibility decision inside the tenant and leaf', async () => {
    const prisma = prismaMock();
    prisma.attendance_eligibility_decisions.findFirst.mockResolvedValue({
      learner_id: LEARNER,
      decided_by: 'u1',
      version_no: 4,
    });
    await expect(
      resolveAppealTarget(
        asPrisma(prisma),
        actor(),
        'ELIGIBILITY_DECISION',
        ID,
      ),
    ).resolves.toEqual({
      learnerId: LEARNER,
      decidedBy: 'u1',
      version: 4,
    });
    expect(
      prisma.attendance_eligibility_decisions.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({ where: { ...scope, id: ID } }),
    );
  });

  it('resolves an excuse decision from its latest version', async () => {
    const prisma = prismaMock();
    prisma.attendance_excuses.findFirst.mockResolvedValue({
      learner_id: LEARNER,
    });
    prisma.attendance_excuse_decisions.findFirst.mockResolvedValue({
      decided_by: 'u2',
      version_no: 3,
    });
    await expect(
      resolveAppealTarget(asPrisma(prisma), actor(), 'EXCUSE_DECISION', ID),
    ).resolves.toEqual({
      learnerId: LEARNER,
      decidedBy: 'u2',
      version: 3,
    });
    expect(prisma.attendance_excuse_decisions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { ...scope, excuse_id: ID },
        orderBy: { version_no: 'desc' },
      }),
    );
  });

  it('is 404 for an excuse that is unknown or has no decision yet', async () => {
    const prisma = prismaMock();
    await expect(
      resolveAppealTarget(asPrisma(prisma), actor(), 'EXCUSE_DECISION', ID),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
    });
    expect(prisma.attendance_excuse_decisions.findFirst).not.toHaveBeenCalled();
    prisma.attendance_excuses.findFirst.mockResolvedValue({
      learner_id: LEARNER,
    });
    await expect(
      resolveAppealTarget(asPrisma(prisma), actor(), 'EXCUSE_DECISION', ID),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
    });
  });

  it('resolves only an approved exception, as version 1', async () => {
    const prisma = prismaMock();
    prisma.academic_exceptions.findFirst.mockResolvedValue({
      learner_id: LEARNER,
      approved_by: 'u3',
    });
    await expect(
      resolveAppealTarget(asPrisma(prisma), actor(), 'EXCEPTION_DECISION', ID),
    ).resolves.toEqual({
      learnerId: LEARNER,
      decidedBy: 'u3',
      version: 1,
    });
    expect(prisma.academic_exceptions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { ...scope, id: ID, approved_by: { not: null } },
      }),
    );
  });

  it('is 404 when the exception row carries no approver', async () => {
    const prisma = prismaMock();
    prisma.academic_exceptions.findFirst.mockResolvedValue({
      learner_id: LEARNER,
      approved_by: null,
    });
    await expect(
      resolveAppealTarget(asPrisma(prisma), actor(), 'EXCEPTION_DECISION', ID),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
    });
  });

  it('resolves a notice with its issuer as decider', async () => {
    const prisma = prismaMock();
    prisma.attendance_notices.findFirst.mockResolvedValue({
      learner_id: LEARNER,
      issued_by: 'u4',
    });
    await expect(
      resolveAppealTarget(asPrisma(prisma), actor(), 'NOTICE', ID),
    ).resolves.toEqual({
      learnerId: LEARNER,
      decidedBy: 'u4',
      version: 1,
    });
  });

  it('is 404 for an unknown notice or eligibility decision', async () => {
    const prisma = prismaMock();
    await expect(
      resolveAppealTarget(asPrisma(prisma), actor(), 'NOTICE', ID),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
    });
    await expect(
      resolveAppealTarget(
        asPrisma(prisma),
        actor(),
        'ELIGIBILITY_DECISION',
        ID,
      ),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
    });
  });
});
