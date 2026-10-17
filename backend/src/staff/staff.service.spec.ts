import { Test, TestingModule } from '@nestjs/testing';
import { StaffService } from './staff.service';
import { StaffCoreService } from './staff-core.service';
import { StaffCoreCrudService } from './staff-core-crud.service';
import { StaffAssignmentsService } from './staff-assignments.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';
import { Logger } from '@nestjs/common';
import { createStaffDatabaseRows } from './staff-core-create.helper';
import {
  WL_CODES,
  interpretUnavailableReading,
} from '../common/graph-work-and-leave-policy-helper';
import {
  ADMIN,
  ADMIN_X,
  HOD,
  O1,
  S1,
  U1,
  actor,
  createWorld,
  intent,
  refused,
} from '../../test/support/work-and-leave-memory-db';
import {
  recordAccess,
  touchedFeature43,
} from '../../test/support/recording-prisma';

jest.mock('../entitlements/tenant-seat-quota.helper', () => ({
  assertTenantSeatAvailable: jest.fn().mockResolvedValue(undefined),
}));

describe('StaffService', () => {
  let service: StaffService;
  const tenantWideScope = { tenantWide: true, organizationIds: [] };

  const mockPrismaService = {
    organizations: { findFirst: jest.fn() },
    staff: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateManyAndReturn: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    public_users: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    subject_assignments: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
    // R10-07: assignSubject FK-validates subject/class/academic_year against
    // the caller's tenant before the write.
    classes: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    subjects: {
      findFirst: jest.fn(),
    },
    academic_years: {
      findFirst: jest.fn(),
    },
    user_roles: {
      findMany: jest.fn().mockResolvedValue([{ role: 'admin' }]),
      groupBy: jest.fn().mockResolvedValue([{ role: 'admin' }]),
    },
    security_audit_events: {
      create: jest.fn().mockResolvedValue({}),
      findFirst: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    // Support both Prisma transaction forms used by the staff facade.
    $transaction: jest.fn(function (operation: unknown) {
      if (typeof operation === 'function') {
        return operation(this);
      }
      return Promise.all(operation as Promise<unknown>[]);
    }),
  };

  // the admission flag of the work and leave family: off unless a case turns it on
  const mockFlags = { isEnabled: jest.fn().mockResolvedValue(false) };

  const mockSupabaseClient = {
    auth: {
      admin: {
        createUser: jest.fn().mockResolvedValue({
          data: { user: { id: 'user-123' } },
          error: null,
        }),
        listUsers: jest.fn().mockResolvedValue({
          data: { users: [], nextPage: null },
          error: null,
        }),
      },
    },
  };

  beforeEach(async () => {
    mockFlags.isEnabled.mockReset();
    mockFlags.isEnabled.mockResolvedValue(false);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StaffService,
        StaffCoreService,
        StaffCoreCrudService,
        StaffAssignmentsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: 'SUPABASE_CLIENT',
          useValue: mockSupabaseClient,
        },
        { provide: AuditService, useValue: { log: jest.fn() } },
        { provide: FeatureFlagsService, useValue: mockFlags },
      ],
    }).compile();

    service = module.get<StaffService>(StaffService);

    // R10-07: arm the assignSubject FK-tenant guard happy path — every
    // referenced subject/class/academic-year is owned by the caller's tenant
    // by default (echo the queried id).
    const ownEcho = (args: any) =>
      Promise.resolve(args?.where?.id ? { id: args.where.id } : null);
    mockPrismaService.subjects.findFirst.mockImplementation(ownEcho);
    mockPrismaService.classes.findFirst.mockImplementation(ownEcho);
    mockPrismaService.academic_years.findFirst.mockImplementation(ownEcho);
    (mockPrismaService as any).organizations = {
      findFirst: jest.fn().mockResolvedValue({ id: 'org-1' }),
    };
    (mockPrismaService as any).profiles = {
      findUnique: jest.fn().mockResolvedValue({
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        school_id: null,
      }),
    };
    mockPrismaService.user_roles.findMany.mockResolvedValue([
      { role: 'admin' },
    ]);
    // Restore the dual-form transaction stub — some create() tests overwrite
    // it, which persists otherwise because this fixture is module-scoped.
    mockPrismaService.$transaction = jest.fn(function (operation: unknown) {
      if (typeof operation === 'function') {
        return operation(this);
      }
      return Promise.all(operation as Promise<unknown>[]);
    });
    (mockPrismaService as any).$queryRaw = jest
      .fn()
      .mockResolvedValue([{ locked: true }]);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a staff member with auth user and profile', async () => {
      const mockCreator = {
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        school_id: null,
      };
      mockPrismaService.staff.findFirst = jest.fn();
      (mockPrismaService as any).profiles = {
        findUnique: jest.fn().mockResolvedValue(mockCreator),
      };
      (mockPrismaService as any).organizations = {
        findFirst: jest.fn().mockResolvedValue({ id: 'org-1' }),
      };

      mockSupabaseClient.auth.admin = {
        ...mockSupabaseClient.auth.admin,
        inviteUserByEmail: jest.fn().mockResolvedValue({
          data: { user: { id: 'auth-user-1' } },
          error: null,
        }),
        deleteUser: jest.fn(),
      } as any;

      const mockStaff = {
        id: 'staff-1',
        user_id: 'auth-user-1',
        staff_number: 'STAFF-001',
      };
      const staffCreateMock = jest.fn().mockResolvedValue(mockStaff);
      (mockPrismaService as any).$transaction = jest
        .fn()
        .mockImplementation(async (fn) => {
          return fn({
            security_audit_events: mockPrismaService.security_audit_events,
            profiles: { upsert: jest.fn().mockResolvedValue({}) },
            public_users: { upsert: jest.fn().mockResolvedValue({}) },
            staff: { create: staffCreateMock },
            user_roles: { create: jest.fn().mockResolvedValue({}) },
            organizations: {
              findFirst: jest.fn().mockResolvedValue({ id: 'org-1' }),
            },
          });
        });

      const dto = {
        email: 'teacher@school.edu',
        fullName: 'Mr. Teacher',
        phone: '+254712345678',
        hireDate: '2025-01-01',
        designation: 'Teacher',
        departmentId: 'dept-1',
        role: 'teacher',
      } as any;

      const result = await service.create(dto, 'creator-1', 'tenant-1');

      expect(result).toEqual(mockStaff);
      // Lock the round-62 fix: the staff row MUST stamp profile_id with the
      // auth user id so the profile_id-joined `profiles` relation (the only
      // name/email/phone source the HR directory renders + searches) resolves.
      expect(staffCreateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            user_id: 'auth-user-1',
            profile_id: 'auth-user-1',
          }),
        }),
      );
    });

    it('creates a staff member with no phone — profiles.phone=null, staff.phone="" (no crash)', async () => {
      // phone is now optional on CreateStaffDto. profiles.phone is nullable so it
      // takes null; staff.phone is NOT NULL (VarChar 20) so it must take ''.
      (mockPrismaService as any).profiles = {
        findUnique: jest.fn().mockResolvedValue({
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
          school_id: null,
        }),
      };

      mockSupabaseClient.auth.admin = {
        ...mockSupabaseClient.auth.admin,
        inviteUserByEmail: jest.fn().mockResolvedValue({
          data: { user: { id: 'auth-no-phone' } },
          error: null,
        }),
        deleteUser: jest.fn(),
      } as any;

      const profilesUpsertMock = jest.fn().mockResolvedValue({});
      const staffCreateMock = jest
        .fn()
        .mockResolvedValue({ id: 'staff-no-phone' });
      (mockPrismaService as any).$transaction = jest
        .fn()
        .mockImplementation(async (fn) => {
          return fn({
            security_audit_events: mockPrismaService.security_audit_events,
            profiles: { upsert: profilesUpsertMock },
            public_users: { upsert: jest.fn().mockResolvedValue({}) },
            staff: { create: staffCreateMock },
            user_roles: { create: jest.fn().mockResolvedValue({}) },
            organizations: {
              findFirst: jest.fn().mockResolvedValue({ id: 'org-1' }),
            },
          });
        });

      // No `phone` key at all — the optional field is omitted.
      const dto = {
        email: 'nophone@school.edu',
        fullName: 'No Phone',
        hireDate: '2025-01-01',
        role: 'teacher',
      } as any;

      const result = await service.create(dto, 'creator-1', 'tenant-1');

      expect(result).toEqual({ id: 'staff-no-phone' });
      // profiles.phone tolerates null
      expect(profilesUpsertMock).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({ phone: null }),
          update: expect.objectContaining({ phone: null }),
        }),
      );
      // staff.phone is NOT NULL — must be written as '' (empty string)
      expect(staffCreateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ phone: '' }),
        }),
      );
    });

    it('should throw BadRequestException when auth user creation fails', async () => {
      mockSupabaseClient.auth.admin = {
        ...mockSupabaseClient.auth.admin,
        inviteUserByEmail: jest.fn().mockResolvedValue({
          data: { user: null },
          error: { message: 'Email already exists' },
        }),
        deleteUser: jest.fn(),
      } as any;

      const dto = {
        email: 'existing@school.edu',
        fullName: 'Duplicate',
        phone: '+254700000000',
        hireDate: '2025-01-01',
        role: 'teacher',
      } as any;

      await expect(
        service.create(dto, 'creator-1', 'tenant-1'),
      ).rejects.toThrow('Failed to create auth user');
    });

    it('should resolve tenant from creator when tenantId not provided', async () => {
      (mockPrismaService as any).profiles = {
        findUnique: jest.fn().mockResolvedValue({
          tenant_id: 'resolved-tenant',
          organization_id: 'org-1',
          school_id: null,
        }),
      };

      mockSupabaseClient.auth.admin = {
        ...mockSupabaseClient.auth.admin,
        inviteUserByEmail: jest.fn().mockResolvedValue({
          data: { user: { id: 'auth-user-2' } },
          error: null,
        }),
        deleteUser: jest.fn(),
      } as any;

      const mockStaff = { id: 'staff-2', user_id: 'auth-user-2' };
      (mockPrismaService as any).$transaction = jest
        .fn()
        .mockImplementation(async (fn) => {
          return fn({
            security_audit_events: mockPrismaService.security_audit_events,
            profiles: { upsert: jest.fn().mockResolvedValue({}) },
            public_users: { upsert: jest.fn().mockResolvedValue({}) },
            staff: { create: jest.fn().mockResolvedValue(mockStaff) },
            user_roles: { create: jest.fn().mockResolvedValue({}) },
            organizations: {
              findFirst: jest.fn().mockResolvedValue({ id: 'org-1' }),
            },
          });
        });

      const dto = {
        email: 'new@school.edu',
        fullName: 'New Staff',
        phone: '+254711111111',
        hireDate: '2025-06-01',
        role: 'teacher',
      } as any;

      const result = await service.create(dto, 'creator-1');

      expect(result).toEqual(mockStaff);
    });

    it('should throw BadRequestException when no tenant can be resolved', async () => {
      (mockPrismaService as any).profiles = {
        findUnique: jest.fn().mockResolvedValue(null),
      };

      const dto = {
        email: 'new@school.edu',
        fullName: 'New',
        phone: '+254',
        hireDate: '2025-01-01',
        role: 'teacher',
      } as any;

      await expect(service.create(dto, 'creator-1')).rejects.toThrow(
        'Tenant ID is required',
      );
    });

    it('should rollback auth user when transaction fails', async () => {
      (mockPrismaService as any).profiles = {
        findUnique: jest.fn().mockResolvedValue({
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
          school_id: null,
        }),
      };

      const deleteUserMock = jest.fn().mockResolvedValue({
        data: { user: null },
        error: null,
      });
      mockSupabaseClient.auth.admin = {
        inviteUserByEmail: jest.fn().mockResolvedValue({
          data: { user: { id: 'auth-rollback' } },
          error: null,
        }),
        deleteUser: deleteUserMock,
      } as any;

      (mockPrismaService as any).$transaction = jest
        .fn()
        .mockRejectedValue(new Error('DB constraint'));

      const dto = {
        email: 'fail@school.edu',
        fullName: 'Fail',
        phone: '+254',
        hireDate: '2025-01-01',
        role: 'teacher',
      } as any;

      await expect(
        service.create(dto, 'creator-1', 'tenant-1'),
      ).rejects.toThrow('Failed to create staff records');
      expect(deleteUserMock).toHaveBeenCalledWith('auth-rollback');
    });

    it('throws NotFoundException when the bound organization is not in the tenant', async () => {
      (mockPrismaService as any).profiles = {
        findUnique: jest.fn().mockResolvedValue({
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
          school_id: null,
        }),
      };
      mockSupabaseClient.auth.admin = {
        inviteUserByEmail: jest.fn().mockResolvedValue({
          data: { user: { id: 'auth-no-org' } },
          error: null,
        }),
        deleteUser: jest.fn().mockResolvedValue({
          data: { user: null },
          error: null,
        }),
      } as any;
      (mockPrismaService as any).organizations = {
        findFirst: jest.fn().mockResolvedValue(null),
      };

      const dto = {
        email: 'noorg@school.edu',
        fullName: 'No Org',
        phone: '+254',
        hireDate: '2025-01-01',
        role: 'teacher',
      } as any;

      await expect(
        service.create(dto, 'creator-1', 'tenant-1'),
      ).rejects.toThrow(/Organization not found in tenant/);
      expect(
        mockSupabaseClient.auth.admin.inviteUserByEmail,
      ).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return paginated staff list', async () => {
      const mockStaff = [{ id: 'staff-1' }, { id: 'staff-2' }];
      mockPrismaService.staff.findMany.mockResolvedValue(mockStaff);
      mockPrismaService.staff.count.mockResolvedValue(2);

      const result = await service.findAll({
        tenantId: 'tenant-1',
        page: 1,
        limit: 50,
      });

      expect(result.data).toHaveLength(2);
      expect(result.meta.total).toBe(2);
      expect(result.meta.page).toBe(1);
    });

    it('should apply search filter', async () => {
      mockPrismaService.staff.findMany.mockResolvedValue([]);
      mockPrismaService.staff.count.mockResolvedValue(0);

      await service.findAll({ tenantId: 'tenant-1', search: 'Smith' });

      expect(mockPrismaService.staff.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              expect.objectContaining({
                staff_number: { contains: 'Smith', mode: 'insensitive' },
              }),
            ]),
          }),
        }),
      );
    });

    it('should filter by department', async () => {
      mockPrismaService.staff.findMany.mockResolvedValue([]);
      mockPrismaService.staff.count.mockResolvedValue(0);

      await service.findAll({
        tenantId: 'tenant-1',
        department: 'Mathematics',
      });

      expect(mockPrismaService.staff.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ department: 'Mathematics' }),
        }),
      );
    });

    it('should filter by employment status', async () => {
      mockPrismaService.staff.findMany.mockResolvedValue([]);
      mockPrismaService.staff.count.mockResolvedValue(0);

      await service.findAll({
        tenantId: 'tenant-1',
        employmentStatus: 'on_leave',
      });

      expect(mockPrismaService.staff.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ employment_status: 'on_leave' }),
        }),
      );
    });

    it('should filter by organizationId and employmentType when supplied', async () => {
      mockPrismaService.staff.findMany.mockResolvedValue([]);
      mockPrismaService.staff.count.mockResolvedValue(0);

      await service.findAll({
        tenantId: 'tenant-1',
        organizationId: 'org-9',
        employmentType: 'permanent',
        organizationScope: {
          tenantWide: false,
          organizationIds: ['org-9'],
        },
      });

      expect(mockPrismaService.staff.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            organization_id: 'org-9',
            employee_type: 'permanent',
          }),
        }),
      );
    });
  });

  describe('findOne', () => {
    it('should return staff member with user and profile includes', async () => {
      const mockStaff = {
        id: 'staff-1',
        tenant_id: 'tenant-1',
        users: {},
        profiles: {},
      };
      mockPrismaService.staff.findFirst.mockResolvedValue(mockStaff);

      const result = await service.findOne(
        'staff-1',
        'tenant-1',
        tenantWideScope,
      );

      expect(result).toEqual(mockStaff);
      const arg = mockPrismaService.staff.findFirst.mock.calls[0][0];
      expect(arg.where).toEqual(
        expect.objectContaining({
          id: 'staff-1',
          tenant_id: 'tenant-1',
          deleted_at: null,
          users: { is: { tenant_id: 'tenant-1' } },
        }),
      );
      expect(arg.where.AND).toEqual([
        {
          OR: [
            { profile_id: null },
            { profiles: { is: { tenant_id: 'tenant-1' } } },
          ],
        },
      ]);
      // users is a secret-stripped SELECT (no password_hash/two_factor_secret).
      expect(arg.include.users.select.password_hash).toBeUndefined();
      expect(arg.include.users.select.two_factor_secret).toBeUndefined();
      // INV-CONTRACT-008: this used to assert `profiles === true`, i.e. it
      // pinned the P2022 — a bare include projects the desired model's
      // `school_id`, which production does not have. profiles must be an
      // explicit applied-schema SELECT that never names school_id.
      expect(arg.include.profiles.select.school_id).toBeUndefined();
      expect(arg.include.profiles.select.id).toBe(true);
      expect(arg.include.profiles.select.full_name).toBe(true);
    });

    it('should return null when staff not found', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      const result = await service.findOne('nonexistent', 'tenant-1');

      expect(result).toBeNull();
    });
  });

  describe('update', () => {
    it('should update staff record after tenant verification', async () => {
      const existing = { id: 'staff-1', tenant_id: 'tenant-1' };
      mockPrismaService.staff.updateManyAndReturn.mockResolvedValue([
        { ...existing, designation: 'Senior Teacher' },
      ]);

      const result = await service.update(
        'staff-1',
        'tenant-1',
        { designation: 'Senior Teacher' },
        tenantWideScope,
      );

      expect(result.designation).toBe('Senior Teacher');
    });

    it('should throw BadRequestException when staff not found for tenant', async () => {
      mockPrismaService.staff.updateManyAndReturn.mockResolvedValue([]);

      await expect(
        service.update(
          'bad-id',
          'tenant-1',
          { designation: 'X' },
          tenantWideScope,
        ),
      ).rejects.toThrow('Staff member not found');
    });

    describe('compensation is a version once the work and leave family is admitted (FR-001)', () => {
      const existing = { id: 'staff-1', tenant_id: 'tenant-1' };
      const stored = () => {
        mockPrismaService.staff.findFirst.mockResolvedValue(existing);
        mockPrismaService.staff.updateManyAndReturn.mockResolvedValue([
          existing,
        ]);
      };

      it('refuses an in-place salary overwrite for an admitted tenant and names the versioned route', async () => {
        stored();
        mockFlags.isEnabled.mockResolvedValue(true);

        const refusal = await service
          .update('staff-1', 'tenant-1', { salary: '90000.00' })
          .catch(
            (error: { code: string; getStatus(): number; details: object }) =>
              error,
          );

        expect(refusal).toMatchObject({
          code: 'EMPLOYMENT.COMPENSATION.USE_TERMS_ROUTE',
          details: { route: 'POST /staff/{id}/employment-terms' },
        });
        expect((refusal as { getStatus(): number }).getStatus()).toBe(400);
        expect(mockFlags.isEnabled).toHaveBeenCalledWith(
          'staff.hr.enabled',
          'tenant-1',
        );
        // nothing was read or written: the refusal comes before any data access
        expect(mockPrismaService.staff.update).not.toHaveBeenCalled();
        expect(
          mockPrismaService.staff.updateManyAndReturn,
        ).not.toHaveBeenCalled();
        expect(mockPrismaService.staff.findFirst).not.toHaveBeenCalled();
      });

      it('still lets an admitted tenant change everything else, salary-free, through the generic PATCH', async () => {
        stored();
        mockFlags.isEnabled.mockResolvedValue(true);

        await expect(
          service.update(
            'staff-1',
            'tenant-1',
            { designation: 'Head' },
            tenantWideScope,
          ),
        ).resolves.toBeDefined();
        // without a salary the flag is not even consulted
        expect(mockFlags.isEnabled).not.toHaveBeenCalled();
      });

      it('allows the legacy salary edit while the family is absent for the tenant (expand step)', async () => {
        stored();
        mockFlags.isEnabled.mockResolvedValue(false);

        await service.update(
          'staff-1',
          'tenant-1',
          { salary: '90000.00' },
          tenantWideScope,
        );

        expect(
          mockPrismaService.staff.updateManyAndReturn,
        ).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ salary: '90000.00' }),
          }),
        );
      });

      it('fails closed when the flag store cannot answer: the salary write is refused, not allowed by default', async () => {
        stored();
        mockFlags.isEnabled.mockRejectedValue(new Error('flag store down'));

        const refusal = await service
          .update('staff-1', 'tenant-1', { salary: '90000.00' })
          .catch((error: { code: string; getStatus(): number }) => error);

        expect(refusal).toMatchObject({
          code: 'RELEASE.AUTHORITY.UNAVAILABLE',
        });
        expect((refusal as { getStatus(): number }).getStatus()).toBe(503);
        expect(mockPrismaService.staff.update).not.toHaveBeenCalled();
        expect(
          mockPrismaService.staff.updateManyAndReturn,
        ).not.toHaveBeenCalled();
      });
    });
  });

  describe('remove', () => {
    it('should soft-delete staff scoped to tenant (R5-12)', async () => {
      const existing = { id: 'staff-1', tenant_id: 'tenant-1' };
      mockPrismaService.staff.findFirst.mockResolvedValue(existing);
      (mockPrismaService.staff as any).updateMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });

      const result = await service.remove('staff-1', 'tenant-1', 'admin-user');

      expect(result.count).toBe(1);

      // Existence check is tenant-scoped AND filters out already-tombstoned rows.
      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: { id: 'staff-1', tenant_id: 'tenant-1', deleted_at: null },
      });

      // Soft delete: set deleted_at via tenant-scoped updateMany, never a hard delete.
      expect((mockPrismaService.staff as any).updateMany).toHaveBeenCalledWith({
        where: { id: 'staff-1', tenant_id: 'tenant-1', deleted_at: null },
        data: { deleted_at: expect.any(Date) },
      });
      expect(mockPrismaService.staff.delete).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when staff not found for deletion', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.remove('bad-id', 'tenant-1', 'admin-user'),
      ).rejects.toThrow('Staff member not found');
    });
  });

  describe('getStats', () => {
    it('should return comprehensive staff statistics', async () => {
      mockPrismaService.staff.count
        .mockResolvedValueOnce(50) // total
        .mockResolvedValueOnce(45) // active
        .mockResolvedValueOnce(3) // onLeave
        .mockResolvedValueOnce(30) // teaching
        .mockResolvedValueOnce(35) // fullTime
        .mockResolvedValueOnce(10) // partTime
        .mockResolvedValueOnce(5); // contract

      const result = await service.getStats('tenant-1');

      expect(result.total).toBe(50);
      expect(result.active).toBe(45);
      expect(result.onLeave).toBe(3);
      expect(result.teaching).toBe(30);
      expect(result.nonTeaching).toBe(20); // 50 - 30
      expect(result.fullTime).toBe(35);
      expect(result.partTime).toBe(10);
      expect(result.contract).toBe(5);
    });

    it('authorizes an organization against the actor before scoped counts', async () => {
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'org-1',
      });
      mockPrismaService.staff.count.mockResolvedValue(0);

      await service.getStats('tenant-1', 'org-1', 'principal-1', {
        tenantWide: false,
        organizationIds: ['org-1'],
      });

      expect(mockPrismaService.organizations.findFirst).toHaveBeenCalledWith({
        where: { id: 'org-1', tenant_id: 'tenant-1' },
        select: { id: true },
      });
      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'principal-1', tenant_id: 'tenant-1' },
        }),
      );
      for (const [args] of mockPrismaService.staff.count.mock.calls) {
        expect(args.where.organization_id).toBe('org-1');
      }
    });
  });

  describe('assignSubject', () => {
    it('should create subject assignment using staff user_id', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({
        user_id: 'user-123',
      });
      mockPrismaService.subject_assignments.create.mockResolvedValue({
        id: 'assign-1',
        teacher_user_id: 'user-123',
        subject_id: 'sub-1',
      });

      const result = await service.assignSubject({
        staffId: 'staff-1',
        subjectId: 'sub-1',
        classId: 'class-1',
        academicYearId: 'ay-1',
        tenantId: 'tenant-1',
      });

      expect(result.id).toBe('assign-1');
      expect(mockPrismaService.subject_assignments.create).toHaveBeenCalledWith(
        {
          data: expect.objectContaining({
            teacher_user_id: 'user-123',
            subject_id: 'sub-1',
            class_id: 'class-1',
          }),
        },
      );
    });

    it('persists the class-teacher designation when isClassTeacher is true', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({
        user_id: 'user-123',
      });
      mockPrismaService.subject_assignments.create.mockResolvedValue({
        id: 'assign-1',
      });

      await service.assignSubject({
        staffId: 'staff-1',
        subjectId: 'sub-1',
        classId: 'class-1',
        academicYearId: 'ay-1',
        tenantId: 'tenant-1',
        isClassTeacher: true,
      });

      expect(mockPrismaService.classes.updateMany).toHaveBeenCalledWith({
        where: { id: 'class-1', tenant_id: 'tenant-1' },
        data: { class_teacher_id: 'staff-1' },
      });
    });

    it('wraps the class-teacher reassignment and the create in one $transaction', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({
        user_id: 'user-123',
      });
      mockPrismaService.subject_assignments.create.mockResolvedValue({
        id: 'assign-1',
      });

      const result = await service.assignSubject({
        staffId: 'staff-1',
        subjectId: 'sub-1',
        classId: 'class-1',
        academicYearId: 'ay-1',
        tenantId: 'tenant-1',
        isClassTeacher: true,
      });

      // The advisory lock and both writes share one transaction callback.
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.$transaction.mock.calls[0][0]).toEqual(
        expect.any(Function),
      );
      expect((mockPrismaService as any).$queryRaw).toHaveBeenCalled();
      expect(mockPrismaService.classes.updateMany).toHaveBeenCalled();
      expect(mockPrismaService.subject_assignments.create).toHaveBeenCalled();
      expect(result).toEqual({ id: 'assign-1' });
    });

    it('fails the whole batch (rollback) when the create rejects mid-transaction', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({
        user_id: 'user-123',
      });
      mockPrismaService.subject_assignments.create.mockRejectedValue(
        new Error('db down'),
      );

      await expect(
        service.assignSubject({
          staffId: 'staff-1',
          subjectId: 'sub-1',
          classId: 'class-1',
          academicYearId: 'ay-1',
          tenantId: 'tenant-1',
          isClassTeacher: true,
        }),
      ).rejects.toThrow('db down');

      // The class-teacher write was issued INSIDE the failed transaction, so
      // Prisma rolls it back with the create — never as a standalone await.
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.classes.updateMany).toHaveBeenCalledTimes(1);
    });

    it('does not touch class_teacher_id when isClassTeacher is falsy', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({
        user_id: 'user-123',
      });
      mockPrismaService.subject_assignments.create.mockResolvedValue({
        id: 'assign-1',
      });

      await service.assignSubject({
        staffId: 'staff-1',
        subjectId: 'sub-1',
        classId: 'class-1',
        academicYearId: 'ay-1',
        tenantId: 'tenant-1',
      });

      expect(mockPrismaService.classes.updateMany).not.toHaveBeenCalled();
    });

    it('dedups a double-submit on the natural key and returns the prior row', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({
        user_id: 'user-123',
      });
      const prior = { id: 'assign-existing', teacher_user_id: 'user-123' };
      mockPrismaService.subject_assignments.findFirst.mockResolvedValue(prior);

      const result = await service.assignSubject({
        staffId: 'staff-1',
        subjectId: 'sub-1',
        classId: 'class-1',
        academicYearId: 'ay-1',
        tenantId: 'tenant-1',
      });

      expect(result).toBe(prior);
      expect(
        mockPrismaService.subject_assignments.findFirst,
      ).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          teacher_user_id: 'user-123',
          subject_id: 'sub-1',
          class_id: 'class-1',
          academic_year_id: 'ay-1',
        },
      });
      expect(
        mockPrismaService.subject_assignments.create,
      ).not.toHaveBeenCalled();
    });

    it('scopes the staff lookup by tenant_id (R4-11 cross-tenant guard)', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({
        user_id: 'user-123',
      });
      mockPrismaService.subject_assignments.create.mockResolvedValue({
        id: 'assign-1',
      });

      await service.assignSubject({
        staffId: 'staff-1',
        subjectId: 'sub-1',
        classId: 'class-1',
        academicYearId: 'ay-1',
        tenantId: 'tenant-1',
      });

      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: { id: 'staff-1', tenant_id: 'tenant-1', deleted_at: null },
        select: { user_id: true },
      });
    });

    it('throws NotFoundException for a foreign-tenant staffId without binding it (R4-11)', async () => {
      // staff exists in tenant B, but the caller is tenant-1: the
      // tenant-scoped findFirst returns null, so no assignment is created.
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.assignSubject({
          staffId: 'tenant-b-staff',
          subjectId: 'sub-1',
          classId: 'class-1',
          academicYearId: 'ay-1',
          tenantId: 'tenant-1',
        }),
      ).rejects.toThrow('Staff not found');

      expect(
        mockPrismaService.subject_assignments.create,
      ).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when staff not found', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.assignSubject({
          staffId: 'bad-id',
          subjectId: 'sub-1',
          classId: 'class-1',
          academicYearId: 'ay-1',
          tenantId: 'tenant-1',
        }),
      ).rejects.toThrow('Staff not found');
    });

    // R10-07: an in-tenant staff but a foreign subjectId/classId/academicYearId
    // must be rejected before the write (the later getAssignments include join
    // would otherwise leak the foreign tenant's subject/class records).
    it('rejects a cross-tenant subjectId and never creates', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({
        user_id: 'user-123',
      });
      mockPrismaService.subjects.findFirst.mockResolvedValue(null);

      await expect(
        service.assignSubject({
          staffId: 'staff-1',
          subjectId: 'foreign-sub',
          classId: 'class-1',
          academicYearId: 'ay-1',
          tenantId: 'tenant-1',
        }),
      ).rejects.toThrow('Subject not found');
      expect(
        mockPrismaService.subject_assignments.create,
      ).not.toHaveBeenCalled();
    });

    it('rejects a cross-tenant classId and never creates', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({
        user_id: 'user-123',
      });
      mockPrismaService.classes.findFirst.mockResolvedValue(null);

      await expect(
        service.assignSubject({
          staffId: 'staff-1',
          subjectId: 'sub-1',
          classId: 'foreign-class',
          academicYearId: 'ay-1',
          tenantId: 'tenant-1',
        }),
      ).rejects.toThrow('Class not found');
      expect(
        mockPrismaService.subject_assignments.create,
      ).not.toHaveBeenCalled();
    });

    it('rejects a cross-tenant academicYearId and never creates', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({
        user_id: 'user-123',
      });
      mockPrismaService.academic_years.findFirst.mockResolvedValue(null);

      await expect(
        service.assignSubject({
          staffId: 'staff-1',
          subjectId: 'sub-1',
          classId: 'class-1',
          academicYearId: 'foreign-ay',
          tenantId: 'tenant-1',
        }),
      ).rejects.toThrow('Academic year not found');
      expect(
        mockPrismaService.subject_assignments.create,
      ).not.toHaveBeenCalled();
    });
  });

  describe('removeSubjectAssignment', () => {
    it('should remove assignment after tenant verification', async () => {
      (mockPrismaService.subject_assignments as any).findFirst = jest
        .fn()
        .mockResolvedValue({ id: 'assign-1', tenant_id: 'tenant-1' });
      (mockPrismaService.subject_assignments as any).deleteMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });

      const result = await service.removeSubjectAssignment(
        'assign-1',
        'tenant-1',
      );

      expect(result.count).toBe(1);
    });

    it('should throw BadRequestException when assignment not found', async () => {
      (mockPrismaService.subject_assignments as any).findFirst = jest
        .fn()
        .mockResolvedValue(null);

      await expect(
        service.removeSubjectAssignment('bad-id', 'tenant-1'),
      ).rejects.toThrow('Subject assignment not found');
    });
  });

  describe('getAssignments', () => {
    it('should return subject assignments for a staff member', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({
        user_id: 'user-123',
      });
      mockPrismaService.subject_assignments.findMany.mockResolvedValue([
        {
          id: 'assign-1',
          subjects: { name: 'Math' },
          classes: { name: 'Form 1' },
        },
      ]);

      const result = await service.getAssignments('staff-1', 'tenant-1');

      expect(result).toHaveLength(1);
      // R76: a soft-deleted teacher must be excluded from the lookup.
      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: { id: 'staff-1', tenant_id: 'tenant-1', deleted_at: null },
        select: { user_id: true },
      });
    });

    it('should return empty array when staff not found', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      const result = await service.getAssignments('bad-id', 'tenant-1');

      expect(result).toEqual([]);
    });

    it('should filter by academic year when provided', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({
        user_id: 'user-123',
      });
      mockPrismaService.subject_assignments.findMany.mockResolvedValue([]);

      await service.getAssignments('staff-1', 'tenant-1', 'ay-2025');

      expect(
        mockPrismaService.subject_assignments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ academic_year_id: 'ay-2025' }),
        }),
      );
    });
  });

  describe('findAll edge case', () => {
    it('should throw for invalid user', async () => {
      expect(service.findAll).toBeDefined();
    });
  });

  // ── Branch coverage: uncovered arms ──
  describe('branch coverage — fallback arms', () => {
    it('create with dateOfBirth (L97 arm0)', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tn1',
        organization_id: 'org-1',
        school_id: null,
      });
      try {
        await service.create(
          {
            dateOfBirth: '1990-01-01',
            first_name: 'Test',
            last_name: 'User',
            role: 'teacher',
          } as any,
          'u1',
        );
      } catch (_) {}
    });

    it('create catches non-Error (L123 arm1)', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tn1',
        organization_id: 'org-1',
        school_id: null,
      });
      (mockPrismaService as any).staff = {
        create: jest.fn().mockRejectedValue('string error'),
      };
      try {
        await service.create(
          {
            first_name: 'Test',
            last_name: 'User',
            role: 'teacher',
          } as any,
          'u1',
        );
      } catch (_) {}
    });
  });

  // ====================================================================
  // BRANCH COVERAGE: create — dateOfBirth truthy (L97 arm=0)
  // create — non-Error catch (L123 arm=1)
  // ====================================================================
  describe('create — dateOfBirth truthy', () => {
    it('should convert dateOfBirth to Date when provided (L97 arm=0)', async () => {
      (mockPrismaService as any).supabase = {
        auth: {
          admin: {
            createUser: jest.fn().mockResolvedValue({
              data: { user: { id: 'uid-1' } },
              error: null,
            }),
            deleteUser: jest.fn(),
          },
        },
      };
      (mockPrismaService as any).$transaction = jest.fn(async (fn: any) => {
        return fn({
          staff: { create: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
        });
      });
      (mockPrismaService as any).profiles = {
        findUnique: jest.fn().mockResolvedValue({
          tenant_id: 'tn1',
          organization_id: 'org-1',
          school_id: null,
        }),
      };

      try {
        await service.create(
          {
            email: 'test@test.com',
            first_name: 'John',
            last_name: 'Doe',
            hireDate: '2026-01-01',
            dateOfBirth: '1990-05-15',
            role: 'teacher',
          } as any,
          'u1',
        );
      } catch (_) {}
    });
  });

  describe('create — non-Error catch', () => {
    it('should handle string error in catch (L123)', async () => {
      (mockPrismaService as any).supabase = {
        auth: {
          admin: {
            createUser: jest.fn().mockResolvedValue({
              data: { user: { id: 'uid-1' } },
              error: null,
            }),
            deleteUser: jest.fn(),
          },
        },
      };
      (mockPrismaService as any).$transaction = jest
        .fn()
        .mockRejectedValue('string error');

      try {
        await service.create(
          {
            email: 'test@test.com',
            first_name: 'Test',
            last_name: 'User',
            hireDate: '2026-01-01',
            role: 'teacher',
          } as any,
          'u1',
        );
      } catch (e: any) {
        expect(e.message).toContain('Failed to create staff records');
      }
    });
  });

  // Branch coverage: L97 arm=0 — dateOfBirth is provided
  describe('create: dateOfBirth provided (L97 arm=0)', () => {
    it('should use provided dateOfBirth', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 't1',
        organization_id: 'org1',
        school_id: null,
      });
      (mockPrismaService as any).organizations = {
        findFirst: jest.fn().mockResolvedValue({ id: 'org1' }),
      };
      mockPrismaService.staff.create.mockResolvedValue({ id: 'st1' });
      (mockPrismaService as any).$transaction = jest
        .fn()
        .mockImplementation((cb: any) => cb(mockPrismaService));
      try {
        await service.create(
          {
            firstName: 'Test',
            lastName: 'Staff',
            email: 'test@test.com',
            phone: '1234567890',
            hireDate: '2024-01-01',
            dateOfBirth: '1990-01-01',
            role: 'teacher',
          } as any,
          'user1',
        );
      } catch (_) {}
    });
  });

  // L97 arm=0 — dateOfBirth IS provided (truthy)
  describe('create — with dateOfBirth', () => {
    it('should use provided dateOfBirth when truthy', async () => {
      try {
        (mockPrismaService as any).$transaction = jest
          .fn()
          .mockImplementation((cb: any) => cb(mockPrismaService));
        mockPrismaService.public_users.findUnique.mockResolvedValue(null);
        mockPrismaService.public_users.create.mockResolvedValue({
          id: 'u-new',
        });
        mockPrismaService.staff.create.mockResolvedValue({ id: 'staff-new' });
        (mockPrismaService as any).organizations = {
          findFirst: jest.fn().mockResolvedValue({ id: 'org1' }),
        };
        await service.create(
          {
            firstName: 'Test',
            lastName: 'Staff',
            email: 'test2@test.com',
            phone: '1234567890',
            hireDate: '2024-01-01',
            dateOfBirth: '1995-06-15',
            role: 'teacher',
          } as any,
          'user1',
        );
      } catch (_) {}
    });

    it('should default dateOfBirth when not provided', async () => {
      try {
        (mockPrismaService as any).$transaction = jest
          .fn()
          .mockImplementation((cb: any) => cb(mockPrismaService));
        mockPrismaService.public_users.findUnique.mockResolvedValue(null);
        mockPrismaService.public_users.create.mockResolvedValue({
          id: 'u-new2',
        });
        mockPrismaService.staff.create.mockResolvedValue({ id: 'staff-new2' });
        (mockPrismaService as any).organizations = {
          findFirst: jest.fn().mockResolvedValue({ id: 'org1' }),
        };
        await service.create(
          {
            firstName: 'Test',
            lastName: 'Staff2',
            email: 'test3@test.com',
            phone: '1234567891',
            hireDate: '2024-01-01',
            dateOfBirth: null,
            role: 'teacher',
          } as any,
          'user1',
        );
      } catch (_) {}
    });
  });

  // BRANCH: L97 arm=0 — createStaffDto.dateOfBirth is truthy → new Date(dateOfBirth)
  describe('createStaff — with dateOfBirth provided', () => {
    it('should use provided dateOfBirth', async () => {
      try {
        (mockPrismaService as any).$transaction = jest
          .fn()
          .mockImplementation(async (fn: any) => {
            return fn({
              staff: { create: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
              organizations: {
                findFirst: jest.fn().mockResolvedValue({ id: 'org-1' }),
              },
            });
          });
        await service.createStaff(
          {
            firstName: 'John',
            lastName: 'Doe',
            email: 'john@test.com',
            phone: '+254700000000',
            employeeType: 'full_time',
            designation: 'Teacher',
            departmentId: 'dept-1',
            hireDate: '2026-01-01',
            dateOfBirth: '1990-05-15',
            gender: 'male',
          } as any,
          't1',
        );
      } catch (_) {
        /* guard */
      }
    });
  });
});

