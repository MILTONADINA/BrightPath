import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { assertInviterCanGrant } from '../onboarding/invitation-role-ceiling';
import { StudentsImportRowService } from './students-import-row.service';

jest.mock('../onboarding/invitation-role-ceiling', () => ({
  assertInviterCanGrant: jest.fn().mockResolvedValue(undefined),
}));

const dto: any = {
  organization_id: 'org-1',
  first_name: 'Amina',
  last_name: 'Diallo',
  admission_number: 'ADM-1',
  date_of_birth: '2012-01-01',
  gender: 'female',
  enrollment_date: '2026-08-24',
};

describe('StudentsImportRowService', () => {
  const prisma: any = {
    profiles: { findUnique: jest.fn() },
    organizations: { findFirst: jest.fn() },
  };
  const students: any = { createInOrganization: jest.fn() };
  const service = new StudentsImportRowService(prisma, students);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    prisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    students.createInOrganization.mockResolvedValue({ id: 'student-1' });
  });

  it('authorizes the exact target organization and delegates canonical creation', async () => {
    await expect(service.create(dto, 'admin-1')).resolves.toEqual({
      id: 'student-1',
    });

    expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: 'org-1', tenant_id: 'tenant-1' },
      select: { id: true },
    });
    expect(assertInviterCanGrant).toHaveBeenCalledWith(
      prisma,
      'tenant-1',
      'admin-1',
      'student',
      'org-1',
    );
    expect(students.createInOrganization).toHaveBeenCalledWith(
      expect.not.objectContaining({ organization_id: expect.anything() }),
      'admin-1',
      'org-1',
    );
  });

  it('fails closed when the actor has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);

    await expect(service.create(dto, 'actor-without-tenant')).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
    expect(students.createInOrganization).not.toHaveBeenCalled();
  });

  it('rejects a destination outside the actor tenant', async () => {
    prisma.organizations.findFirst.mockResolvedValueOnce(null);

    await expect(service.create(dto, 'admin-1')).rejects.toThrow(
      NotFoundException,
    );
    expect(assertInviterCanGrant).not.toHaveBeenCalled();
    expect(students.createInOrganization).not.toHaveBeenCalled();
  });

  it('propagates the role ceiling before the student mutation', async () => {
    (assertInviterCanGrant as jest.Mock).mockRejectedValueOnce(
      new ForbiddenException('outside authorized school'),
    );

    await expect(service.create(dto, 'admin-1')).rejects.toThrow(
      'outside authorized school',
    );
    expect(students.createInOrganization).not.toHaveBeenCalled();
  });
});
