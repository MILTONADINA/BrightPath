import { ForbiddenException } from '@nestjs/common';
import { GradesCrudService } from './grades-crud.service';

// BP-GRADE-PUBLISH-001 / BP-GRADE-APPROVE-001 (feature-01 US-01.8, US-01.9,
// SC-005): the person who entered an unverified grade cannot publish it. Their
// own entry is not a review. A different authorized staff member may publish.
describe('GradesCrudService publish separation of duties (US-01.8, US-01.9)', () => {
  const unverified = {
    id: 'g1',
    tenant_id: 't1',
    deleted_at: null,
    verified_at: null,
    verified_by: null,
    entered_by: 'teacher1',
    assessment_id: 'a1',
  };

  function setup(grade: object | null, bulkRows: object[] = []) {
    const prisma = {
      grades: {
        findFirst: jest.fn().mockResolvedValue(grade),
        findMany: jest.fn().mockResolvedValue(bulkRows),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      // The publish path refuses an unverified grade whose assessment has not
      // passed review (BP-GRADE-PUBLISH-001); the assessment here is verified.
      assessments: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'a1', status: 'verified' }]),
      },
    };
    const audit = { log: jest.fn() };
    const service = new GradesCrudService(
      prisma as never,
      audit as never,
      {} as never,
      {} as never,
    );
    return { service, prisma, audit };
  }

  it('refuses publish by the preparer of an unverified grade (403, no write, no audit)', async () => {
    const { service, prisma, audit } = setup(unverified);

    await expect(
      service.publish('g1', 't1', 'teacher1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.grades.updateMany).not.toHaveBeenCalled();
    expect(audit.log).not.toHaveBeenCalled();
  });

  it('publishes an unverified grade for a different user and keeps the preparer out of the CAS', async () => {
    const { service, prisma } = setup(unverified);

    await service.publish('g1', 't1', 'principal1');

    const call = prisma.grades.updateMany.mock.calls[0][0];
    expect(call.where).toMatchObject({
      id: 'g1',
      tenant_id: 't1',
      verified_at: null,
      entered_by: { not: 'principal1' },
    });
    expect(call.data.verified_by).toBe('principal1');
  });

  it('does not refuse a re-publish of an already-verified grade by its preparer (idempotent, CAS still preparer-filtered)', async () => {
    const verified = {
      ...unverified,
      verified_at: new Date(),
      verified_by: 'x',
    };
    const { service, prisma } = setup(verified);

    await expect(
      service.publish('g1', 't1', 'teacher1'),
    ).resolves.toBeDefined();
    const call = prisma.grades.updateMany.mock.calls[0][0];
    expect(call.where).toMatchObject({ entered_by: { not: 'teacher1' } });
  });

  it('refuses a bulk publish when any unverified grade in the batch was entered by the actor', async () => {
    const { service, prisma, audit } = setup(null, [
      { id: 'g1', entered_by: 'teacher1' },
    ]);

    await expect(
      service.publishBulk(['g1', 'g2'], 't1', 'teacher1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.grades.updateMany).not.toHaveBeenCalled();
    expect(audit.log).not.toHaveBeenCalled();
  });

  it('bulk publish by another user writes one CAS that excludes the actor as preparer', async () => {
    const { service, prisma } = setup(null, []);

    await service.publishBulk(['g1', 'g2'], 't1', 'principal1');

    const call = prisma.grades.updateMany.mock.calls[0][0];
    expect(call.where).toMatchObject({
      id: { in: ['g1', 'g2'] },
      tenant_id: 't1',
      verified_at: null,
      entered_by: { not: 'principal1' },
    });
  });
});
