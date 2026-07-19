import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { StudentsEnrollOpsService } from './students-enroll-ops.service';
import { PrismaService } from '../prisma/prisma.service';

describe('StudentsEnrollOpsService', () => {
  let service: StudentsEnrollOpsService;

  const mockPrisma: any = {
    profiles: { findUnique: jest.fn(), findFirst: jest.fn() },
    organizations: { findFirst: jest.fn() },
    students: { findFirst: jest.fn(), create: jest.fn() },
    classes: { findFirst: jest.fn() },
    class_sections: { findFirst: jest.fn() },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    student_enrollments: { updateMany: jest.fn(), create: jest.fn() },
    // R9-09: assignToClass now wraps demote + create in $transaction. The mock
    // runs the callback against a tx that proxies the same enrollment mocks so
    // assertions on updateMany/create still hold.
    $transaction: jest.fn((cb: any) =>
      cb({ student_enrollments: mockPrisma.student_enrollments }),
    ),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StudentsEnrollOpsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(StudentsEnrollOpsService);
  });

  afterEach(() => jest.clearAllMocks());

  const importDto = {
    profile_id: 'p-1',
    admission_number: 'ADM-9',
    status: 'active',
  };

  it('imports a record using the profile name + caller tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    mockPrisma.profiles.findFirst.mockResolvedValue({
      full_name: 'Ben Carter',
    });
    mockPrisma.students.create.mockResolvedValue({ id: 's-1' });

    await service.importRecord(importDto, 'u-1');

    const arg = mockPrisma.students.create.mock.calls[0][0];
    expect(arg.data.tenant_id).toBe('t-1');
    expect(arg.data.organization_id).toBe('org-1');
    expect(arg.data.first_name).toBe('Ben');
    expect(arg.data.last_name).toBe('Carter');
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

    await service.assignToClass('p-1', 'c-1', 'u-1');

    expect(mockPrisma.$transaction).toHaveBeenCalled();
    expect(mockPrisma.student_enrollments.updateMany).toHaveBeenCalled();
    const arg = mockPrisma.student_enrollments.create.mock.calls[0][0];
    expect(arg.data.tenant_id).toBe('t-1');
    expect(arg.data.student_id).toBe('s-1');
    expect(arg.data.class_section_id).toBe('sec-1');
    // Status drift: the new enrollment row must carry the canonical 'enrolled',
    // never the legacy 'active', so enrolled-only readers do not drop it.
    expect(arg.data.status).toBe('enrolled');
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

    await expect(service.assignToClass('p-1', 'c-1', 'u-1')).rejects.toThrow(
      'P2002 unique violation',
    );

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
    await expect(service.assignToClass('p-1', 'c-1', 'u-1')).rejects.toThrow(
      BadRequestException,
    );
  });
});
