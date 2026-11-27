import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { StudentsEnrollOpsService } from './students-enroll-ops.service';
import { PrismaService } from '../prisma/prisma.service';
import { StudentsMutationsService } from './students-mutations.service';

// Placement scoping is proven in student-school-placement.spec.ts; these
// lifecycle cases run as a tenant-wide caller.
const TENANT_WIDE = { tenantWide: true, organizationIds: [] as string[] };

describe('StudentsEnrollOpsService', () => {
  let service: StudentsEnrollOpsService;
  const mockMutations = { create: jest.fn() };

  const mockPrisma: any = {
    profiles: { findUnique: jest.fn(), findFirst: jest.fn() },
    organizations: { findFirst: jest.fn() },
    // Tenant-wide admin row: the import keeps the profile's school (INV-TENANCY-002).
    user_roles: { findMany: jest.fn(), findFirst: jest.fn() },
    students: {
      findFirst: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    classes: { findFirst: jest.fn() },
    class_sections: { findFirst: jest.fn() },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    student_enrollments: {
      findFirst: jest.fn(),
      count: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
    // R9-09: assignToClass now wraps demote + create in $transaction. The mock
    // runs the callback against a tx that proxies the same enrollment mocks so
    // assertions on updateMany/create still hold.
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    // Tenant-wide admin row: the import keeps the profile's school (INV-TENANCY-002).
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    mockPrisma.user_roles.findFirst.mockResolvedValue({ id: 'role-student' });
    mockPrisma.tenants.findUnique.mockResolvedValue({
      timezone: 'Africa/Nairobi',
    });
    mockPrisma.student_enrollments.findFirst.mockResolvedValue(null);
    mockPrisma.students.updateMany.mockResolvedValue({ count: 1 });
    mockMutations.create.mockResolvedValue({ id: 's-created-tag' });
    mockPrisma.$transaction.mockImplementation((cb: any) =>
      cb({
        students: mockPrisma.students,
        class_sections: mockPrisma.class_sections,
        student_enrollments: mockPrisma.student_enrollments,
      }),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StudentsEnrollOpsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: StudentsMutationsService, useValue: mockMutations },
      ],
    }).compile();
    service = module.get(StudentsEnrollOpsService);
  });

  afterEach(() => jest.clearAllMocks());

  const importDto = {
    profile_id: 'p-1',
    admission_number: 'ADM-9',
    date_of_birth: '2012-03-04',
    gender: 'female',
    status: 'active',
  };

  it('imports a record using the profile name + caller tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    mockPrisma.profiles.findFirst.mockResolvedValue({
      full_name: 'Ben Carter',
    });
    mockPrisma.students.findFirst.mockResolvedValue(null);
    await service.importRecord(
      { ...importDto, admission_number: '  ADM-9  ' },
      'u-1',
    );

    expect(mockMutations.create).toHaveBeenCalledWith(
      expect.objectContaining({
        first_name: 'Ben',
        last_name: 'Carter',
        admission_number: 'ADM-9',
        date_of_birth: '2012-03-04',
        gender: 'female',
      }),
      'u-1',
      { profileId: 'p-1', currentStatus: 'active' },
    );
  });

  it('defaults an imported enrollment_date to the tenant-local calendar day', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-01-01T22:30:00.000Z'));
    try {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
      mockPrisma.profiles.findFirst.mockResolvedValue({
        full_name: 'Ben Carter',
      });
      mockPrisma.students.findFirst.mockResolvedValue(null);
      await service.importRecord(importDto, 'u-1');

      const date = mockMutations.create.mock.calls[0][0]
        .enrollment_date as string;
      // 22:30 UTC is already Jan 2 in Africa/Nairobi.
      expect(date).toBe('2026-01-02');
    } finally {
      jest.useRealTimers();
    }
  });

  it('routes imported medical content through the canonical encrypted-record field', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    mockPrisma.profiles.findFirst.mockResolvedValue({
      full_name: 'Medical Route Tag',
    });
    mockPrisma.students.findFirst.mockResolvedValue(null);

    await service.importRecord(
      { ...importDto, medical_info: 'encrypted-path-condition-tag' },
      'u-1',
    );

    const canonicalDto = mockMutations.create.mock.calls[0][0];
    expect(canonicalDto.medical_conditions).toBe(
      'encrypted-path-condition-tag',
    );
    expect(canonicalDto.notes).toBeUndefined();
    expect(mockPrisma.students.create).not.toHaveBeenCalled();
  });

  it('propagates canonical minor-consent enforcement before any direct write', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    mockPrisma.profiles.findFirst.mockResolvedValue({
      full_name: 'Minor Consent Tag',
    });
    mockPrisma.students.findFirst.mockResolvedValue(null);
    mockMutations.create.mockRejectedValue(
      new Error('guardian consent required tag'),
    );

    await expect(
      service.importRecord(
        { ...importDto, date_of_birth: '2020-01-01' },
        'u-1',
      ),
    ).rejects.toThrow('guardian consent required tag');
    expect(mockPrisma.students.create).not.toHaveBeenCalled();
  });

  it('translates a concurrent live-profile unique collision to conflict', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    mockPrisma.profiles.findFirst.mockResolvedValue({
      full_name: 'Concurrent Profile Tag',
    });
    mockPrisma.students.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'winning-student-tag' });
    mockMutations.create.mockRejectedValue({ code: 'P2002' });

    await expect(
      service.importRecord(
        { ...importDto, admission_number: 'OTHER-VALID-ADM' },
        'u-1',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(mockPrisma.students.findFirst).toHaveBeenCalledTimes(2);
  });

  it('rejects a second live student row for the same profile', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    mockPrisma.profiles.findFirst.mockResolvedValue({
      full_name: 'Ben Carter',
    });
    mockPrisma.students.findFirst.mockResolvedValue({ id: 'existing-student' });

    await expect(
      service.importRecord(
        { ...importDto, admission_number: 'CORRECTED-9' },
        'u-1',
      ),
    ).rejects.toThrow(ConflictException);
    expect(mockMutations.create).not.toHaveBeenCalled();
  });

  it('rejects a caller without a tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    await expect(service.importRecord(importDto, 'u-1')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('404s when the profile is not in the tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    mockPrisma.profiles.findFirst.mockResolvedValue(null);
    await expect(service.importRecord(importDto, 'u-1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('assigns a student to a class within the tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's-1' });
    mockPrisma.classes.findFirst.mockResolvedValue({
      grade_level_id: 'g-1',
      academic_year_id: 'ay-1',
    });
    mockPrisma.class_sections.findFirst.mockResolvedValue({ id: 'sec-1' });
    mockPrisma.student_enrollments.updateMany.mockResolvedValue({ count: 0 });
    mockPrisma.student_enrollments.create.mockResolvedValue({ id: 'enr-1' });

    await service.assignToClass('p-1', 'c-1', 'u-1', TENANT_WIDE);

    expect(mockPrisma.$transaction).toHaveBeenCalled();
    expect(mockPrisma.student_enrollments.updateMany).toHaveBeenCalled();
    const arg = mockPrisma.student_enrollments.create.mock.calls[0][0];
    expect(arg.data.tenant_id).toBe('t-1');
    expect(arg.data.student_id).toBe('s-1');
    expect(arg.data.class_section_id).toBe('sec-1');
    // Status drift: the new enrollment row must carry the canonical 'enrolled',
    // never the legacy 'active', so enrolled-only readers do not drop it.
    expect(arg.data.status).toBe('enrolled');
    expect(mockPrisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'Serializable',
    });
  });

  it('does not resurrect a student deleted after the outer lookup', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    mockPrisma.students.findFirst.mockResolvedValue({ id: 'deleted-race-tag' });
    mockPrisma.classes.findFirst.mockResolvedValue({
      grade_level_id: 'g-1',
      academic_year_id: 'ay-1',
    });
    mockPrisma.class_sections.findFirst.mockResolvedValue({ id: 'sec-1' });
    mockPrisma.students.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(
      service.assignToClass('p-1', 'c-1', 'u-1', TENANT_WIDE),
    ).rejects.toThrow('deleted during assignment');
    expect(mockPrisma.students.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'deleted-race-tag',
        tenant_id: 't-1',
        deleted_at: null,
      },
      data: { updated_at: expect.any(Date) },
    });
    expect(mockPrisma.student_enrollments.updateMany).not.toHaveBeenCalled();
    expect(mockPrisma.student_enrollments.create).not.toHaveBeenCalled();
  });

  it('returns an existing same-class assignment without creating false transfer history', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's-1' });
    mockPrisma.classes.findFirst.mockResolvedValue({
      grade_level_id: 'g-1',
      academic_year_id: 'ay-1',
    });
    mockPrisma.class_sections.findFirst.mockResolvedValue({ id: 'sec-1' });
    const current = { id: 'enr-current', status: 'enrolled' };
    mockPrisma.student_enrollments.findFirst.mockResolvedValue(current);

    await expect(
      service.assignToClass('p-1', 'c-1', 'u-1', TENANT_WIDE),
    ).resolves.toEqual(current);

    expect(mockPrisma.student_enrollments.findFirst).toHaveBeenCalledWith({
      where: {
        student_id: 's-1',
        tenant_id: 't-1',
        class_section_id: 'sec-1',
        academic_year_id: 'ay-1',
        status: { in: ['active', 'enrolled'] },
        deleted_at: null,
      },
    });
    expect(mockPrisma.student_enrollments.updateMany).not.toHaveBeenCalled();
    expect(mockPrisma.student_enrollments.create).not.toHaveBeenCalled();
  });

  it('rejects assignment when the target section is already at capacity', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's-1' });
    mockPrisma.classes.findFirst.mockResolvedValue({
      grade_level_id: 'g-1',
      academic_year_id: 'ay-1',
    });
    mockPrisma.class_sections.findFirst
      .mockResolvedValueOnce({ id: 'sec-1' })
      .mockResolvedValueOnce({ capacity: 40 });
    mockPrisma.student_enrollments.count.mockResolvedValue(40);

    await expect(
      service.assignToClass('p-1', 'c-1', 'u-1', TENANT_WIDE),
    ).rejects.toThrow('Class section is at full capacity');

    expect(mockPrisma.student_enrollments.updateMany).not.toHaveBeenCalled();
    expect(mockPrisma.student_enrollments.create).not.toHaveBeenCalled();
  });

  it('R9-09: runs the demote + create atomically so a failed create cannot orphan the student', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's-1' });
    mockPrisma.classes.findFirst.mockResolvedValue({
      grade_level_id: 'g-1',
      academic_year_id: 'ay-1',
    });
    mockPrisma.class_sections.findFirst.mockResolvedValue({ id: 'sec-1' });
    mockPrisma.student_enrollments.updateMany.mockResolvedValue({ count: 1 });
    // The create throws (e.g. P2002 / FK error) — the whole transaction must
    // reject, so the demote is rolled back rather than committed standalone.
    mockPrisma.student_enrollments.create.mockRejectedValue(
      new Error('P2002 unique violation'),
    );

    await expect(
      service.assignToClass('p-1', 'c-1', 'u-1', TENANT_WIDE),
    ).rejects.toThrow('P2002 unique violation');

    // Both writes were attempted inside the single $transaction callback.
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(mockPrisma.student_enrollments.updateMany).toHaveBeenCalledTimes(1);
    expect(mockPrisma.student_enrollments.create).toHaveBeenCalledTimes(1);
  });

  it('errors when the class has no section', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's-1' });
    mockPrisma.classes.findFirst.mockResolvedValue({
      grade_level_id: 'g-1',
      academic_year_id: 'ay-1',
    });
    mockPrisma.class_sections.findFirst.mockResolvedValue(null);
    await expect(
      service.assignToClass('p-1', 'c-1', 'u-1', TENANT_WIDE),
    ).rejects.toThrow(BadRequestException);
  });
});
