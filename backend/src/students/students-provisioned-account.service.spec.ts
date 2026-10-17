import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { StudentsProvisionedAccountService } from './students-provisioned-account.service';

describe('StudentsProvisionedAccountService', () => {
  const prisma: any = {
    profiles: { findUnique: jest.fn(), findFirst: jest.fn() },
    user_roles: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
  };
  const students: any = { createProvisioned: jest.fn() };
  const importRows: any = { assertTarget: jest.fn() };
  const service = new StudentsProvisionedAccountService(
    prisma,
    students,
    importRows,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    prisma.profiles.findFirst.mockResolvedValue({ id: 'profile-1' });
    prisma.user_roles.findFirst.mockResolvedValue({ id: 'role-1' });
    prisma.students.findFirst.mockResolvedValue(null);
    students.createProvisioned.mockResolvedValue({ id: 'student-1' });
  });

  const dto: any = {
    profile_id: 'profile-1',
    organization_id: 'org-1',
    first_name: 'Amina',
    last_name: 'Diallo',
    admission_number: 'ADM-1',
    date_of_birth: '2012-01-01',
    gender: 'female',
    enrollment_date: '2026-08-24',
    guardian_first_name: 'Mariam',
    guardian_last_name: 'Diallo',
    guardian_phone: '+254700000001',
  };

  it('delegates the admitted-account sink to canonical quota and consent creation', async () => {
    await service.create(dto, 'admin-1');

    expect(importRows.assertTarget).toHaveBeenCalledWith('admin-1', 'org-1');
    expect(prisma.profiles.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'profile-1',
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
        }),
      }),
    );
    expect(students.createProvisioned).toHaveBeenCalledWith(
      expect.not.objectContaining({ profile_id: expect.anything() }),
      'admin-1',
      'profile-1',
      'org-1',
    );
  });

  it('fails closed when the caller tenant cannot be resolved', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);

    await expect(service.create(dto, 'unknown-actor')).rejects.toThrow(
      ForbiddenException,
    );
    expect(importRows.assertTarget).not.toHaveBeenCalled();
    expect(students.createProvisioned).not.toHaveBeenCalled();
  });

  it('rejects a profile outside the caller organization', async () => {
    prisma.profiles.findFirst.mockResolvedValueOnce(null);

    await expect(service.create(dto, 'admin-1')).rejects.toThrow(
      NotFoundException,
    );
    expect(students.createProvisioned).not.toHaveBeenCalled();
  });

  it('requires the exact organization-scoped student role', async () => {
    prisma.user_roles.findFirst.mockResolvedValueOnce(null);

    await expect(service.create(dto, 'admin-1')).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.user_roles.findFirst).toHaveBeenCalledWith({
      where: {
        user_id: 'profile-1',
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        role: 'student',
      },
      select: { id: true },
    });
    expect(students.createProvisioned).not.toHaveBeenCalled();
  });

  it('rejects a second active student for the provisioned profile', async () => {
    prisma.students.findFirst.mockResolvedValueOnce({ id: 'existing-student' });

    await expect(service.create(dto, 'admin-1')).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-1',
        profile_id: 'profile-1',
        deleted_at: null,
      },
      select: { id: true },
    });
    expect(students.createProvisioned).not.toHaveBeenCalled();
  });
});
