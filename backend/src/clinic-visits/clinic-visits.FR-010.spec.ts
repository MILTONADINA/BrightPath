import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ClinicVisitsService } from './clinic-visits.service';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-010 (INV-TENANCY-001, ADR-006): every clinical query and write carries the
 * caller's tenant_id and the learner's leaf organization_id, and the school is
 * server-derived from the learner, never from the request.
 */

const WRITE_ACTOR = '5f0c2a10-0000-4000-8000-0000000000b1';
const WRITE_INTENT = '5f0c2a10-0000-4000-8000-0000000000a1';

const TENANT = 'tenant-1';
const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';
const STUDENT_A = 'stu-a';
const STUDENT_B = 'stu-b';
const VISIT = '44444444-4444-4444-8444-444444444444';
const SCOPE_A = { tenantWide: false, organizationIds: [SCHOOL_A] };

const visitRow = (over: Record<string, unknown> = {}) => ({
  id: VISIT,
  tenant_id: TENANT,
  organization_id: SCHOOL_A,
  student_id: STUDENT_A,
  visit_date: new Date('2026-06-04T00:00:00.000Z'),
  visit_time: new Date('1970-01-01T14:30:00.000Z'),
  complaint: 'Headache',
  diagnosis: null,
  treatment: null,
  prescription: null,
  temperature: null,
  blood_pressure: null,
  weight: null,
  referred_to: null,
  return_to_class: true,
  attended_by: null,
  notes: null,
  status: 'observation',
  deleted_at: null,
  created_at: new Date('2026-06-04T10:00:00.000Z'),
  updated_at: new Date('2026-06-04T10:00:00.000Z'),
  ...over,
});

describe('FR-010 clinic visit organization scope', () => {
  let service: ClinicVisitsService;
  let prisma: {
    clinical_consent_policy_versions: { findFirst: jest.Mock };
    clinic_visit_intents: { findFirst: jest.Mock; create: jest.Mock };
    $transaction: jest.Mock;
    clinic_visits: Record<string, jest.Mock>;
    students: { findFirst: jest.Mock; findMany: jest.Mock };
    profiles: { findFirst: jest.Mock };
  };

  const learnerSchool: Record<string, string> = {
    [STUDENT_A]: SCHOOL_A,
    [STUDENT_B]: SCHOOL_B,
  };

  beforeEach(() => {
    prisma = {
      clinic_visit_intents: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      clinical_consent_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({
          id: '66666666-6666-4666-8666-666666666666',
          version_no: 1,
        }),
      },
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
      clinic_visits: {
        create: jest.fn(async ({ data }) => visitRow({ ...data })),
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        updateMany: jest.fn(),
        updateManyAndReturn: jest.fn(async () => [visitRow()]),
      },
      students: {
        findFirst: jest.fn(async ({ where }) => {
          const school = learnerSchool[where.id];
          return school ? { id: where.id, organization_id: school } : null;
        }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      profiles: { findFirst: jest.fn().mockResolvedValue({ id: 'user-1' }) },
    };
    service = new ClinicVisitsService(prisma as PrismaService);
  });

  it('FR-010 create stamps the learner school, not a client-supplied one', async () => {
    // A client-supplied school is not part of the DTO and is ignored.
    const spoofed = {
      intent_id: WRITE_INTENT,
      student_id: STUDENT_A,
      complaint: 'Headache',
      visit_date: '2026-06-04',
      organization_id: SCHOOL_B,
    };
    await service.create(TENANT, spoofed, 'user-1', SCOPE_A);
    const data = prisma.clinic_visits.create.mock.calls[0][0].data;
    expect(data.organization_id).toBe(SCHOOL_A);
    expect(data.tenant_id).toBe(TENANT);
  });

  it('FR-010 create for a learner outside the actor school writes nothing', async () => {
    await expect(
      service.create(
        TENANT,
        {
          intent_id: WRITE_INTENT,
          student_id: STUDENT_B,
          complaint: 'Headache',
          visit_date: '2026-06-04',
        },
        'user-1',
        SCOPE_A,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.clinic_visits.create).not.toHaveBeenCalled();
  });

  it('FR-010 update writes only where tenant, school, learner and live row all match', async () => {
    prisma.clinic_visits.findFirst.mockResolvedValue(
      visitRow({ diagnosis: null }),
    );
    await service.update(
      TENANT,
      VISIT,
      { intent_id: WRITE_INTENT, complaint: 'Fever' },
      SCOPE_A,
      WRITE_ACTOR,
    );
    const where =
      prisma.clinic_visits.updateManyAndReturn.mock.calls[0][0].where;
    expect(where).toEqual({
      id: VISIT,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      deleted_at: null,
      restricted_at: null,
      student_id: STUDENT_A,
    });
  });

  it('FR-010 moving a visit to another learner moves it to that learner school', async () => {
    prisma.clinic_visits.findFirst.mockResolvedValue(visitRow());
    prisma.clinic_visits.updateManyAndReturn.mockResolvedValue([
      visitRow({ student_id: STUDENT_B, organization_id: SCHOOL_B }),
    ]);
    await service.update(
      TENANT,
      VISIT,
      { intent_id: WRITE_INTENT, student_id: STUDENT_B },
      { tenantWide: true, organizationIds: [] },
      WRITE_ACTOR,
    );
    const data = prisma.clinic_visits.updateManyAndReturn.mock.calls[0][0].data;
    expect(data.organization_id).toBe(SCHOOL_B);
    // The write is still predicated on the school the row was read under.
    expect(
      prisma.clinic_visits.updateManyAndReturn.mock.calls[0][0].where,
    ).toMatchObject({ organization_id: SCHOOL_A });
  });

  it('FR-010 list predicates tenant and the actor school set on organization_id', async () => {
    await service.findAll(TENANT, {}, SCOPE_A);
    const where = prisma.clinic_visits.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: TENANT,
      deleted_at: null,
      organization_id: { in: [SCHOOL_A] },
    });
    expect(where).not.toHaveProperty('student_id');
    expect(prisma.students.findMany).not.toHaveBeenCalled();
  });

  it('FR-010 a replayed id owned by another school answers not-found and returns no row', async () => {
    prisma.clinic_visits.findFirst.mockResolvedValue(
      visitRow({ organization_id: SCHOOL_B, student_id: STUDENT_B }),
    );
    await expect(
      service.create(
        TENANT,
        {
          intent_id: WRITE_INTENT,
          id: VISIT,
          student_id: STUDENT_A,
          complaint: 'Headache',
          visit_date: '2026-06-04',
        },
        'user-1',
        SCOPE_A,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.clinic_visits.create).not.toHaveBeenCalled();
  });
});
