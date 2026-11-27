import { NotFoundException } from '@nestjs/common';
import { HealthProfileService } from './health-profile.service';
import { UnconfiguredHealthClinicalRead } from './health-clinical-read.port';
import { ImmunizationsService } from '../immunizations/immunizations.service';

const TENANT = 'tenant-health';
const SCHOOL_A = 'school-a';
const A_SCOPE = { tenantWide: false, organizationIds: [SCHOOL_A] };
const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

describe('health target-student organization boundary', () => {
  let prisma: any;

  beforeEach(() => {
    prisma = {
      students: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      clinic_visits: { findMany: jest.fn().mockResolvedValue([]) },
      student_medical_records: { findFirst: jest.fn().mockResolvedValue(null) },
      immunization_records: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
      $executeRaw: jest.fn(),
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback(prisma),
      ),
    };
  });

  it('denies a school-B profile before clinic, immunization or decrypted medical reads', async () => {
    const service = new HealthProfileService(
      prisma,
      {
        decrypt: jest.fn(),
      } as any,
      new UnconfiguredHealthClinicalRead(),
    );
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(
      service.getProfile(TENANT, 'student-b', A_SCOPE),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'student-b',
        tenant_id: TENANT,
        deleted_at: null,
        organization_id: { in: [SCHOOL_A] },
      },
      select: { id: true, organization_id: true },
    });
    expect(prisma.clinic_visits.findMany).not.toHaveBeenCalled();
    expect(prisma.immunization_records.findMany).not.toHaveBeenCalled();
    expect(prisma.student_medical_records.findFirst).not.toHaveBeenCalled();
  });

  it('preserves a tenant-wide profile read while still proving a live in-tenant student', async () => {
    const service = new HealthProfileService(
      prisma,
      {
        decrypt: jest.fn(),
      } as any,
      { hasClinicalReadAuthority: jest.fn().mockResolvedValue(true) },
    );
    prisma.students.findFirst.mockResolvedValue({
      id: 'student-a',
      organization_id: SCHOOL_A,
    });
    await service.getProfile(TENANT, 'student-a', TENANT_WIDE, 'user-1');
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: { id: 'student-a', tenant_id: TENANT, deleted_at: null },
      select: { id: true, organization_id: true },
    });
    expect(prisma.student_medical_records.findFirst).toHaveBeenCalled();
  });

  it.each(['create', 'history'] as const)(
    'denies school-B immunization %s before any record write/read',
    async (operation) => {
      const service = new ImmunizationsService(prisma);
      prisma.students.findFirst.mockResolvedValue(null);
      const action =
        operation === 'create'
          ? service.create(
              TENANT,
              {
                student_id: 'student-b',
                vaccine_name: 'MMR',
                administration_date: '2026-08-25',
              },
              A_SCOPE,
            )
          : service.findByStudent(
              TENANT,
              'student-b',
              undefined,
              undefined,
              A_SCOPE,
            );
      await expect(action).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.immunization_records.findMany).not.toHaveBeenCalled();
    },
  );

  it('denies school-B verification after resolving only its tenant-scoped student id', async () => {
    const service = new ImmunizationsService(prisma);
    prisma.immunization_records.findFirst.mockResolvedValue({
      id: 'record-b',
      student_id: 'student-b',
    });
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(
      service.verify(TENANT, 'record-b', A_SCOPE),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.immunization_records.update).not.toHaveBeenCalled();
  });

  it('adds the school predicate to upcoming SQL', async () => {
    const service = new ImmunizationsService(prisma);
    await service.upcoming(TENANT, 30, 100, undefined, A_SCOPE);
    const query = prisma.$queryRaw.mock.calls[0][0];
    expect(query.strings.join('')).toContain('s.organization_id IN');
    expect(query.values).toContain(SCHOOL_A);
  });

  it('preserves tenant-wide upcoming access without an accidental deny clause', async () => {
    const service = new ImmunizationsService(prisma);
    await service.upcoming(TENANT, 30, 100, undefined, TENANT_WIDE);
    const sql = prisma.$queryRaw.mock.calls[0][0].strings.join('');
    expect(sql).not.toContain('s.organization_id IN');
    expect(sql).not.toContain('AND FALSE');
  });

  it('uses the same school-A live-student ids for coverage numerator and denominator', async () => {
    const service = new ImmunizationsService(prisma);
    prisma.students.findMany.mockResolvedValue([
      { id: 'student-a-1' },
      { id: 'student-a-2' },
    ]);
    prisma.immunization_records.findMany.mockResolvedValue([
      { vaccine_name: 'MMR', student_id: 'student-a-1' },
    ]);
    const result = await service.coverage(TENANT, ['MMR'], A_SCOPE);
    expect(prisma.students.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        deleted_at: null,
        organization_id: { in: [SCHOOL_A] },
      },
      select: { id: true },
    });
    expect(prisma.immunization_records.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        student_id: { in: ['student-a-1', 'student-a-2'] },
        vaccine_name: { in: ['MMR'] },
      },
      select: { vaccine_name: true, student_id: true },
    });
    expect(result.MMR).toEqual({ total: 2, vaccinated: 1, rate: 50 });
  });
});
