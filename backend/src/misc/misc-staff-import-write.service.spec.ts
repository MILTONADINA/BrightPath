import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { MiscStaffImportWriteService } from './misc-staff-import-write.service';

describe('MiscStaffImportWriteService', () => {
  let service: MiscStaffImportWriteService;
  let prisma: any;
  let supabase: any;

  beforeEach(() => {
    prisma = {
      profiles: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        upsert: jest.fn(),
      },
      staff: { findFirst: jest.fn(), create: jest.fn() },
      organizations: { findFirst: jest.fn() },
      class_sections: { findFirst: jest.fn(), update: jest.fn() },
      departments: { findFirst: jest.fn(), update: jest.fn() },
      hod_assignments: { upsert: jest.fn() },
      // resolveTenantLocalDate → tenants.findUnique for the tenant-local start_date.
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      // Batch-transaction stub: resolve the array of already-built operation
      // promises, rejecting the whole batch when any op rejects (rollback shape).
      $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
    };
    supabase = {
      auth: {
        admin: {
          inviteUserByEmail: jest.fn(),
          deleteUser: jest.fn(),
        },
      },
    };
    service = new MiscStaffImportWriteService(prisma, supabase);
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 't1',
      school_id: 's1',
    });
  });

  describe('createProfile', () => {
    it('provisions the auth user and ignores client-supplied id/tenant_id', async () => {
      supabase.auth.admin.inviteUserByEmail.mockResolvedValue({
        data: { user: { id: 'real-id' } },
        error: null,
      });
      prisma.profiles.upsert.mockResolvedValue({
        id: 'real-id',
        tenant_id: 't1',
        full_name: 'A',
        email: 'a@b.c',
      });
      const result = await service.createProfile('u1', {
        id: 'attacker-id',
        tenant_id: 'other-tenant',
        full_name: 'A',
        email: 'a@b.c',
      } as any);
      expect(result.id).toBe('real-id');
      expect(result.tenant_id).toBe('t1');
      // upsert keyed by the server-provisioned id, scoped to the caller tenant
      expect(prisma.profiles.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'real-id' },
          create: expect.objectContaining({
            id: 'real-id',
            tenant_id: 't1',
          }),
        }),
      );
    });

    it('rejects when email is missing', async () => {
      await expect(
        service.createProfile('u1', { full_name: 'A' } as any),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects when auth provisioning fails', async () => {
      supabase.auth.admin.inviteUserByEmail.mockResolvedValue({
        data: { user: null },
        error: { message: 'boom' },
      });
      await expect(
        service.createProfile('u1', {
          full_name: 'A',
          email: 'a@b.c',
        } as any),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rolls back the auth user when the profile write fails', async () => {
      supabase.auth.admin.inviteUserByEmail.mockResolvedValue({
        data: { user: { id: 'real-id' } },
        error: null,
      });
      prisma.profiles.upsert.mockRejectedValue(new Error('db down'));
      await expect(
        service.createProfile('u1', {
          full_name: 'A',
          email: 'a@b.c',
        } as any),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(supabase.auth.admin.deleteUser).toHaveBeenCalledWith('real-id');
    });
  });

  describe('createStaffRecord', () => {
    it('stamps user_id/profile_id from the import profileId, not the admin', async () => {
      prisma.profiles.findFirst.mockResolvedValue({ tenant_id: 't1' });
      prisma.organizations.findFirst.mockResolvedValue({ id: 'org1' });
      prisma.staff.create.mockResolvedValue({
        id: 'staff1',
        user_id: 'p1',
        profile_id: 'p1',
      });
      const out = await service.createStaffRecord('admin-sub', {
        profileId: 'p1',
        employeeNumber: 'EMP1',
        department: 'Science',
        qualification: 'BSc',
        hireDate: '2025-01-15',
      } as any);
      expect(out).toEqual({ id: 'staff1', user_id: 'p1', profile_id: 'p1' });
      expect(prisma.staff.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            user_id: 'p1',
            profile_id: 'p1',
            tenant_id: 't1',
            organization_id: 'org1',
            staff_number: 'EMP1',
            qualifications: ['BSc'],
          }),
        }),
      );
    });

    it('retries with a fresh generated number on a P2002 when none was supplied', async () => {
      prisma.profiles.findFirst.mockResolvedValue({ tenant_id: 't1' });
      prisma.organizations.findFirst.mockResolvedValue({ id: 'org1' });
      const p2002 = new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      });
      prisma.staff.create.mockRejectedValueOnce(p2002).mockResolvedValueOnce({
        id: 'staff2',
        user_id: 'p1',
        profile_id: 'p1',
      });
      const out = await service.createStaffRecord('admin-sub', {
        profileId: 'p1',
      } as any);
      expect(out).toEqual({ id: 'staff2', user_id: 'p1', profile_id: 'p1' });
      expect(prisma.staff.create).toHaveBeenCalledTimes(2);
      const first = prisma.staff.create.mock.calls[0][0].data.staff_number;
      const second = prisma.staff.create.mock.calls[1][0].data.staff_number;
      expect(first).toMatch(/^STAFF-/);
      expect(second).toMatch(/^STAFF-/);
      expect(second).not.toBe(first);
    });

    it('does not retry a P2002 when the caller supplied an explicit number', async () => {
      prisma.profiles.findFirst.mockResolvedValue({ tenant_id: 't1' });
      prisma.organizations.findFirst.mockResolvedValue({ id: 'org1' });
      const p2002 = new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      });
      prisma.staff.create.mockRejectedValueOnce(p2002);
      await expect(
        service.createStaffRecord('admin-sub', {
          profileId: 'p1',
          employeeNumber: 'EMP1',
        } as any),
      ).rejects.toBe(p2002);
      expect(prisma.staff.create).toHaveBeenCalledTimes(1);
    });

    it('throws when the profile is not in the caller tenant (IDOR guard)', async () => {
      prisma.profiles.findFirst.mockResolvedValue(null);
      await expect(
        service.createStaffRecord('admin-sub', { profileId: 'p1' } as any),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.staff.create).not.toHaveBeenCalled();
    });

    it('throws when the tenant has no organization', async () => {
      prisma.profiles.findFirst.mockResolvedValue({ tenant_id: 't1' });
      prisma.organizations.findFirst.mockResolvedValue(null);
      await expect(
        service.createStaffRecord('admin-sub', { profileId: 'p1' } as any),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('assignClassTeacher', () => {
    it('resolves teacher + section in tenant then stamps class_teacher_id', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff9' });
      prisma.class_sections.findFirst.mockResolvedValue({ id: 'sec9' });
      const out = await service.assignClassTeacher('u1', {
        className: '1A',
        teacherId: 't9',
      });
      expect(out).toEqual({ id: 'sec9' });
      expect(prisma.class_sections.update).toHaveBeenCalledWith({
        where: { id: 'sec9' },
        data: { class_teacher_id: 'staff9' },
      });
    });

    it('throws when teacher not in tenant', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);
      await expect(
        service.assignClassTeacher('u1', { className: '1A', teacherId: 't9' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('returns null when the class is not found', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff9' });
      prisma.class_sections.findFirst.mockResolvedValue(null);
      expect(
        await service.assignClassTeacher('u1', {
          className: 'X',
          teacherId: 't9',
        }),
      ).toBeNull();
    });
  });

  describe('assignHod', () => {
    it('stamps department HOD and upserts the assignment row', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff9' });
      prisma.departments.findFirst.mockResolvedValue({ id: 'dep9' });
      prisma.hod_assignments.upsert.mockResolvedValue({ id: 'ha9' });
      const out = await service.assignHod('u1', {
        departmentName: 'Math',
        hodId: 'h9',
      });
      expect(out).toEqual({ id: 'ha9' });
      expect(prisma.departments.update).toHaveBeenCalledWith({
        where: { id: 'dep9' },
        data: { head_of_department_id: 'staff9' },
      });
    });

    it('batches the HOD pointer update and the upsert in one $transaction', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff9' });
      prisma.departments.findFirst.mockResolvedValue({ id: 'dep9' });
      prisma.hod_assignments.upsert.mockResolvedValue({ id: 'ha9' });
      await service.assignHod('u1', { departmentName: 'Math', hodId: 'h9' });
      // Both writes must ride a single atomic $transaction — not two
      // sequential awaits where a failed upsert strands the new
      // head_of_department_id with no hod_assignments row.
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.$transaction.mock.calls[0][0]).toHaveLength(2);
    });

    it('fails the whole batch (rollback) when the upsert rejects mid-transaction', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff9' });
      prisma.departments.findFirst.mockResolvedValue({ id: 'dep9' });
      prisma.hod_assignments.upsert.mockRejectedValue(new Error('db down'));
      await expect(
        service.assignHod('u1', { departmentName: 'Math', hodId: 'h9' }),
      ).rejects.toThrow('db down');
      // The department pointer write was issued INSIDE the failed transaction,
      // so Prisma rolls it back with the upsert — never as a standalone await.
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.departments.update).toHaveBeenCalledTimes(1);
    });

    it('throws when staff not in tenant', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);
      await expect(
        service.assignHod('u1', { departmentName: 'Math', hodId: 'h9' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('returns null when the department is not found', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff9' });
      prisma.departments.findFirst.mockResolvedValue(null);
      expect(
        await service.assignHod('u1', {
          departmentName: 'X',
          hodId: 'h9',
        }),
      ).toBeNull();
    });
  });
});
