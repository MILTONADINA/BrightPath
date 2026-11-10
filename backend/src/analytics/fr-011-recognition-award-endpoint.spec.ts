import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { RecognitionController } from './recognition.controller';

/**
 * FR-011 (feature 63): POST /recognition/awards publishes only for a learner the
 * caller's school scope covers. The award school is the learner's school, read
 * tenant-scoped, and the service is then predicated on that same tenant and
 * school. A learner outside the tenant or the caller's schools is refused
 * before any award write.
 */
describe('FR-011 recognition award endpoint', () => {
  const STUDENT = '81000000-0000-4000-8000-000000000001';
  const DEFINITION = '82000000-0000-4000-8000-000000000001';
  const INTENT = '6f1c2a3e-9b7d-4c1e-8a55-0d2f7e9b1a10';
  const req = {
    user: { sub: 'awarder-1', tenant_id: 'tenant-1' },
    capabilityGrants: {
      'recognition.award.publish': {
        tenantWide: false,
        organizationIds: ['school-a'],
      },
    },
  } as never;
  const body = {
    intent_id: INTENT,
    definitionId: DEFINITION,
    studentRef: STUDENT,
  };

  function build(student: { organization_id: string } | null) {
    const awards = {
      publishAward: jest.fn().mockResolvedValue({ awardId: 'w1', version: 1 }),
    };
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue(student) },
    };
    const controller = new RecognitionController(
      awards as never,
      prisma as never,
    );
    return { controller, awards, prisma };
  }

  it('FR-011 refuses a learner outside the tenant with NotFound and never awards', async () => {
    const { controller, awards, prisma } = build(null);
    await expect(
      controller.publishAward(body as never, req),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.students.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 'tenant-1', id: STUDENT }),
      }),
    );
    expect(awards.publishAward).not.toHaveBeenCalled();
  });

  it('FR-011 refuses a learner in a school the caller does not cover and never awards', async () => {
    const { controller, awards } = build({ organization_id: 'school-b' });
    await expect(
      controller.publishAward(body as never, req),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(awards.publishAward).not.toHaveBeenCalled();
  });

  it('FR-011 awards inside the learner school, carrying intent, definition and learner only', async () => {
    const { controller, awards } = build({ organization_id: 'school-a' });
    const out = await controller.publishAward(body as never, req);
    expect(out).toEqual({ awardId: 'w1', version: 1 });
    expect(awards.publishAward).toHaveBeenCalledWith(
      { tenantId: 'tenant-1', organizationId: 'school-a' },
      'awarder-1',
      { intentId: INTENT, definitionId: DEFINITION, studentId: STUDENT },
      expect.any(Date),
    );
  });
});