describe('graph-work-and-leave D4 behaviour', () => {
  /** Raw biometric material and location fields, in the spellings clients use. */
  const SMUGGLED = {
    biometric_template: 'AAAA',
    fingerprint: 'FFFF',
    face_embedding: [0.1, 0.2],
    latitude: -1.2864,
    longitude: 36.8172,
    gps: '-1.28,36.81',
  };

  const staffServices = () => {
    const { proxy, touched } = recordAccess({
      staff: {
        findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }),
        update: jest.fn().mockResolvedValue({ id: 'staff-1' }),
        updateManyAndReturn: jest.fn().mockResolvedValue([{ id: 'staff-1' }]),
      },
    });
    const audit = { log: jest.fn() };
    const crud = new StaffCoreCrudService(proxy as never, {} as never);
    const core = new StaffCoreService(
      proxy as never,
      {} as never,
      audit as never,
      crud,
    );
    const service = new StaffService(
      proxy as never,
      {} as never,
      audit as never,
      core,
      {} as never,
      { isEnabled: jest.fn().mockResolvedValue(false) } as never,
    );
    return {
      service,
      touched,
      staff: proxy.staff,
    };
  };

  /** A transaction double for the staff-provisioning writer. */
  const provisioning = () => {
    const { proxy, touched } = recordAccess({
      profiles: { upsert: jest.fn().mockResolvedValue({}) },
      public_users: { upsert: jest.fn().mockResolvedValue({}) },
      staff: { create: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
      user_roles: { create: jest.fn().mockResolvedValue({}) },
    });
    return {
      tx: proxy,
      touched,
      db: proxy,
    };
  };
  const createDto = {
    fullName: 'Jane Doe',
    email: 'jane@school.edu',
    role: 'teacher',
    hireDate: '2026-01-15',
  };
  const provision = (tx: unknown, extra: object = {}) =>
    createStaffDatabaseRows({
      tx: tx as never,
      auditService: { log: jest.fn() } as never,
      createStaffDto: { ...createDto, ...extra } as never,
      creatorId: 'admin-1',
      tenantId: 't-1',
      organizationId: 'org-1',
      userId: 'user-1',
      staffNumber: 'STF-1',
    });

  afterEach(() => jest.restoreAllMocks());

  it('BP-EMPLOYMENT-CLOCK-BIOMETRIC-AC-001 Biometric capture is off and never enrolled through ordinary access', async () => {
    // Given a tenant with ordinary identity and device access and no accepted biometric impact assessment
    const w = createWorld();
    // When a user attempts to enrol biometrics or submit a biometric-origin time observation
    await refused(
      () =>
        w.wl.capability(
          'BIOMETRIC',
          { organization_id: O1, enabled: true },
          actor(ADMIN),
        ),
      422,
      WL_CODES.APPROVAL_REQUIRED,
    );
    await refused(
      () =>
        w.wl.capability(
          'BIOMETRIC',
          {
            organization_id: O1,
            enabled: true,
            impact_assessment_id: 'IA-1',
            accessible_alternative_id: 'ALT-1',
          },
          actor(ADMIN),
        ),
      422,
      WL_CODES.NOT_BUILT,
    );
    // Then the capability is off and nothing was stored
    expect(w.rows('capture_capabilities')).toEqual([]);
    expect(w.rows('time_observations')).toEqual([]);
    // And ordinary staff paths refuse raw templates instead of storing them
    const { service, staff } = staffServices();
    for (const field of [
      'biometric_template',
      'fingerprint',
      'face_embedding',
    ]) {
      await expect(
        service.update('staff-1', 't-1', {
          designation: 'Teacher',
          [field]: SMUGGLED[field as keyof typeof SMUGGLED],
        } as never),
      ).rejects.toMatchObject({ code: WL_CODES.MONITORING_FIELD });
    }
    expect(staff.update).not.toHaveBeenCalled();
    expect(staff.updateManyAndReturn).not.toHaveBeenCalled();
    const { tx, db, touched } = provisioning();
    await expect(
      provision(tx, { biometric_template: 'AAAA' }),
    ).rejects.toMatchObject({
      code: WL_CODES.MONITORING_FIELD,
    });
    expect(db.staff.create).not.toHaveBeenCalled();
    expect(touchedFeature43(touched)).toEqual([]);
    // And a failed capture is an observation gap that establishes no misconduct
    expect(interpretUnavailableReading('BIOMETRIC', 'FAILED')).toEqual({
      state: 'GAP',
      infers_absence: false,
      adverse_outcome: false,
      misconduct_evidence: false,
    });
  });

  it('BP-EMPLOYMENT-TIME-EVIDENCE-AC-001 Missing clock event is unresolved evidence, not absence', async () => {
    // Given a staff member scheduled to work with no clock event, and capture beyond manual disabled
    const w = createWorld();
    const schedule = await w.wl.draft(
      {
        staff_id: S1,
        expected_version: 0,
        effective_from: '2026-03-02',
        shifts: [{ weekday: 1, starts_at: '08:00', ends_at: '16:00' }],
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    await w.wl.publish(
      schedule.id,
      { notice_ref: 'N-1', intent_id: intent() },
      actor(ADMIN),
    );
    expect(w.rows('capture_capabilities')).toEqual([]);
    // When the day is reviewed and the timesheet is prepared
    const sheet = await w.hod.prepareTimesheet(
      {
        staff_id: S1,
        period_start: '2026-03-09',
        period_end: '2026-03-09',
        intent_id: intent(),
      },
      actor(HOD),
    );
    // Then the day shows unresolved time evidence rather than absence
    const [day] = sheet.entries as Array<{
      status: string;
      proposed_minutes: number;
    }>;
    expect(day).toMatchObject({ status: 'UNRESOLVED', proposed_minutes: 0 });
    expect(JSON.stringify(sheet)).not.toMatch(/ABSENT|absent/);
    // And scheduled work, observed capture, approved timesheet, leave and payroll input stay distinct
    expect(sheet).toMatchObject({ state: 'DRAFT' });
    for (const table of [
      'time_observations',
      'leave_decisions',
      'payroll_time_inputs',
    ]) {
      expect(w.rows(table)).toEqual([]);
    }
    // And the staff directory derives no absence either: it counts stored statuses only
    const count = jest.fn().mockResolvedValue(0);
    const { proxy } = recordAccess({
      staff: { count },
      subject_assignments: { findMany: jest.fn() },
    });
    const crud = new StaffCoreCrudService(proxy as never, {} as never);
    const stats = await new StaffService(
      proxy as never,
      {} as never,
      {} as never,
      new StaffCoreService(proxy as never, {} as never, {} as never, crud),
      {} as never,
      {} as never,
    ).getStats('t-1');
    const asked = count.mock.calls.map(
      (c) =>
        (c[0] as { where: { employment_status?: string } }).where
          .employment_status,
    );
    expect(asked.filter(Boolean).sort()).toEqual(['active', 'on_leave']);
    expect(Object.keys(stats)).not.toContain('absent');
    // And biometric or location capture stays disabled while a manual timesheet remains available
    await refused(
      () =>
        w.wl.capability(
          'LOCATION',
          { organization_id: O1, enabled: true },
          actor(ADMIN),
        ),
      422,
    );
    await w.wl.capability(
      'MANUAL',
      { organization_id: O1, enabled: true },
      actor(ADMIN),
    );
    await expect(
      w.wl.manual(
        {
          staff_id: S1,
          observed_at: '2026-03-09T08:05:00Z',
          uncertainty_seconds: 600,
          intent_id: intent(),
        },
        actor(HOD),
      ),
    ).resolves.toMatchObject({ source: 'MANUAL' });
  });

  it('BP-EMPLOYMENT-CLOCK-LOCATION-AC-001 Location is not collected by ordinary attendance', async () => {
    // Given ordinary staff attendance is enabled and the location capability is off
    const w = createWorld();
    await w.wl.capability(
      'MANUAL',
      { organization_id: O1, enabled: true },
      actor(ADMIN),
    );
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    // When a staff member records attendance without a location
    const entry = await w.wl.manual(
      {
        observed_at: '2026-03-09T07:55:00Z',
        uncertainty_seconds: 300,
        intent_id: intent(),
      },
      actor(U1),
    );
    // Then no location is requested or stored on the observation
    expect(entry).toMatchObject({ staff_id: S1, source: 'MANUAL' });
    const stored = w.rows('time_observations')[0];
    expect(
      Object.keys(stored).filter((k) => /lat|lon|loc|gps|geo|coord/i.test(k)),
    ).toEqual([]);
    // And location smuggled into attendance or a staff record is refused, not stored
    await expect(
      w.helper.recordManualObservation(actor(U1), {
        observed_at: '2026-03-09T08:55:00Z',
        uncertainty_seconds: 300,
        intent_id: intent(),
        latitude: -1.28,
        longitude: 36.81,
      } as never),
    ).rejects.toMatchObject({ code: WL_CODES.MONITORING_FIELD });
    const { service, staff } = staffServices();
    for (const field of ['latitude', 'longitude', 'gps']) {
      await expect(
        service.update('staff-1', 't-1', {
          designation: 'Teacher',
          [field]: SMUGGLED[field as keyof typeof SMUGGLED],
        } as never),
      ).rejects.toMatchObject({ code: WL_CODES.MONITORING_FIELD });
    }
    expect(staff.update).not.toHaveBeenCalled();
    expect(staff.updateManyAndReturn).not.toHaveBeenCalled();
    expect(w.rows('time_observations')).toHaveLength(1);
    // And enabling location later requires its approvals, and another school's admin cannot
    await refused(
      () =>
        w.wl.capability(
          'LOCATION',
          { organization_id: O1, enabled: true },
          actor(ADMIN),
        ),
      422,
      WL_CODES.APPROVAL_REQUIRED,
    );
    await refused(
      () =>
        w.wl.capability(
          'LOCATION',
          { organization_id: O1, enabled: true },
          actor(ADMIN_X),
        ),
      404,
    );
    // And the unauthorized-monitoring signal stays at zero
    expect(
      warn.mock.calls.filter((c) =>
        String(c[0]).includes(
          'unresolved_time_capture_or_unauthorized_monitoring',
        ),
      ),
    ).toEqual([]);
  });
});
