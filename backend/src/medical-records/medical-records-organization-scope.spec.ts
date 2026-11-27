import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { MedicalRecordsEncryptionService } from './medical-records-encryption.service';
import { MedicalRecordsService } from './medical-records.service';

const TENANT_ID = '20000000-0000-4000-8000-000000000001';
const STUDENT_ID = '10000000-0000-4000-8000-000000000001';
const SCHOOL_A = { tenantWide: false, organizationIds: ['school-a'] };

function createSubject() {
  const prisma: any = {
    students: { findFirst: jest.fn() },
    student_medical_records: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn(),
      updateMany: jest.fn(),
      deleteMany: jest.fn(),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    $queryRaw: jest.fn().mockResolvedValue([{ id: STUDENT_ID }]),
  };
  prisma.$transaction = jest.fn((work) => work(prisma));

  const encryption = {} as never;
  const crypto = new MedicalRecordsEncryptionService(prisma, encryption);
  jest.spyOn(crypto, 'encryptRecord').mockImplementation((value) => value);
  jest.spyOn(crypto, 'decryptRecord').mockImplementation((value) => value);
  const service = new MedicalRecordsService(prisma, encryption, crypto);
  return { prisma, service };
}

describe('Medical-record organization authorization (INV-TENANCY-002)', () => {
  it('scopes directory rows and all safety aggregates through students.organization_id', async () => {
    const { prisma, service } = createSubject();

    await service.findAll(TENANT_ID, { search: 'Ada' }, SCHOOL_A);
    await service.getStatistics(TENANT_ID, SCHOOL_A);

    expect(prisma.student_medical_records.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT_ID,
          students: expect.objectContaining({
            organization_id: { in: ['school-a'] },
          }),
        }),
      }),
    );
    for (const [
      { where },
    ] of prisma.student_medical_records.count.mock.calls.slice(-3)) {
      expect(where).toEqual(
        expect.objectContaining({
          tenant_id: TENANT_ID,
          students: {
            tenant_id: TENANT_ID,
            organization_id: { in: ['school-a'] },
          },
        }),
      );
    }
  });

  it('makes cross-school full and emergency PHI look absent', async () => {
    const { prisma, service } = createSubject();
    const schoolBRecord = {
      student_id: STUDENT_ID,
      blood_group: null,
      students: { id: STUDENT_ID },
    };
    prisma.student_medical_records.findFirst.mockImplementation(({ where }) =>
      where.students?.organization_id?.in?.includes('school-a')
        ? Promise.resolve(null)
        : Promise.resolve(schoolBRecord),
    );

    await expect(
      service.findByStudent(STUDENT_ID, TENANT_ID, SCHOOL_A),
    ).rejects.toThrow(NotFoundException);
    await expect(
      service.getEmergencyInfo(STUDENT_ID, TENANT_ID, SCHOOL_A),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects cross-school creation before insert and carries scope into the row lock', async () => {
    const { prisma, service } = createSubject();
    prisma.students.findFirst.mockImplementation(({ where }) =>
      where.organization_id?.in?.includes('school-a')
        ? Promise.resolve(null)
        : Promise.resolve({ id: STUDENT_ID }),
    );

    await expect(
      service.create(
        { tenant_id: TENANT_ID, student_id: STUDENT_ID } as never,
        SCHOOL_A,
      ),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.student_medical_records.create).not.toHaveBeenCalled();

    prisma.students.findFirst.mockResolvedValue({ id: STUDENT_ID });
    prisma.student_medical_records.findFirst.mockResolvedValue(null);
    prisma.student_medical_records.create.mockResolvedValue({
      id: 'record-1',
      student_id: STUDENT_ID,
    });
    await service.create(
      { tenant_id: TENANT_ID, student_id: STUDENT_ID } as never,
      SCHOOL_A,
    );
    const lock = prisma.$queryRaw.mock.calls[0][0];
    expect(lock.strings.join('')).toContain('s.organization_id IN');
    expect(lock.values).toContain('school-a');
  });

  it('keeps organization scope in the final atomic update predicate', async () => {
    const { prisma, service } = createSubject();
    prisma.student_medical_records.updateMany.mockImplementation(({ where }) =>
      Promise.resolve({
        count: where.students?.organization_id?.in?.includes('school-a')
          ? 0
          : 1,
      }),
    );

    await expect(
      service.update(STUDENT_ID, TENANT_ID, { blood_group: 'A+' }, SCHOOL_A),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.student_medical_records.findFirst).not.toHaveBeenCalled();
  });

  it('keeps organization scope in both delete-transaction predicates', async () => {
    const { prisma, service } = createSubject();
    prisma.student_medical_records.findFirst.mockResolvedValue({
      id: 'record-1',
      student_id: STUDENT_ID,
    });
    prisma.student_medical_records.deleteMany.mockResolvedValue({ count: 1 });

    await service.remove(STUDENT_ID, TENANT_ID, 'actor-1', SCHOOL_A);

    const expectedWhere = {
      student_id: STUDENT_ID,
      tenant_id: TENANT_ID,
      students: {
        tenant_id: TENANT_ID,
        organization_id: { in: ['school-a'] },
      },
    };
    expect(prisma.student_medical_records.findFirst).toHaveBeenCalledWith({
      where: expectedWhere,
      select: expect.not.objectContaining({ encryption_version: true }),
    });
    expect(prisma.student_medical_records.deleteMany).toHaveBeenCalledWith({
      where: expectedWhere,
    });
  });

  it('fails closed when a direct caller omits RolesGuard scope', async () => {
    const { prisma, service } = createSubject();

    await expect(service.findByStudent(STUDENT_ID, TENANT_ID)).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.student_medical_records.findFirst).not.toHaveBeenCalled();
  });
});
