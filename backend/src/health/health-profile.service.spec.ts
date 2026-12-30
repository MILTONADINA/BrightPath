import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { HealthProfileService } from './health-profile.service';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { STUDENT_MEDICAL_RECORD_APPLIED_SELECT } from '../medical-records/student-medical-record-applied.select';
import { HEALTH_CLINICAL_READ_PORT } from './health-clinical-read.port';

describe('HealthProfileService', () => {
  let service: HealthProfileService;
  const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

  const prisma = {
    students: { findFirst: jest.fn() },
    clinic_visits: { findMany: jest.fn() },
    clinic_visit_items: { findMany: jest.fn().mockResolvedValue([]) },
    immunization_records: { findMany: jest.fn() },
    student_medical_records: { findFirst: jest.fn() },
  };
  const encryption = { decrypt: jest.fn((v: string) => `dec(${v})`) };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HealthProfileService,
        { provide: PrismaService, useValue: prisma },
        { provide: EncryptionService, useValue: encryption },
        // This spec covers the clinical-read path with the capability granted;
        // withheld content is covered by health-profile.FR-002.spec.ts.
        {
          provide: HEALTH_CLINICAL_READ_PORT,
          useValue: {
            hasClinicalReadAuthority: jest.fn().mockResolvedValue(true),
          },
        },
      ],
    }).compile();
    service = module.get(HealthProfileService);
    jest.clearAllMocks();
    prisma.students.findFirst.mockResolvedValue({
      id: 'stu-1',
      organization_id: 'school-a',
    });
    prisma.clinic_visits.findMany.mockResolvedValue([]);
    prisma.immunization_records.findMany.mockResolvedValue([]);
    prisma.student_medical_records.findFirst.mockResolvedValue(null);
  });

  it('fails before every PHI query when the target student is outside scope', async () => {
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(
      service.getProfile('ten-1', 'stu-1', {
        tenantWide: false,
        organizationIds: ['school-a'],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.clinic_visits.findMany).not.toHaveBeenCalled();
    expect(prisma.student_medical_records.findFirst).not.toHaveBeenCalled();
  });

  it('tenant-scopes every query and soft-delete-filters clinic visits', async () => {
    await service.getProfile('ten-1', 'stu-1', TENANT_WIDE, 'user-1');
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: { id: 'stu-1', tenant_id: 'ten-1', deleted_at: null },
      select: { id: true, organization_id: true },
    });
    expect(prisma.clinic_visits.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 'ten-1',
        organization_id: 'school-a',
        student_id: 'stu-1',
        deleted_at: null,
        restricted_at: null,
      },
      orderBy: { visit_date: 'desc' },
      take: 1000,
    });
    expect(prisma.immunization_records.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 'ten-1',
        student_id: 'stu-1',
        students: { tenant_id: 'ten-1', organization_id: 'school-a' },
      },
      orderBy: { administration_date: 'desc' },
      take: 1000,
    });
    expect(prisma.student_medical_records.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 'ten-1',
        student_id: 'stu-1',
        students: { tenant_id: 'ten-1', organization_id: 'school-a' },
      },
      select: STUDENT_MEDICAL_RECORD_APPLIED_SELECT,
    });
  });

  it('FR-010 INV-TENANCY-001 every clinical read carries the learner leaf school, including the clinic items read', async () => {
    prisma.clinic_visits.findMany.mockResolvedValue([{ id: 'v1' }]);
    await service.getProfile('ten-1', 'stu-1', TENANT_WIDE, 'user-1');
    const school = 'school-a';
    expect(prisma.clinic_visits.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: 'ten-1',
      organization_id: school,
    });
    expect(
      prisma.clinic_visit_items.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 'ten-1',
      organization_id: school,
      visit_id: { in: ['v1'] },
    });
    expect(
      prisma.immunization_records.findMany.mock.calls[0][0].where.students,
    ).toEqual({ tenant_id: 'ten-1', organization_id: school });
    expect(
      prisma.student_medical_records.findFirst.mock.calls[0][0].where.students,
    ).toEqual({ tenant_id: 'ten-1', organization_id: school });
  });

  it('maps clinic visits, converting Decimals and defaulting return_to_class', async () => {
    prisma.clinic_visits.findMany.mockResolvedValue([
      {
        id: 'v1',
        tenant_id: 'ten-1',
        student_id: 'stu-1',
        visit_date: new Date('2026-01-01'),
        visit_time: new Date('2026-01-01T09:00:00Z'),
        complaint: 'headache',
        diagnosis: null,
        treatment: null,
        prescription: null,
        temperature: { toString: () => '37.5' },
        blood_pressure: '120/80',
        weight: { toString: () => '42.30' },
        referred_to: null,
        return_to_class: null,
        attended_by: null,
        notes: null,
        status: 'observation',
        created_at: new Date('2026-01-01'),
        updated_at: new Date('2026-01-01'),
      },
    ]);
    const result = await service.getProfile(
      'ten-1',
      'stu-1',
      TENANT_WIDE,
      'user-1',
    );
    expect(result.clinicVisits[0].temperature).toBe(37.5);
    expect(result.clinicVisits[0].weight).toBe(42.3);
    expect(result.clinicVisits[0].return_to_class).toBe(true);
  });

  it('keeps null Decimals null on clinic visits', async () => {
    prisma.clinic_visits.findMany.mockResolvedValue([
      {
        id: 'v2',
        tenant_id: 'ten-1',
        student_id: 'stu-1',
        visit_date: new Date(),
        visit_time: new Date(),
        complaint: 'x',
        diagnosis: null,
        treatment: null,
        prescription: null,
        temperature: null,
        blood_pressure: null,
        weight: null,
        referred_to: null,
        return_to_class: false,
        attended_by: null,
        notes: null,
        status: 'discharged',
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
    const result = await service.getProfile(
      'ten-1',
      'stu-1',
      TENANT_WIDE,
      'user-1',
    );
    expect(result.clinicVisits[0].temperature).toBeNull();
    expect(result.clinicVisits[0].weight).toBeNull();
    expect(result.clinicVisits[0].return_to_class).toBe(false);
  });

  it('decrypts encrypted medical-record fields and skips empty ones', async () => {
    prisma.student_medical_records.findFirst.mockResolvedValue({
      id: 'm1',
      student_id: 'stu-1',
      tenant_id: 'ten-1',
      blood_group: 'ENC_A',
      known_allergies: '',
      current_medications: null,
      genotype: 'ENC_AA',
      medical_conditions: 'bpplain:v0:s:asthma',
    });
    const result = await service.getProfile(
      'ten-1',
      'stu-1',
      TENANT_WIDE,
      'user-1',
    );
    expect(encryption.decrypt).toHaveBeenCalledWith('ENC_A');
    expect(encryption.decrypt).toHaveBeenCalledWith('ENC_AA');
    expect(result.medicalRecord).toMatchObject({
      blood_group: 'dec(ENC_A)',
      genotype: 'dec(ENC_AA)',
      known_allergies: '',
      current_medications: null,
      medical_conditions: 'asthma',
    });
  });

  it('leaves legacy unencrypted medical values as-is when decrypt throws', async () => {
    encryption.decrypt.mockImplementationOnce(() => {
      throw new Error('bad ciphertext');
    });
    prisma.student_medical_records.findFirst.mockResolvedValue({
      id: 'm2',
      student_id: 'stu-1',
      tenant_id: 'ten-1',
      blood_group: 'bpplain:v0:s:legacy-plain',
    });
    const result = await service.getProfile(
      'ten-1',
      'stu-1',
      TENANT_WIDE,
      'user-1',
    );
    expect(result.medicalRecord).toMatchObject({ blood_group: 'legacy-plain' });
  });

  it('returns null medicalRecord when none exists', async () => {
    const result = await service.getProfile(
      'ten-1',
      'stu-1',
      TENANT_WIDE,
      'user-1',
    );
    expect(result.medicalRecord).toBeNull();
  });
});
