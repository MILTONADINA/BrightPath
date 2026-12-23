import {
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Test } from '@nestjs/testing';
import { echoingCreationFixture } from '../common/provisioning-receipt.spec-helper';
import { BackendProvisioningPending } from '../common/provisioning-saga.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  StaffImportProfileDto,
  StaffImportStaffRecordDto,
} from './dto/misc-staff-import.dto';
import { MiscStaffImportWriteService } from './misc-staff-import-write.service';

const SCOPE1 = { tenantWide: false, organizationIds: ['org1'] };

beforeEach(() => {
  process.env.FRONTEND_URL = 'https://portal.example.test';
});

describe('MiscStaffImportWriteService', () => {
  let service: MiscStaffImportWriteService;
  let prisma: any;
  let supabase: any;

  beforeEach(async () => {
    prisma = {
      profiles: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
      },
      public_users: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      security_audit_events: {
        create: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue({ id: 'held-claim' }),
      },
      user_roles: {
        findMany: jest.fn().mockResolvedValue([{ role: 'admin' }]),
        findFirst: jest.fn().mockResolvedValue({ id: 'role1' }),
        create: jest.fn(),
      },
      staff: { findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
      organizations: {
        findFirst: jest.fn().mockResolvedValue({ id: 's1' }),
      },
      class_sections: { findFirst: jest.fn(), update: jest.fn() },
      departments: { findFirst: jest.fn(), update: jest.fn() },
      hod_assignments: { updateMany: jest.fn(), upsert: jest.fn() },
      // resolveTenantLocalDate → tenants.findUnique for the tenant-local start_date.
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
      // Batch-transaction stub: resolve the array of already-built operation
      // promises, rejecting the whole batch when any op rejects (rollback shape).
      $transaction: jest.fn((work: any) =>
        typeof work === 'function' ? work(prisma) : Promise.all(work),
      ),
    };
    supabase = {
      auth: {
        admin: {
          inviteUserByEmail: jest.fn(),
          createUser: undefined as unknown,
          deleteUser: jest.fn().mockResolvedValue({
            data: { user: null },
            error: null,
          }),
        },
      },
    };
    supabase.auth.admin.createUser = echoingCreationFixture(
      supabase.auth.admin.inviteUserByEmail,
    );
    const moduleRef = await Test.createTestingModule({
      providers: [
        MiscStaffImportWriteService,
        { provide: PrismaService, useValue: prisma },
        { provide: 'SUPABASE_CLIENT', useValue: supabase },
      ],
    }).compile();
    service = moduleRef.get(MiscStaffImportWriteService);
    prisma.profiles.findUnique.mockImplementation(
      ({ select }: { select?: { id?: boolean } }) =>
        select?.id ? null : { tenant_id: 't1', school_id: 's1' },
    );
  });

  describe('createProfile', () => {
    it('provisions the auth user and ignores client-supplied id/tenant_id', async () => {
      supabase.auth.admin.inviteUserByEmail.mockResolvedValue({
        data: { user: { id: 'real-id' } },
        error: null,
      });
      prisma.profiles.create.mockResolvedValue({
        id: 'real-id',
        tenant_id: 't1',
        full_name: 'A',
        email: 'a@b.c',
      });
      prisma.staff.create.mockResolvedValue({ id: 'staff-real-id-tag' });
      const result = await service.createProfile(
        'u1',
        Object.assign(new StaffImportProfileDto(), {
          id: 'attacker-id',
          tenant_id: 'other-tenant',
          full_name: 'A',
          email: 'a@b.c',
        }),
      );
      expect(result.id).toBe('real-id');
      expect(result.tenant_id).toBe('t1');
      expect(result.staff_id).toBe('staff-real-id-tag');
      // Feature 30 FR-013 (BP-GRANT-ISSUE-001): the role is only requested;
      // hiring grants no access.
      expect(result.requested_role).toBe('teacher');
      expect(result.access_granted).toBe(false);
      expect(result).not.toHaveProperty('role');
      // Unique insert uses only the server-provisioned id and caller tenant.
      expect(prisma.profiles.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            id: 'real-id',
            tenant_id: 't1',
            school_id: 's1',
            organization_id: 's1',
          }),
          select: { id: true, tenant_id: true, full_name: true, email: true },
        }),
      );
      expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: 't1', id: 's1' },
        select: { id: true },
      });
      expect(prisma.public_users.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            id: 'real-id',
            tenant_id: 't1',
            email: 'a@b.c',
          }),
        }),
      );
      expect(prisma.staff.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            user_id: 'real-id',
            profile_id: 'real-id',
            tenant_id: 't1',
          }),
        }),
      );
      // FR-013: hiring writes only the employment record, never a role row.
      expect(prisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('carries an explicitly validated canonical staff role as a request only (FR-013)', async () => {
      supabase.auth.admin.inviteUserByEmail.mockResolvedValue({
        data: { user: { id: 'cook-auth-tag' } },
        error: null,
      });
      prisma.profiles.create.mockResolvedValue({
        id: 'cook-auth-tag',
        tenant_id: 't1',
        full_name: 'Kitchen Operator',
        email: 'cook@example.test',
      });
      prisma.staff.create.mockResolvedValue({ id: 'cook-staff-tag' });

      const result = await service.createProfile(
        'u1',
        Object.assign(new StaffImportProfileDto(), {
          full_name: 'Kitchen Operator',
          email: 'cook@example.test',
          role: 'cook',
        }),
      );

      expect(result.requested_role).toBe('cook');
      expect(result.access_granted).toBe(false);
      expect(supabase.auth.admin.inviteUserByEmail).toHaveBeenCalledWith(
        'cook@example.test',
        expect.objectContaining({
          data: expect.objectContaining({ role: 'cook' }),
        }),
      );
      expect(prisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('compensates the auth invitation when the authoritative employment write fails', async () => {
      supabase.auth.admin.inviteUserByEmail.mockResolvedValue({
        data: { user: { id: 'role-failure-auth-tag' } },
        error: null,
      });
      prisma.profiles.create.mockResolvedValue({
        id: 'role-failure-auth-tag',
        tenant_id: 't1',
        full_name: 'Role Failure',
        email: 'failure@example.test',
      });
      // FR-013: the employment record is the last authoritative write; its
      // failure must roll back the provider invitation.
      prisma.staff.create.mockRejectedValue(new Error('staff-write-tag'));

      await expect(
        service.createProfile(
          'u1',
          Object.assign(new StaffImportProfileDto(), {
            full_name: 'Role Failure',
            email: 'failure@example.test',
          }),
        ),
      ).rejects.toBeInstanceOf(InternalServerErrorException);
      expect(supabase.auth.admin.deleteUser).toHaveBeenCalledWith(
        'role-failure-auth-tag',
      );
      expect(prisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('rejects a requested school that cannot be resolved in the caller tenant', async () => {
      prisma.organizations.findFirst.mockResolvedValue(null);

      await expect(
        service.createProfile(
          'u1',
          Object.assign(new StaffImportProfileDto(), {
            school_id: 'other-school',
            full_name: 'A',
            email: 'a@b.c',
          }),
        ),
      ).rejects.toThrow('Tenant has no organization defined');
      expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: 't1', id: 'other-school' },
        select: { id: true },
      });
      expect(supabase.auth.admin.inviteUserByEmail).not.toHaveBeenCalled();
    });

    it('rejects when email is missing', async () => {
      await expect(
        service.createProfile(
          'u1',
          Object.assign(new StaffImportProfileDto(), { full_name: 'A' }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects when auth provisioning fails', async () => {
      supabase.auth.admin.inviteUserByEmail.mockResolvedValue({
        data: { user: null },
        error: { message: 'boom', status: 400 },
      });
      await expect(
        service.createProfile(
          'u1',
          Object.assign(new StaffImportProfileDto(), {
            full_name: 'A',
            email: 'a@b.c',
          }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a malformed resolved auth response before writing a profile', async () => {
      supabase.auth.admin.inviteUserByEmail.mockResolvedValue({
        data: { user: { id: 'real-id' } },
        error: undefined,
      });

      // A malformed provider response proves nothing: the attempt stays
      // indeterminate (no receipt, no deletion) instead of a definite refusal.
      await expect(
        service.createProfile(
          'u1',
          Object.assign(new StaffImportProfileDto(), {
            full_name: 'A',
            email: 'a@b.c',
          }),
        ),
      ).rejects.toBeInstanceOf(BackendProvisioningPending);
      expect(supabase.auth.admin.deleteUser).not.toHaveBeenCalled();
      expect(prisma.profiles.create).not.toHaveBeenCalled();
    });

    it('rolls back the auth user when the profile write fails', async () => {
      supabase.auth.admin.inviteUserByEmail.mockResolvedValue({
        data: { user: { id: 'real-id' } },
        error: null,
      });
      prisma.profiles.create.mockRejectedValue(new Error('db down'));
      const result = service.createProfile(
        'u1',
        Object.assign(new StaffImportProfileDto(), {
          full_name: 'A',
          email: 'a@b.c',
        }),
      );
      await expect(result).rejects.toThrow(
        'Failed to create imported staff profile',
      );
      await expect(result).rejects.toBeInstanceOf(InternalServerErrorException);
      expect(supabase.auth.admin.deleteUser).toHaveBeenCalledWith('real-id');
    });

    it('does not expose the underlying database failure after compensation', async () => {
      supabase.auth.admin.inviteUserByEmail.mockResolvedValue({
        data: { user: { id: 'real-id' } },
        error: null,
      });
      prisma.profiles.create.mockRejectedValue(new Error('secret db detail'));

      await expect(
        service.createProfile(
          'u1',
          Object.assign(new StaffImportProfileDto(), {
            full_name: 'A',
            email: 'a@b.c',
          }),
        ),
      ).rejects.not.toThrow('secret db detail');
    });

    it('fails before inviting when the caller has no in-tenant organization', async () => {
      prisma.organizations.findFirst.mockResolvedValue(null);

      await expect(
        service.createProfile(
          'u1',
          Object.assign(new StaffImportProfileDto(), {
            full_name: 'A',
            email: 'a@b.c',
          }),
        ),
      ).rejects.toThrow('Tenant has no organization defined');
      expect(supabase.auth.admin.inviteUserByEmail).not.toHaveBeenCalled();
    });

    it('requires an explicit organization when the caller profile is unbound', async () => {
      prisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 't1',
        school_id: null,
      });

      await expect(
        service.createProfile(
          'u1',
          Object.assign(new StaffImportProfileDto(), {
            full_name: 'A',
            email: 'a@b.c',
          }),
        ),
      ).rejects.toThrow('Organization context is required');
      expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
      expect(supabase.auth.admin.inviteUserByEmail).not.toHaveBeenCalled();
    });

    it('does not hide a failed auth compensation after the profile write fails', async () => {
      supabase.auth.admin.inviteUserByEmail.mockResolvedValue({
        data: { user: { id: 'orphan-id' } },
        error: null,
      });
      prisma.profiles.create.mockRejectedValue(new Error('db down'));
      supabase.auth.admin.deleteUser.mockResolvedValue({
        data: { user: null },
        error: { message: 'auth cleanup denied' },
      });

      await expect(
        service.createProfile(
          'u1',
          Object.assign(new StaffImportProfileDto(), {
            full_name: 'A',
            email: 'a@b.c',
          }),
        ),
      ).rejects.toThrow(
        'Failed to create profile and auth rollback could not be confirmed',
      );
    });
  });

  describe('createStaffRecord', () => {
    it('uses the tenant-local calendar day when hireDate is omitted', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-08-21T21:30:00.000Z'));
      try {
        prisma.profiles.findFirst.mockResolvedValue({
          tenant_id: 't1',
          organization_id: 'org1',
          school_id: null,
        });
        prisma.organizations.findFirst.mockResolvedValue({ id: 'org1' });
        prisma.staff.findFirst.mockResolvedValue(null);
        prisma.staff.create.mockResolvedValue({ id: 'staff1' });

        await service.createStaffRecord(
          'admin-sub',
          SCOPE1,
          Object.assign(new StaffImportStaffRecordDto(), {
            profileId: 'profile-tag',
          }),
        );

        expect(prisma.tenants.findUnique).toHaveBeenCalledWith({
          where: { id: 't1' },
          select: { timezone: true },
        });
        expect(
          prisma.staff.create.mock.calls[0][0].data.hire_date.toISOString(),
        ).toBe('2026-08-22T00:00:00.000Z');
      } finally {
        jest.useRealTimers();
      }
    });

    it('stores an unknown date_of_birth as null, never a placeholder (INV-TRUTH-040)', async () => {
      prisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 't1',
        organization_id: 'org1',
        school_id: null,
      });
      prisma.organizations.findFirst.mockResolvedValue({ id: 'org1' });
      prisma.staff.findFirst.mockResolvedValue(null);
      prisma.staff.create.mockResolvedValue({ id: 'staff1' });

      await service.createStaffRecord(
        'admin-sub',
        SCOPE1,
        Object.assign(new StaffImportStaffRecordDto(), {
          profileId: 'profile-tag',
        }),
      );

      expect(prisma.staff.create).toHaveBeenCalledTimes(1);
      expect(
        prisma.staff.create.mock.calls[0][0].data.date_of_birth,
      ).toBeNull();
    });

    it('normalizes an explicit hireDate to its tenant-local calendar date', async () => {
      prisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 't1',
        organization_id: 'org1',
        school_id: null,
      });
      prisma.organizations.findFirst.mockResolvedValue({ id: 'org1' });
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff1' });
      prisma.staff.update.mockResolvedValue({ id: 'staff1' });

      await service.createStaffRecord(
        'admin-sub',
        SCOPE1,
        Object.assign(new StaffImportStaffRecordDto(), {
          profileId: 'profile-tag',
          hireDate: '2026-08-21T22:30:00.000Z',
        }),
      );

      expect(
        prisma.staff.update.mock.calls[0][0].data.hire_date.toISOString(),
      ).toBe('2026-08-22T00:00:00.000Z');
    });

    it('finalizes the staff row provisioned atomically by the profile step', async () => {
      prisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 't1',
        organization_id: 'org1',
        school_id: null,
      });
      prisma.organizations.findFirst.mockResolvedValue({ id: 'org1' });
      prisma.staff.findFirst.mockResolvedValue({ id: 'precreated-staff-tag' });
      prisma.staff.update.mockResolvedValue({
        id: 'precreated-staff-tag',
        user_id: 'profile-tag',
        profile_id: 'profile-tag',
      });

      const result = await service.createStaffRecord(
        'admin-sub',
        SCOPE1,
        Object.assign(new StaffImportStaffRecordDto(), {
          profileId: 'profile-tag',
          employeeNumber: 'EMP-TAG',
          specialization: 'Chemistry',
        }),
      );

      expect(result.id).toBe('precreated-staff-tag');
      expect(prisma.staff.create).not.toHaveBeenCalled();
      expect(prisma.staff.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'precreated-staff-tag',
            tenant_id: 't1',
            organization_id: 'org1',
          },
          data: expect.objectContaining({
            staff_number: 'EMP-TAG',
            designation: 'Chemistry',
          }),
        }),
      );
    });

    it('stamps user_id/profile_id from the import profileId, not the admin', async () => {
      prisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 't1',
        organization_id: 'org1',
        school_id: 'legacy-school',
      });
      prisma.organizations.findFirst.mockResolvedValue({ id: 'org1' });
      prisma.staff.create.mockResolvedValue({
        id: 'staff1',
        user_id: 'p1',
        profile_id: 'p1',
      });
      const out = await service.createStaffRecord(
        'admin-sub',
        SCOPE1,
        Object.assign(new StaffImportStaffRecordDto(), {
          profileId: 'p1',
          employeeNumber: 'EMP1',
          department: 'Science',
          qualification: 'BSc',
          hireDate: '2025-01-15',
        }),
      );
      expect(out).toEqual({ id: 'staff1', user_id: 'p1', profile_id: 'p1' });
      expect(prisma.profiles.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'p1',
          tenant_id: 't1',
          AND: [
            {
              OR: [
                { organization_id: { in: ['org1'] } },
                { organization_id: null, school_id: { in: ['org1'] } },
              ],
            },
          ],
        },
        select: { organization_id: true, school_id: true },
      });
      expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: 't1', id: 'org1' },
        select: { id: true },
      });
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

    it('falls back to the profile legacy school when organization_id is null', async () => {
      prisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 't1',
        organization_id: null,
        school_id: 'legacy-school',
      });
      prisma.organizations.findFirst.mockResolvedValue({ id: 'legacy-school' });
      prisma.staff.create.mockResolvedValue({ id: 'staff1' });

      await service.createStaffRecord(
        'admin-sub',
        SCOPE1,
        Object.assign(new StaffImportStaffRecordDto(), {
          profileId: 'p1',
        }),
      );

      expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: 't1', id: 'legacy-school' },
        select: { id: true },
      });
    });

    it('retries with a fresh generated number on a P2002 when none was supplied', async () => {
      prisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 't1',
        organization_id: 'org1',
        school_id: null,
      });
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
      const out = await service.createStaffRecord(
        'admin-sub',
        SCOPE1,
        Object.assign(new StaffImportStaffRecordDto(), {
          profileId: 'p1',
        }),
      );
      expect(out).toEqual({ id: 'staff2', user_id: 'p1', profile_id: 'p1' });
      expect(prisma.staff.create).toHaveBeenCalledTimes(2);
      const first = prisma.staff.create.mock.calls[0][0].data.staff_number;
      const second = prisma.staff.create.mock.calls[1][0].data.staff_number;
      expect(first).toMatch(/^STAFF-/);
      expect(second).toMatch(/^STAFF-/);
      expect(second).not.toBe(first);
    });

    it('does not retry a P2002 when the caller supplied an explicit number', async () => {
      prisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 't1',
        organization_id: 'org1',
        school_id: null,
      });
      prisma.organizations.findFirst.mockResolvedValue({ id: 'org1' });
      const p2002 = new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      });
      prisma.staff.create.mockRejectedValueOnce(p2002);
      await expect(
        service.createStaffRecord(
          'admin-sub',
          SCOPE1,
          Object.assign(new StaffImportStaffRecordDto(), {
            profileId: 'p1',
            employeeNumber: 'EMP1',
          }),
        ),
      ).rejects.toBe(p2002);
      expect(prisma.staff.create).toHaveBeenCalledTimes(1);
    });

    it('throws when the profile is not in the caller tenant (IDOR guard)', async () => {
      prisma.profiles.findFirst.mockResolvedValue(null);
      await expect(
        service.createStaffRecord(
          'admin-sub',
          SCOPE1,
          Object.assign(new StaffImportStaffRecordDto(), {
            profileId: 'p1',
          }),
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.staff.create).not.toHaveBeenCalled();
    });

    it('throws when the tenant has no organization', async () => {
      prisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 't1',
        organization_id: 'org1',
        school_id: null,
      });
      prisma.organizations.findFirst.mockResolvedValue(null);
      await expect(
        service.createStaffRecord(
          'admin-sub',
          SCOPE1,
          Object.assign(new StaffImportStaffRecordDto(), {
            profileId: 'p1',
          }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('never chooses an unordered organization for an unbound profile', async () => {
      prisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 't1',
        organization_id: null,
        school_id: null,
      });

      await expect(
        service.createStaffRecord(
          'admin-sub',
          SCOPE1,
          Object.assign(new StaffImportStaffRecordDto(), {
            profileId: 'p1',
          }),
        ),
      ).rejects.toThrow('Staff profile has no organization defined');
      expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
      expect(prisma.staff.create).not.toHaveBeenCalled();
    });
  });

  describe('assignClassTeacher', () => {
    // Grant-rewire review F4: tenant and scope come from SchoolCapabilityGuard.
    const SCOPE = { tenantWide: false, organizationIds: ['org1'] };
    it('resolves teacher + section in the granted school then stamps class_teacher_id', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff9' });
      prisma.class_sections.findFirst.mockResolvedValue({ id: 'sec9' });
      const out = await service.assignClassTeacher('t1', SCOPE, {
        classSectionId: 'section-current-tag',
        teacherId: 't9',
      });
      expect(out).toEqual({ id: 'sec9' });
      expect(prisma.class_sections.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'section-current-tag',
          tenant_id: 't1',
          is_active: true,
          OR: [
            { classes: { organization_id: { in: ['org1'] } } },
            { programs: { organization_id: { in: ['org1'] } } },
          ],
        },
        select: { id: true },
      });
      expect(prisma.class_sections.update).toHaveBeenCalledWith({
        where: { id: 'sec9' },
        data: { class_teacher_id: 'staff9' },
      });
    });

    it('throws when teacher not in tenant', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);
      await expect(
        service.assignClassTeacher('t1', SCOPE, {
          classSectionId: 'section-current-tag',
          teacherId: 't9',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('returns null when the class is not found', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff9' });
      prisma.class_sections.findFirst.mockResolvedValue(null);
      expect(
        await service.assignClassTeacher('t1', SCOPE, {
          classSectionId: 'section-missing-tag',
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
      const out = await service.assignHod('u1', SCOPE1, {
        departmentName: 'Math',
        hodId: 'h9',
      });
      expect(out).toEqual({ id: 'ha9' });
      expect(prisma.departments.update).toHaveBeenCalledWith({
        where: { id: 'dep9', tenant_id: 't1' },
        data: { head_of_department_id: 'staff9' },
        omit: { school_id: true },
      });
      expect(prisma.hod_assignments.updateMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          department_id: 'dep9',
          user_id: { not: 'h9' },
          OR: [{ end_date: null }, { end_date: { gte: expect.any(Date) } }],
        },
        data: { end_date: expect.any(Date) },
      });
      const endDate = prisma.hod_assignments.updateMany.mock.calls[0][0].data
        .end_date as Date;
      const startDate = prisma.hod_assignments.upsert.mock.calls[0][0].create
        .start_date as Date;
      expect(endDate.getTime()).toBeLessThan(startDate.getTime());
      expect(prisma.hod_assignments.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: { end_date: null, is_acting: false },
          create: expect.objectContaining({ is_acting: false }),
        }),
      );
    });

    it('batches the HOD pointer update and the upsert in one $transaction', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff9' });
      prisma.departments.findFirst.mockResolvedValue({ id: 'dep9' });
      prisma.hod_assignments.upsert.mockResolvedValue({ id: 'ha9' });
      await service.assignHod('u1', SCOPE1, {
        departmentName: 'Math',
        hodId: 'h9',
      });
      // Both writes must ride a single atomic $transaction — not two
      // sequential awaits where a failed upsert strands the new
      // head_of_department_id with no hod_assignments row.
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.$transaction.mock.calls[0][0]).toHaveLength(3);
    });

    it('fails the whole batch (rollback) when the upsert rejects mid-transaction', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff9' });
      prisma.departments.findFirst.mockResolvedValue({ id: 'dep9' });
      prisma.hod_assignments.upsert.mockRejectedValue(new Error('db down'));
      await expect(
        service.assignHod('u1', SCOPE1, {
          departmentName: 'Math',
          hodId: 'h9',
        }),
      ).rejects.toThrow('db down');
      // The department pointer write was issued INSIDE the failed transaction,
      // so Prisma rolls it back with the upsert — never as a standalone await.
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.departments.update).toHaveBeenCalledTimes(1);
    });

    it('throws when staff not in tenant', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);
      await expect(
        service.assignHod('u1', SCOPE1, {
          departmentName: 'Math',
          hodId: 'h9',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('returns null when the department is not found', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff9' });
      prisma.departments.findFirst.mockResolvedValue(null);
      expect(
        await service.assignHod('u1', SCOPE1, {
          departmentName: 'X',
          hodId: 'h9',
        }),
      ).toBeNull();
    });
  });
});
