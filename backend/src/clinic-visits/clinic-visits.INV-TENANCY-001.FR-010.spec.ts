import { ForbiddenException } from '@nestjs/common';
import { ClinicVisitsService } from './clinic-visits.service';
import { recordObligationDispatch } from '../clinical-billing/clinical-billing-dispatch.helper';
import type { PrismaService } from '../prisma/prisma.service';

const TENANT = 'tenant-1';
const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';
const STUDENT_A = 'stu-a';
const STUDENT_B = 'stu-b';
const VISIT = '44444444-4444-4444-8444-444444444444';
const ACTOR = '5f0c2a10-0000-4000-8000-0000000000b1';
const INTENT = '5f0c2a10-0000-4000-8000-0000000000a9';
const SCOPE_A = { tenantWide: false, organizationIds: [SCHOOL_A] };

const visit = {
  id: VISIT,
  tenant_id: TENANT,
  organization_id: SCHOOL_A,
  student_id: STUDENT_A,
  deleted_at: null,
};

function makePrisma() {
  const prisma = {
    $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
    clinic_visits: {
      findFirst: jest.fn().mockResolvedValue(visit),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    clinic_visit_intents: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
    },
    students: {
      findFirst: jest.fn(async ({ where }: { where: { id: string } }) => {
        const school = { [STUDENT_A]: SCHOOL_A, [STUDENT_B]: SCHOOL_B }[
          where.id
        ];
        return school ? { id: where.id, organization_id: school } : null;
      }),
      findMany: jest.fn().mockResolvedValue([]),
    },
  };
  return prisma;
}

describe('INV-TENANCY-001 FR-010 clinical writes and reads carry tenant and school', () => {
  it('INV-TENANCY-001 FR-010: delete predicates tenant, leaf school and live row and records the school on its ledger row', async () => {
    const prisma = makePrisma();
    const service = new ClinicVisitsService(prisma as unknown as PrismaService);
    await service.remove(TENANT, VISIT, INTENT, SCOPE_A, ACTOR);
    expect(prisma.clinic_visits.updateMany).toHaveBeenCalledWith({
      where: {
        id: VISIT,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        deleted_at: null,
        restricted_at: null,
      },
      data: { deleted_at: expect.any(Date) },
    });
    expect(prisma.clinic_visit_intents.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
      }),
    );
  });

  it('INV-TENANCY-001 FR-010: a learner history for another school is refused before any visit query, and an in-school one predicates tenant, school and learner', async () => {
    const prisma = makePrisma();
    const service = new ClinicVisitsService(prisma as unknown as PrismaService);
    await expect(
      service.findByStudent(TENANT, STUDENT_B, {}, SCOPE_A),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.clinic_visits.findMany).not.toHaveBeenCalled();

    await service.findByStudent(TENANT, STUDENT_A, {}, SCOPE_A);
    expect(prisma.clinic_visits.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      student_id: STUDENT_A,
      organization_id: { in: [SCHOOL_A] },
      deleted_at: null,
    });
  });

  it('INV-TENANCY-001 FR-010: recording a dispatch outcome matches only the same tenant and school row, so a foreign row is never overwritten', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    const prisma = {
      clinical_service_obligations: { updateMany },
    } as unknown as PrismaService;
    await expect(
      recordObligationDispatch(prisma, TENANT, SCHOOL_A, 'obl-1', 'sent'),
    ).rejects.toThrow('changed concurrently');
    expect(updateMany.mock.calls[0][0].where).toEqual({
      id: 'obl-1',
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      dispatch_state: 'pending',
    });
  });
});
