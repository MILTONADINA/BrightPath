import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { UsersRolesAdminService } from './users-roles-admin.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  authorityAwareQueryRaw,
  roleRemovalTxModels,
} from './users-assurance.spec-helper';

describe('UsersRolesAdminService', () => {
  let service: UsersRolesAdminService;

  const mockPrisma = {
    user_roles: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      createMany: jest.fn(),
      deleteMany: jest.fn(),
    },
    profiles: {
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
    $executeRaw: jest.fn(),
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };

  const transactionClient = (overrides: Record<string, any> = {}) => ({
    ...mockPrisma,
    // A role removal ends the principal's assurance (F42 FR-016) and bumps
    // its authority generation (F36) inside this transaction.
    ...roleRemovalTxModels(),
    ...overrides,
    profiles: { ...mockPrisma.profiles, ...(overrides.profiles ?? {}) },
    user_roles: { ...mockPrisma.user_roles, ...(overrides.user_roles ?? {}) },
  });

  // R20-05: assertInviterCanGrant resolves the actor's roles via
  // user_roles.findMany. Make the acting user an admin by default so the role
  // ceiling passes for ordinary (admin-or-lower) grants.
  const asActorRoles = (...roles: string[]) =>
    mockPrisma.user_roles.findMany.mockResolvedValueOnce(
      roles.map((role) => ({ role })),
    );

  beforeEach(async () => {
    mockPrisma.user_roles.findMany.mockReset();
    mockPrisma.profiles.findFirst.mockReset();
    mockPrisma.profiles.updateMany.mockReset();
    mockPrisma.$executeRaw.mockReset().mockResolvedValue(1);
    mockPrisma.$queryRaw.mockReset();
    mockPrisma.$transaction
      .mockReset()
      .mockImplementation(async (callback: (tx: any) => unknown) =>
        callback(transactionClient()),
      );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersRolesAdminService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UsersRolesAdminService);
    mockPrisma.profiles.findFirst.mockResolvedValue({ id: 'user-1' });
  });

  afterEach(() => jest.clearAllMocks());

  describe('listAssignableRoles', () => {
    it('returns every platform role as a { role } object, no DB call', () => {
      const result = service.listAssignableRoles();
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeGreaterThan(0);
      expect(result).toContainEqual({ role: 'admin' });
      expect(result.every((r) => typeof r.role === 'string')).toBe(true);
      expect(mockPrisma.user_roles.findMany).not.toHaveBeenCalled();
    });
  });

  describe('assignRole', () => {
    it('rejects when the caller has no tenant', async () => {
      await expect(
        service.assignRole('user-1', 'teacher', undefined, 'admin-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('rejects an invalid role string', async () => {
      await expect(
        service.assignRole('user-1', 'not-a-real-role', 'tenant-1', 'admin-1'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a target that is not provisioned in the caller tenant', async () => {
      mockPrisma.profiles.findFirst.mockResolvedValue(null);

      await expect(
        service.assignRole('orphan-user', 'teacher', 'tenant-1', 'admin-1'),
      ).rejects.toThrow('User not found in tenant');

      expect(mockPrisma.profiles.findFirst).toHaveBeenCalledWith({
        where: { id: 'orphan-user', tenant_id: 'tenant-1' },
        select: { id: true },
      });
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('creates a tenant-scoped role row when none exists', async () => {
      asActorRoles('admin');
      mockPrisma.user_roles.findFirst.mockResolvedValue(null);
      mockPrisma.user_roles.create.mockResolvedValue({
        id: 'r1',
        role: 'teacher',
        tenant_id: 'tenant-1',
      });
      await service.assignRole('user-1', 'TEACHER', 'tenant-1', 'admin-1');
      // INV-TENANCY-002: organization_id is written EXPLICITLY. A tenant-wide
      // actor mints the tenant-wide grant (null); a school-scoped actor may not.
      expect(mockPrisma.user_roles.create).toHaveBeenCalledWith({
        data: {
          user_id: 'user-1',
          tenant_id: 'tenant-1',
          organization_id: null,
          role: 'teacher',
        },
        select: {
          id: true,
          role: true,
          tenant_id: true,
          organization_id: true,
        },
      });
    });

    it('persists the canonical role when an accepted alias is assigned', async () => {
      asActorRoles('owner');
      mockPrisma.user_roles.findFirst.mockResolvedValue(null);
      mockPrisma.user_roles.create.mockResolvedValue({
        id: 'r-alias',
        role: 'admin',
        tenant_id: 'tenant-1',
      });

      await service.assignRole('user-1', 'school_admin', 'tenant-1', 'owner-1');

      expect(mockPrisma.user_roles.findFirst).toHaveBeenCalledWith({
        where: {
          user_id: 'user-1',
          tenant_id: 'tenant-1',
          organization_id: null,
          role: 'admin',
        },
        select: {
          id: true,
          role: true,
          tenant_id: true,
          organization_id: true,
        },
      });
      expect(mockPrisma.user_roles.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ role: 'admin' }),
        }),
      );
    });

    it('is idempotent — returns existing row without creating', async () => {
      asActorRoles('admin');
      mockPrisma.user_roles.findFirst.mockResolvedValue({
        id: 'r1',
        role: 'teacher',
        tenant_id: 'tenant-1',
      });
      await service.assignRole('user-1', 'teacher', 'tenant-1', 'admin-1');
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    // R20-05: vertical privilege escalation guard.
    it('rejects an ADMIN actor granting owner (role ceiling)', async () => {
      asActorRoles('admin');
      await expect(
        service.assignRole('victim-1', 'owner', 'tenant-1', 'admin-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('rejects an ADMIN actor granting platform_admin (role ceiling)', async () => {
      asActorRoles('admin');
      await expect(
        service.assignRole('victim-1', 'platform_admin', 'tenant-1', 'admin-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('fails closed when the actor id is missing', async () => {
      await expect(
        service.assignRole('victim-1', 'teacher', 'tenant-1', undefined),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('allows an OWNER actor to grant owner (governance granter)', async () => {
      asActorRoles('owner');
      mockPrisma.user_roles.findFirst.mockResolvedValue(null);
      mockPrisma.user_roles.create.mockResolvedValue({
        id: 'r9',
        role: 'owner',
        tenant_id: 'tenant-1',
      });
      await service.assignRole('user-1', 'owner', 'tenant-1', 'owner-1');
      expect(mockPrisma.user_roles.create).toHaveBeenCalledWith({
        data: {
          user_id: 'user-1',
          tenant_id: 'tenant-1',
          organization_id: null,
          role: 'owner',
        },
        select: {
          id: true,
          role: true,
          tenant_id: true,
          organization_id: true,
        },
      });
    });

    it('rejects an OWNER actor granting platform_admin', async () => {
      asActorRoles('owner');

      await expect(
        service.assignRole('user-1', 'platform_admin', 'tenant-1', 'owner-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('allows PLATFORM_ADMIN to grant platform_admin to a tenant member', async () => {
      asActorRoles('platform_admin');
      mockPrisma.user_roles.findFirst.mockResolvedValue(null);
      mockPrisma.user_roles.create.mockResolvedValue({
        id: 'r-pa',
        role: 'platform_admin',
        tenant_id: 'tenant-1',
      });

      await service.assignRole(
        'user-1',
        'platform_admin',
        'tenant-1',
        'platform-1',
      );

      expect(mockPrisma.user_roles.create).toHaveBeenCalledWith({
        data: {
          user_id: 'user-1',
          tenant_id: 'tenant-1',
          organization_id: null,
          role: 'platform_admin',
        },
        select: {
          id: true,
          role: true,
          tenant_id: true,
          organization_id: true,
        },
      });
    });
  });

  describe('setRoles', () => {
    it('canonicalizes aliases before diffing and bulk insertion', async () => {
      mockPrisma.user_roles.findMany.mockImplementation((args) =>
        Promise.resolve(
          args.where.user_id === 'owner-1' ? [{ role: 'owner' }] : [],
        ),
      );
      const tx = transactionClient({
        user_roles: {
          deleteMany: jest.fn(),
          createMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      });
      mockPrisma.$transaction.mockImplementation(
        async (cb: (t: typeof tx) => unknown) => cb(tx),
      );

      await service.setRoles(
        'user-1',
        ['finance_officer'],
        'tenant-1',
        'owner-1',
        undefined,
        [],
      );

      expect(tx.user_roles.createMany).toHaveBeenCalledWith({
        data: [
          {
            user_id: 'user-1',
            tenant_id: 'tenant-1',
            organization_id: null,
            role: 'finance',
          },
        ],
        skipDuplicates: true,
      });
    });

    it('rejects removal of the sole canonical tenant owner', async () => {
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'owner' }]);
      const tx = transactionClient({
        $executeRaw: jest.fn().mockResolvedValue(1),
        $queryRaw: authorityAwareQueryRaw([
          { target_is_owner: true, owner_would_remain: false },
        ]),
        user_roles: {
          deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
          createMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      });
      mockPrisma.$transaction.mockImplementation(
        async (callback: (client: typeof tx) => unknown) => callback(tx),
      );

      await expect(
        service.setRoles(
          'owner-1',
          ['admin'],
          'tenant-1',
          'owner-1',
          undefined,
          ['owner'],
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(tx.user_roles.deleteMany).not.toHaveBeenCalled();
      expect(tx.user_roles.createMany).not.toHaveBeenCalled();
    });

    it('removes a legacy owner alias when another canonical owner remains', async () => {
      mockPrisma.user_roles.findMany.mockResolvedValue([
        { role: 'school_owner' },
      ]);
      const tx = transactionClient({
        $executeRaw: jest.fn().mockResolvedValue(1),
        $queryRaw: authorityAwareQueryRaw([
          { target_is_owner: true, owner_would_remain: true },
        ]),
        user_roles: {
          deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
          createMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      });
      mockPrisma.$transaction.mockImplementation(
        async (callback: (client: typeof tx) => unknown) => callback(tx),
      );

      await service.setRoles('owner-1', [], 'tenant-1', 'owner-1', undefined, [
        'school_owner',
      ]);

      expect(tx.$queryRaw).toHaveBeenCalled();
      expect(tx.user_roles.deleteMany).toHaveBeenCalledWith({
        where: {
          user_id: 'owner-1',
          tenant_id: 'tenant-1',
          organization_id: null,
          role: { in: ['school_owner'] },
        },
      });
      expect(tx.user_roles.createMany).not.toHaveBeenCalled();
    });

    it('rejects without a tenant (tenant-scope guard)', async () => {
      await expect(
        service.setRoles(
          'user-1',
          ['teacher'],
          undefined,
          'admin-1',
          undefined,
          [],
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejects replacing roles for a target outside the caller tenant', async () => {
      mockPrisma.profiles.findFirst.mockResolvedValue(null);

      await expect(
        service.setRoles(
          'foreign-user',
          ['teacher'],
          'tenant-1',
          'admin-1',
          undefined,
          [],
        ),
      ).rejects.toThrow('User not found in tenant');

      expect(mockPrisma.user_roles.findMany).not.toHaveBeenCalled();
      expect(mockPrisma.$transaction).toHaveBeenCalled();
    });

    it('adds missing and removes obsolete roles within the tenant', async () => {
      // R20-05: granting 'principal' (level 15) requires an actor at least that
      // privileged; 'admin' (35) is correctly rejected by the ceiling, so the
      // actor here is 'owner' (10), who may grant both 'teacher' and 'principal'.
      // R73-19: findMany is now args-aware — actor ('admin-1', mocked as owner so
      // it may grant principal + revoke hod) vs target ('user-1', current roles).
      mockPrisma.user_roles.findMany.mockImplementation((args) =>
        Promise.resolve(
          args.where.user_id === 'admin-1'
            ? [{ role: 'owner' }]
            : [{ role: 'teacher' }, { role: 'hod' }],
        ),
      );
      const tx = transactionClient({
        user_roles: {
          deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
          createMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      });
      mockPrisma.$transaction.mockImplementation(
        async (cb: (t: typeof tx) => unknown) => cb(tx),
      );

      await service.setRoles(
        'user-1',
        ['teacher', 'principal'],
        'tenant-1',
        'admin-1',
        undefined,
        ['teacher', 'hod'],
      );

      expect(tx.user_roles.deleteMany).toHaveBeenCalledWith({
        where: {
          user_id: 'user-1',
          tenant_id: 'tenant-1',
          organization_id: null,
          role: { in: ['hod'] },
        },
      });
      expect(tx.user_roles.createMany).toHaveBeenCalledWith({
        data: [
          {
            user_id: 'user-1',
            tenant_id: 'tenant-1',
            organization_id: null,
            role: 'principal',
          },
        ],
        skipDuplicates: true,
      });
    });

    // R20-05: a single over-privileged role in the desired set is rejected
    // before ANY write occurs (fail closed, per element).
    it('rejects an ADMIN actor when the desired set contains owner', async () => {
      // actor 'admin-1' = admin; target 'victim-1' has no current roles.
      mockPrisma.user_roles.findMany.mockImplementation((args) =>
        Promise.resolve(
          args.where.user_id === 'admin-1' ? [{ role: 'admin' }] : [],
        ),
      );
      await expect(
        service.setRoles(
          'victim-1',
          ['teacher', 'owner'],
          'tenant-1',
          'admin-1',
          undefined,
          [],
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user_roles.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.user_roles.createMany).not.toHaveBeenCalled();
    });

    // R30-04: the ceiling gates the REVOKE direction too. An ADMIN(35) submitting
    // {roles:['admin']} for an OWNER(10) user passes the grant ceiling for the
    // kept role, but the computed toRemove=['owner'] must be rejected — an admin
    // may not strip a role more privileged than their own. Fail closed: NO write.
    it('rejects an ADMIN actor stripping an owner role (revoke ceiling)', async () => {
      // actor 'admin-1' = admin; target 'owner-victim' currently [admin, owner]
      // -> toRemove=['owner'] -> revoke ceiling rejects (admin may not strip owner).
      mockPrisma.user_roles.findMany.mockImplementation((args) =>
        Promise.resolve(
          args.where.user_id === 'admin-1'
            ? [{ role: 'admin' }]
            : [{ role: 'admin' }, { role: 'owner' }],
        ),
      );
      await expect(
        service.setRoles(
          'owner-victim',
          ['admin'],
          'tenant-1',
          'admin-1',
          undefined,
          ['admin', 'owner'],
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user_roles.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.user_roles.createMany).not.toHaveBeenCalled();
    });

    it('rejects an ADMIN actor stripping a platform_admin role (revoke ceiling)', async () => {
      // actor 'admin-1' = admin; target 'pa-victim' currently [admin, platform_admin]
      // -> toRemove=['platform_admin'] -> revoke ceiling rejects.
      mockPrisma.user_roles.findMany.mockImplementation((args) =>
        Promise.resolve(
          args.where.user_id === 'admin-1'
            ? [{ role: 'admin' }]
            : [{ role: 'admin' }, { role: 'platform_admin' }],
        ),
      );
      await expect(
        service.setRoles(
          'pa-victim',
          ['admin'],
          'tenant-1',
          'admin-1',
          undefined,
          ['admin', 'platform_admin'],
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user_roles.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.user_roles.createMany).not.toHaveBeenCalled();
    });

    // An admin MAY strip a role no more privileged than their own (teacher).
    // Mocks are a FIFO queue; seed them in source-call order:
    // grant-ceiling -> current -> revoke-ceiling -> final list.
    it('allows an ADMIN actor to strip a teacher role (revoke ceiling)', async () => {
      // actor 'admin-1' = admin; target 'user-2' currently [admin, teacher]
      // -> toRemove=['teacher'] -> admin MAY strip teacher (less privileged).
      mockPrisma.user_roles.findMany.mockImplementation((args) =>
        Promise.resolve(
          args.where.user_id === 'admin-1'
            ? [{ role: 'admin' }]
            : [{ role: 'admin' }, { role: 'teacher' }],
        ),
      );
      const tx = transactionClient({
        user_roles: {
          deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
          createMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
      });
      mockPrisma.$transaction.mockImplementation(
        async (cb: (t: typeof tx) => unknown) => cb(tx),
      );

      await service.setRoles(
        'user-2',
        ['admin'],
        'tenant-1',
        'admin-1',
        undefined,
        ['admin', 'teacher'],
      );

      expect(tx.user_roles.deleteMany).toHaveBeenCalledWith({
        where: {
          user_id: 'user-2',
          tenant_id: 'tenant-1',
          organization_id: null,
          role: { in: ['teacher'] },
        },
      });
    });

    // An OWNER actor outranks owner and may strip it when a distinct owner will
    // remain (source-call mock order: current -> revoke-ceiling -> final list).
    it('allows an OWNER actor to strip an owner role when another owner remains', async () => {
      // actor 'owner-1' = owner; target 'user-3' currently [admin, owner]
      // -> toRemove=['owner'] -> owner MAY strip owner (equal authority).
      mockPrisma.user_roles.findMany.mockImplementation((args) =>
        Promise.resolve(
          args.where.user_id === 'owner-1'
            ? [{ role: 'owner' }]
            : [{ role: 'admin' }, { role: 'owner' }],
        ),
      );
      const tx = transactionClient({
        $executeRaw: jest.fn().mockResolvedValue(1),
        $queryRaw: authorityAwareQueryRaw([
          { target_is_owner: true, owner_would_remain: true },
        ]),
        user_roles: {
          deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
          createMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
      });
      mockPrisma.$transaction.mockImplementation(
        async (cb: (t: typeof tx) => unknown) => cb(tx),
      );

      await service.setRoles(
        'user-3',
        ['admin'],
        'tenant-1',
        'owner-1',
        undefined,
        ['admin', 'owner'],
      );

      expect(tx.user_roles.deleteMany).toHaveBeenCalledWith({
        where: {
          user_id: 'user-3',
          tenant_id: 'tenant-1',
          organization_id: null,
          role: { in: ['owner'] },
        },
      });
    });

    it('fails closed without an actor id and leaves the role set untouched', async () => {
      mockPrisma.user_roles.findMany.mockResolvedValue([]);
      const tx = transactionClient({
        user_roles: {
          findMany: jest.fn().mockResolvedValue([]),
          deleteMany: jest.fn(),
          createMany: jest.fn(),
        },
      });
      mockPrisma.$transaction.mockImplementation(
        async (cb: (t: typeof tx) => unknown) => cb(tx),
      );

      // actorUserId omitted -> resolved actor roles are empty -> no grant.
      await expect(
        service.setRoles(
          'victim-1',
          ['teacher'],
          'tenant-1',
          undefined,
          undefined,
          [],
        ),
      ).rejects.toBeInstanceOf(UnauthorizedException);

      expect(tx.user_roles.createMany).not.toHaveBeenCalled();
      expect(tx.user_roles.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe('listRoles', () => {
    it('rejects without a tenant and reads no role rows', async () => {
      await expect(service.listRoles('user-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(mockPrisma.user_roles.findMany).not.toHaveBeenCalled();
    });

    it('reads the complete finite role set only inside the caller tenant', async () => {
      const rows = [
        { id: 'r1', role: 'teacher', tenant_id: 'tenant-1' },
        { id: 'r2', role: 'hod', tenant_id: 'tenant-1' },
      ];
      mockPrisma.user_roles.findMany.mockResolvedValue(rows);

      await expect(service.listRoles('user-7', 'tenant-1')).resolves.toEqual(
        rows,
      );

      // Prisma connects as service_role and BYPASSES RLS, so the explicit
      // tenant_id here is the ONLY thing stopping a cross-tenant role read.
      expect(mockPrisma.user_roles.findMany).toHaveBeenCalledWith({
        where: { user_id: 'user-7', tenant_id: 'tenant-1' },
        // INV-TENANCY-002: organization_id is part of the answer — a tenant-wide
        // grant must be distinguishable from a school-scoped one.
        select: {
          id: true,
          role: true,
          tenant_id: true,
          organization_id: true,
        },
      });
    });
  });

  describe('updateUserAccount', () => {
    it('rejects without a tenant and never opens a transaction', async () => {
      await expect(
        service.updateUserAccount(
          'user-1',
          ['teacher'],
          { full_name: 'Ada' },
          undefined,
          'admin-1',
          undefined,
          [],
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('rejects an unknown role string before opening a transaction', async () => {
      await expect(
        service.updateUserAccount(
          'user-1',
          ['teacher', 'super-duper-admin'],
          { full_name: 'Ada' },
          'tenant-1',
          'admin-1',
          undefined,
          [],
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('patches the profile tenant-scoped and returns the deduplicated role set', async () => {
      // Raw rows carry a legacy alias for the SAME canonical role; the caller
      // must see one 'teacher', not a duplicated chip in the admin UI.
      const storedRows = [
        { id: 'r1', role: 'teacher', tenant_id: 'tenant-1' },
        { id: 'r2', role: 'TEACHER', tenant_id: 'tenant-1' },
      ];
      const updatedProfile = {
        id: 'user-9',
        full_name: 'Ada Lovelace',
        email: 'ada@example.test',
        phone: '+254700000001',
        tenant_id: 'tenant-1',
      };
      const tx = transactionClient({
        profiles: {
          findFirst: jest.fn().mockResolvedValue(updatedProfile),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        user_roles: {
          findMany: jest.fn(async (args: any) =>
            args.where.user_id === 'admin-1'
              ? [{ role: 'admin', organization_id: null }]
              : storedRows,
          ),
          deleteMany: jest.fn(),
          createMany: jest.fn(),
        },
      });
      mockPrisma.$transaction.mockImplementation(
        async (cb: (t: typeof tx) => unknown) => cb(tx),
      );

      const result = await service.updateUserAccount(
        'user-9',
        ['teacher', 'TEACHER'],
        {
          full_name: 'Ada Lovelace',
          email: 'ada@example.test',
          phone: '+254700000001',
        },
        'tenant-1',
        'admin-1',
        undefined,
        ['teacher'],
      );

      expect(result.profile).toEqual(updatedProfile);
      expect(result.roles).toEqual([
        { id: 'r1', role: 'teacher', tenant_id: 'tenant-1' },
      ]);
      // The profile patch must be scoped by tenant_id as well as id — Prisma
      // bypasses RLS, so id alone would let an admin rename another tenant's
      // user by guessing a UUID.
      expect(tx.profiles.updateMany).toHaveBeenCalledWith({
        where: { id: 'user-9', tenant_id: 'tenant-1' },
        data: {
          full_name: 'Ada Lovelace',
          email: 'ada@example.test',
          phone: '+254700000001',
          updated_at: expect.any(Date),
        },
      });
      // Desired set already matches current: no role churn.
      expect(tx.user_roles.createMany).not.toHaveBeenCalled();
      expect(tx.user_roles.deleteMany).not.toHaveBeenCalled();
    });

    it('fails closed without an actor id and leaves the profile unpatched', async () => {
      const tx = transactionClient({
        profiles: {
          findFirst: jest.fn().mockResolvedValue({ id: 'user-9' }),
          updateMany: jest.fn(),
        },
        user_roles: {
          findMany: jest.fn().mockResolvedValue([]),
          deleteMany: jest.fn(),
          createMany: jest.fn(),
        },
      });
      mockPrisma.$transaction.mockImplementation(
        async (cb: (t: typeof tx) => unknown) => cb(tx),
      );

      // actorUserId omitted -> empty actor roles -> the role grant is refused
      // BEFORE the profile write, so the patch must not land either.
      await expect(
        service.updateUserAccount(
          'user-9',
          ['teacher'],
          { full_name: 'Renamed By Nobody' },
          'tenant-1',
          undefined,
          undefined,
          [],
        ),
      ).rejects.toBeInstanceOf(UnauthorizedException);

      expect(tx.profiles.updateMany).not.toHaveBeenCalled();
      expect(tx.user_roles.createMany).not.toHaveBeenCalled();
    });
  });
});
