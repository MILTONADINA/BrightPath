import { ForbiddenException } from '@nestjs/common';
import { MiscStaffImportReadService } from './misc-staff-import-read.service';

const scope = { tenantWide: false, organizationIds: ['s1'] };
const schoolWhere = {
  OR: [
    { organization_id: { in: ['s1'] } },
    { organization_id: null, school_id: { in: ['s1'] } },
  ],
};

describe('MiscStaffImportReadService', () => {
  let service: MiscStaffImportReadService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      profiles: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
      },
      departments: { findMany: jest.fn() },
      class_sections: { findMany: jest.fn() },
      staff: { findFirst: jest.fn() },
    };
    service = new MiscStaffImportReadService(prisma);
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 't1',
      school_id: 's1',
    });
  });

  it('getContext returns tenant + school from the caller profile', async () => {
    expect(await service.getContext('u1', 'a@b.c')).toEqual({
      user: { id: 'u1', email: 'a@b.c' },
      profile: { tenant_id: 't1', school_id: 's1' },
    });
  });

  it('throws when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    await expect(service.getContext('u1', 'a@b.c')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('getDepartments scopes by the resolved tenant', async () => {
    prisma.departments.findMany.mockResolvedValue([{ name: 'Math' }]);
    expect(await service.getDepartments('u1', scope)).toEqual([
      { name: 'Math' },
    ]);
    expect(prisma.departments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 't1', is_active: true, AND: [schoolWhere] },
      }),
    );
  });

  it('getClasses maps the program relation', async () => {
    prisma.class_sections.findMany.mockResolvedValue([
      { name: '1A', programs: { program_name: 'STEM' } },
      { name: '1B', programs: null },
    ]);
    expect(await service.getClasses('u1', scope)).toEqual([
      { name: '1A', program: { name: 'STEM' } },
      { name: '1B', program: null },
    ]);
  });

  it('checkEmail returns the matching profile id in tenant', async () => {
    prisma.profiles.findFirst.mockResolvedValue({ id: 'p9' });
    expect(await service.checkEmail('u1', scope, 'x@y.z')).toEqual({
      id: 'p9',
    });
    expect(prisma.profiles.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 't1', email: 'x@y.z', AND: [schoolWhere] },
      select: { id: true },
    });
  });

  it('checkEmail returns null when no profile', async () => {
    prisma.profiles.findFirst.mockResolvedValue(null);
    expect(await service.checkEmail('u1', scope, 'x@y.z')).toBeNull();
  });

  it('checkEmployeeNumber scopes to tenant + non-deleted staff', async () => {
    prisma.staff.findFirst.mockResolvedValue({ id: 's9' });
    expect(await service.checkEmployeeNumber('u1', scope, 'EMP1')).toEqual({
      id: 's9',
    });
    expect(prisma.staff.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 't1',
        staff_number: 'EMP1',
        deleted_at: null,
        AND: [{ organization_id: { in: ['s1'] } }],
      },
      select: { id: true },
    });
  });

  it('checkEmployeeNumber returns null when none', async () => {
    prisma.staff.findFirst.mockResolvedValue(null);
    expect(await service.checkEmployeeNumber('u1', scope, 'EMP1')).toBeNull();
  });

  it('getImportedStaffWithoutAuth scopes by tenant and unactivated auth users', async () => {
    prisma.profiles.findMany.mockResolvedValue([
      {
        id: 'p1',
        full_name: 'Jane Doe',
        email: 'jane@s.ke',
        phone: null,
        created_at: new Date('2026-01-01T00:00:00.000Z'),
      },
    ]);
    const result = await service.getImportedStaffWithoutAuth('u1', scope);
    expect(result).toEqual([
      {
        id: 'p1',
        full_name: 'Jane Doe',
        email: 'jane@s.ke',
        phone: null,
        role: 'staff',
        created_at: '2026-01-01T00:00:00.000Z',
      },
    ]);
    expect(prisma.profiles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 't1',
          email: { not: null },
          AND: [schoolWhere],
          staff: {
            some: {
              tenant_id: 't1',
              deleted_at: null,
              AND: [{ organization_id: { in: ['s1'] } }],
            },
          },
          users: { confirmed_at: null, last_sign_in_at: null },
        },
      }),
    );
  });

  it('getImportedStaffWithoutAuth defaults missing name/created_at', async () => {
    prisma.profiles.findMany.mockResolvedValue([
      {
        id: 'p2',
        full_name: null,
        email: 'x@s.ke',
        phone: '123',
        created_at: null,
      },
    ]);
    const result = await service.getImportedStaffWithoutAuth('u1', scope);
    expect(result[0].full_name).toBe('');
    expect(typeof result[0].created_at).toBe('string');
  });
});
