import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { StaffCoreCrudService } from './staff-core-crud.service';
import { PrismaService } from '../prisma/prisma.service';
import { WL_CODES } from '../common/graph-work-and-leave-policy-helper';
import {
  ADMIN,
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

describe('StaffCoreCrudService', () => {
  let service: StaffCoreCrudService;
  let prisma: any;
  let updateUserById: jest.Mock;
  const tenantWideScope = { tenantWide: true, organizationIds: [] };

  beforeEach(async () => {
    updateUserById = jest.fn().mockResolvedValue({ data: {}, error: null });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StaffCoreCrudService,
        {
          provide: PrismaService,
          useValue: {
            staff: {
              count: jest.fn().mockResolvedValue(0),
              findMany: jest.fn().mockResolvedValue([]),
              findFirst: jest.fn(),
              update: jest.fn(),
              updateMany: jest.fn(),
              updateManyAndReturn: jest.fn(),
              deleteMany: jest.fn(),
              delete: jest.fn(),
            },
            // Legacy: getStats/findAll USED to materialize the teaching set via
            // subject_assignments.findMany (take-capped). It now filters DB-side
            // via the users→subject_assignments relation — the locking tests
            // assert this mock is NEVER called.
            subject_assignments: {
              findMany: jest.fn().mockResolvedValue([]),
              updateMany: jest.fn().mockResolvedValue({ count: 2 }),
            },
            classes: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
            user_roles: {
              findMany: jest.fn().mockResolvedValue([{ role: 'admin' }]),
              groupBy: jest.fn().mockResolvedValue([{ role: 'admin' }]),
              deleteMany: jest.fn().mockResolvedValue({ count: 3 }),
              count: jest.fn().mockResolvedValue(0),
            },
            profiles: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
            user_sessions: {
              updateMany: jest
                .fn()
                .mockImplementation(({ where }: any) =>
                  Promise.resolve({ count: where.session_token ? 0 : 1 }),
                ),
              create: jest.fn().mockResolvedValue({}),
            },
            $executeRaw: jest.fn().mockResolvedValue(0),
            $queryRaw: jest
              .fn()
              .mockResolvedValue([
                { target_is_owner: false, owner_would_remain: false },
              ]),
            // Offboarding uses an interactive transaction because owner
            // continuity must be checked under the same lock as revocation.
            $transaction: jest.fn(function (operation: unknown) {
              if (typeof operation === 'function') {
                return operation(this);
              }
              return Promise.all(operation as Promise<unknown>[]);
            }),
          },
        },
        {
          provide: 'SUPABASE_CLIENT',
          useValue: { auth: { admin: { updateUserById } } },
        },
      ],
    }).compile();

    service = module.get(StaffCoreCrudService);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('remove (soft-delete)', () => {
    it('blocks an admin from offboarding a higher-authority principal', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-principal',
        user_id: 'principal-user',
      });
      prisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      prisma.user_roles.groupBy.mockResolvedValue([{ role: 'principal' }]);

      await expect(
        service.remove('staff-principal', 't-1', 'admin-user'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.user_roles.groupBy).toHaveBeenCalledWith({
        by: ['role', 'organization_id'],
        where: { user_id: 'principal-user', tenant_id: 't-1' },
      });
      expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: 'Serializable',
      });
      expect(prisma.staff.updateMany).not.toHaveBeenCalled();
      expect(updateUserById).not.toHaveBeenCalled();
    });

    it('rechecks a concurrently elevated target role inside the transaction', async () => {
      let inTransaction = false;
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-race',
        user_id: 'target-user',
      });
      prisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      prisma.user_roles.groupBy.mockImplementation(() =>
        Promise.resolve([{ role: inTransaction ? 'owner' : 'teacher' }]),
      );
      prisma.$transaction.mockImplementation(
        async (work: (tx: unknown) => Promise<unknown>) => {
          inTransaction = true;
          try {
            return await work(prisma);
          } finally {
            inTransaction = false;
          }
        },
      );

      await expect(
        service.remove('staff-race', 't-1', 'admin-user'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.staff.updateMany).not.toHaveBeenCalled();
      expect(prisma.user_roles.deleteMany).not.toHaveBeenCalled();
    });

    it('tombstones the row by setting deleted_at and never hard-deletes', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: 'user-1',
      });
      prisma.staff.updateMany.mockResolvedValue({ count: 1 });

      await service.remove('staff-1', 't-1', 'admin-user');

      // Regression: a HARD delete would cascade-wipe dependent HR/payroll rows.
      expect(prisma.staff.deleteMany).not.toHaveBeenCalled();
      expect(prisma.staff.delete).not.toHaveBeenCalled();

      expect(prisma.staff.updateMany).toHaveBeenCalledTimes(1);
      const arg = prisma.staff.updateMany.mock.calls[0][0];
      expect(arg.where).toEqual(
        expect.objectContaining({
          id: 'staff-1',
          tenant_id: 't-1',
          deleted_at: null,
        }),
      );
      expect(arg.data.deleted_at).toBeInstanceOf(Date);
    });

    it('resolves the target with a tenant-scoped, not-already-deleted findFirst', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: 'user-1',
      });
      prisma.staff.updateMany.mockResolvedValue({ count: 1 });

      await service.remove('staff-1', 't-1', 'admin-user');

      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: { id: 'staff-1', tenant_id: 't-1', deleted_at: null },
      });
    });

    it('returns the tombstone BatchPayload (first op of the transaction)', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: 'user-1',
      });
      prisma.staff.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.remove('staff-1', 't-1', 'admin-user');

      expect(result).toEqual({ count: 1 });
    });

    it('REVOKES IDENTITY: drops tenant roles, archives the profile, ends sessions and deactivates teaching — atomically with the tombstone', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: 'user-1',
      });
      prisma.staff.updateMany.mockResolvedValue({ count: 1 });

      await service.remove('staff-1', 't-1', 'admin-user');

      // Regression (HIGH): remove() used to stamp deleted_at ONLY. user_roles
      // FKs auth_users (not staff), so a fired teacher kept their TEACHER grant
      // and went on reading class rosters / marking attendance from the app.
      expect(prisma.user_roles.deleteMany).toHaveBeenCalledWith({
        where: { user_id: 'user-1', tenant_id: 't-1' },
      });
      // profiles.status must be a SupabaseStrategy DISABLED_STATUS — 'inactive'
      // is NOT one of them and would leave the account able to authenticate.
      const profileArg = prisma.profiles.updateMany.mock.calls[0][0];
      expect(profileArg.where).toEqual({ id: 'user-1' });
      expect(profileArg.data.status).toBe('archived');
      expect(profileArg.data.archived_at).toBeInstanceOf(Date);
      expect(['suspended', 'archived', 'disabled']).toContain(
        profileArg.data.status,
      );
      // Live sessions carry a still-valid JWT — end them.
      expect(prisma.user_sessions.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({ user_id: 'user-1', is_active: true }),
        data: expect.objectContaining({
          is_active: false,
          ended_at: expect.any(Date),
          updated_at: expect.any(Date),
        }),
      });
      expect(prisma.user_sessions.updateMany).toHaveBeenCalledWith({
        where: {
          user_id: 'user-1',
          session_token: '__brightpath_revoke_all__',
        },
        data: expect.objectContaining({
          is_active: false,
          ended_at: expect.any(Date),
          updated_at: expect.any(Date),
        }),
      });
      expect(prisma.user_sessions.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          user_id: 'user-1',
          session_token: '__brightpath_revoke_all__',
          is_active: false,
        }),
      });
      // Teaching assignments are DEACTIVATED, never deleted (academic history).
      expect(prisma.subject_assignments.updateMany).toHaveBeenCalledWith({
        where: {
          teacher_user_id: 'user-1',
          tenant_id: 't-1',
          is_active: true,
        },
        data: { is_active: false, updated_at: expect.any(Date) },
      });
      // All of it — including the tombstone — in ONE transaction: a partial
      // revocation is exactly the bug being fixed.
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.$transaction.mock.calls[0][0]).toEqual(
        expect.any(Function),
      );
    });

    it('clears classes.class_teacher_id and terminates employment_status', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: 'user-1',
      });
      prisma.staff.updateMany.mockResolvedValue({ count: 1 });

      await service.remove('staff-1', 't-1', 'admin-user');

      expect(prisma.classes.updateMany).toHaveBeenCalledWith({
        where: { class_teacher_id: 'staff-1', tenant_id: 't-1' },
        data: { class_teacher_id: null, updated_at: expect.any(Date) },
      });
      expect(prisma.staff.update).toHaveBeenCalledWith({
        where: { id: 'staff-1' },
        data: {
          employment_status: 'terminated',
          updated_at: expect.any(Date),
        },
      });
    });

    it('bans the Supabase auth user AFTER the transaction commits', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: 'user-1',
      });
      prisma.staff.updateMany.mockResolvedValue({ count: 1 });

      await service.remove('staff-1', 't-1', 'admin-user');

      expect(updateUserById).toHaveBeenCalledWith('user-1', {
        ban_duration: '876000h',
      });
      const banOrder = updateUserById.mock.invocationCallOrder[0];
      const txOrder = prisma.$transaction.mock.invocationCallOrder[0];
      expect(banOrder).toBeGreaterThan(txOrder);
    });

    it('does not roll back the revocation when the Supabase ban fails (best-effort, logged)', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: 'user-1',
      });
      prisma.staff.updateMany.mockResolvedValue({ count: 1 });
      // supabase-js resolves with { error }; it does not throw.
      updateUserById.mockResolvedValue({
        data: null,
        error: { message: 'supabase down' },
      });

      const result = await service.remove('staff-1', 't-1', 'admin-user');

      expect(result).toEqual({ count: 1 });
      expect(prisma.user_roles.deleteMany).toHaveBeenCalled();
    });

    it('survives a throwing Supabase admin client without losing the revocation', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: 'user-1',
      });
      prisma.staff.updateMany.mockResolvedValue({ count: 1 });
      updateUserById.mockRejectedValue(new Error('network'));

      await expect(
        service.remove('staff-1', 't-1', 'admin-user'),
      ).resolves.toEqual({ count: 1 });
      expect(prisma.user_roles.deleteMany).toHaveBeenCalled();
    });

    it('skips the identity ops when the staff row carries no linked user', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: null,
      });
      prisma.staff.updateMany.mockResolvedValue({ count: 1 });

      await service.remove('staff-1', 't-1', 'admin-user');

      expect(prisma.user_roles.deleteMany).not.toHaveBeenCalled();
      expect(prisma.profiles.updateMany).not.toHaveBeenCalled();
      expect(updateUserById).not.toHaveBeenCalled();
      // The HR-side cascade still runs.
      expect(prisma.$transaction.mock.calls[0][0]).toEqual(
        expect.any(Function),
      );
      expect(prisma.classes.updateMany).toHaveBeenCalled();
    });

    it('throws (no existence leak) when the staff row is missing or already deleted', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.remove('staff-x', 't-1', 'admin-user'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.staff.updateMany).not.toHaveBeenCalled();
      expect(prisma.staff.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe('reads filter out soft-deleted rows', () => {
    it('findOne scopes by tenant and deleted_at: null', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);

      await service.findOne('staff-1', 't-1', tenantWideScope);

      const arg = prisma.staff.findFirst.mock.calls[0][0];
      expect(arg.where).toEqual(
        expect.objectContaining({
          id: 'staff-1',
          tenant_id: 't-1',
          deleted_at: null,
          users: { is: { tenant_id: 't-1' } },
        }),
      );
      expect(arg.where.AND).toEqual([
        {
          OR: [
            { profile_id: null },
            { profiles: { is: { tenant_id: 't-1' } } },
          ],
        },
      ]);
      // The users relation must be a secret-stripped SELECT, never a raw include.
      expect(arg.include.users.select).toBeDefined();
      expect(arg.include.users.select.password_hash).toBeUndefined();
      expect(arg.include.users.select.two_factor_secret).toBeUndefined();
      expect(arg.include.users.select.settings).toBeUndefined();
      expect(arg.include.users.select.email).toBe(true);
    });

    it('findAll excludes soft-deleted staff from the list and count', async () => {
      await service.findAll({ tenantId: 't-1', page: 1, limit: 50 });

      const findManyWhere = prisma.staff.findMany.mock.calls[0][0].where;
      expect(findManyWhere).toMatchObject({
        tenant_id: 't-1',
        deleted_at: null,
      });
      const countWhere = prisma.staff.count.mock.calls[0][0].where;
      expect(countWhere).toMatchObject({ tenant_id: 't-1', deleted_at: null });
    });

    it('findAll never projects user credentials (no password_hash / two_factor_secret / settings)', async () => {
      await service.findAll({ tenantId: 't-1', page: 1, limit: 50 });

      const userSel =
        prisma.staff.findMany.mock.calls[0][0].include.users.select;
      // A bare `include: { users: true }` would serialise every staff member's
      // bcrypt hash + TOTP secret to GET /staff — the SELECT is the guarantee.
      expect(userSel).toBeDefined();
      expect(userSel.password_hash).toBeUndefined();
      expect(userSel.two_factor_secret).toBeUndefined();
      expect(userSel.settings).toBeUndefined();
      expect(userSel.email).toBe(true);
    });

    it('getStats counts only non-deleted staff', async () => {
      await service.getStats('t-1');

      // Every count() call must carry the deleted_at: null base filter.
      for (const call of prisma.staff.count.mock.calls) {
        expect(call[0].where).toMatchObject({
          tenant_id: 't-1',
          deleted_at: null,
        });
      }
    });
  });

  describe('update', () => {
    it('rejects updating a soft-deleted or cross-tenant row', async () => {
      prisma.staff.updateManyAndReturn.mockResolvedValue([]);

      await expect(
        service.update(
          'staff-1',
          't-1',
          { designation: 'HOD' },
          tenantWideScope,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.staff.update).not.toHaveBeenCalled();
      expect(prisma.staff.findFirst).not.toHaveBeenCalled();
      expect(prisma.staff.updateManyAndReturn).toHaveBeenCalledWith({
        where: {
          id: 'staff-1',
          tenant_id: 't-1',
          deleted_at: null,
        },
        data: expect.objectContaining({ designation: 'HOD' }),
      });
    });

    it('updates the row when it exists (found arm)', async () => {
      prisma.staff.updateManyAndReturn.mockResolvedValue([
        { id: 'staff-1', designation: 'HOD' },
      ]);

      const result = await service.update(
        'staff-1',
        't-1',
        { designation: 'HOD' },
        tenantWideScope,
      );

      expect(result.designation).toBe('HOD');
      const arg = prisma.staff.updateManyAndReturn.mock.calls[0][0];
      expect(arg.where).toEqual({
        id: 'staff-1',
        tenant_id: 't-1',
        deleted_at: null,
      });
      expect(arg.data.designation).toBe('HOD');
      expect(arg.data.updated_at).toBeInstanceOf(Date);
    });

    it('maps the REAL staff columns the portal edits through to prisma (no phantom profile fields)', async () => {
      prisma.staff.updateManyAndReturn.mockResolvedValue([{ id: 'staff-1' }]);

      await service.update(
        'staff-1',
        't-1',
        {
          designation: 'Senior Teacher',
          employee_type: 'part_time',
          department: 'Science',
          salary: '85000.00',
          national_id: '12345678',
          bank_account_number: '0011223344',
          tax_pin: 'A001',
          employment_status: 'active',
        },
        tenantWideScope,
      );

      const data = prisma.staff.updateManyAndReturn.mock.calls[0][0].data;
      expect(data).toMatchObject({
        designation: 'Senior Teacher',
        employee_type: 'part_time',
        department: 'Science',
        salary: '85000.00',
        national_id: '12345678',
        bank_account_number: '0011223344',
        tax_pin: 'A001',
        employment_status: 'active',
      });
      // The old phantom (profile-only) fields must NOT reach the staff table.
      expect(data.first_name).toBeUndefined();
      expect(data.last_name).toBeUndefined();
      expect(data.email).toBeUndefined();
      expect(data.job_title).toBeUndefined();
      expect(data.department_id).toBeUndefined();
      expect(data.is_teaching_staff).toBeUndefined();
      expect(data.date_of_joining).toBeUndefined();
    });

    it('rejects termination through generic PATCH so offboarding cannot be bypassed', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });

      await expect(
        service.update(
          'staff-1',
          't-1',
          {
            employment_status: 'terminated',
            termination_date: '2026-06-16T00:00:00.000Z',
          },
          tenantWideScope,
        ),
      ).rejects.toThrow(
        'Terminate staff through DELETE /staff/:id so identity access is revoked',
      );
      expect(prisma.staff.findFirst).not.toHaveBeenCalled();
      expect(prisma.staff.update).not.toHaveBeenCalled();
      expect(prisma.staff.updateManyAndReturn).not.toHaveBeenCalled();
    });
  });

  describe('findAll filter branches', () => {
    it('omits every optional filter from the where clause when none are supplied (all if-arms false)', async () => {
      await service.findAll({
        tenantId: 't-1',
        organizationScope: tenantWideScope,
      });

      const where = prisma.staff.findMany.mock.calls[0][0].where;
      expect(where).toEqual(
        expect.objectContaining({
          tenant_id: 't-1',
          deleted_at: null,
          users: { is: { tenant_id: 't-1' } },
        }),
      );
      expect(where.AND).toBeDefined();
      expect(where.organization_id).toBeUndefined();
      expect(where.employee_type).toBeUndefined();
      expect(where.employment_status).toBeUndefined();
      expect(where.department).toBeUndefined();
      expect(where.OR).toBeUndefined();
    });

    it('applies organizationId, employmentType, employmentStatus and department filters (truthy arms)', async () => {
      await service.findAll({
        tenantId: 't-1',
        organizationId: 'org-1',
        organizationScope: {
          tenantWide: false,
          organizationIds: ['org-1'],
        },
        employmentType: 'full_time',
        employmentStatus: 'active',
        department: 'Science',
      });

      const where = prisma.staff.findMany.mock.calls[0][0].where;
      expect(where).toMatchObject({
        tenant_id: 't-1',
        deleted_at: null,
        organization_id: 'org-1',
        employee_type: 'full_time',
        employment_status: 'active',
        department: 'Science',
      });
    });

    it('builds a case-insensitive OR search across staff_number, designation and full_name (search arm)', async () => {
      await service.findAll({ tenantId: 't-1', search: 'ada' });

      const where = prisma.staff.findMany.mock.calls[0][0].where;
      expect(where.OR).toEqual([
        { staff_number: { contains: 'ada', mode: 'insensitive' } },
        { designation: { contains: 'ada', mode: 'insensitive' } },
        {
          profiles: { full_name: { contains: 'ada', mode: 'insensitive' } },
        },
      ]);
    });

    it('filters the page AND the count by the users→subject_assignments relation when isTeachingStaff=true (no take cap)', async () => {
      await service.findAll({ tenantId: 't-1', isTeachingStaff: true });

      // Locking test: the teaching filter must be a DB-side relation filter over
      // the FULL assignment set — never a capped distinct-id materialization
      // (subject_assignments.findMany + take:1000) that truncates >1000-teacher
      // tenants and silently drops them from both the page and the total.
      expect(prisma.subject_assignments.findMany).not.toHaveBeenCalled();
      const where = prisma.staff.findMany.mock.calls[0][0].where;
      expect(where.users).toEqual({
        is: {
          tenant_id: 't-1',
          subject_assignments: { some: { tenant_id: 't-1' } },
        },
      });
      expect(where.user_id).toBeUndefined();
      // The identical where object drives the reported total, so the page and
      // the count reflect the same full population.
      expect(prisma.staff.count.mock.calls[0][0].where).toBe(where);
    });

    it('excludes staff whose user has no subject_assignments when isTeachingStaff=false (relation none filter, no cap)', async () => {
      await service.findAll({ tenantId: 't-1', isTeachingStaff: false });

      expect(prisma.subject_assignments.findMany).not.toHaveBeenCalled();
      const where = prisma.staff.findMany.mock.calls[0][0].where;
      expect(where.users).toEqual({
        is: {
          tenant_id: 't-1',
          subject_assignments: { none: { tenant_id: 't-1' } },
        },
      });
      expect(where.user_id).toBeUndefined();
      expect(prisma.staff.count.mock.calls[0][0].where).toBe(where);
    });

    it('leaves the teaching filter unconstrained when isTeachingStaff is undefined', async () => {
      await service.findAll({ tenantId: 't-1' });

      expect(prisma.subject_assignments.findMany).not.toHaveBeenCalled();
      const where = prisma.staff.findMany.mock.calls[0][0].where;
      expect(where.users).toEqual({ is: { tenant_id: 't-1' } });
      expect(where.user_id).toBeUndefined();
    });

    it('paginates using the supplied page/limit (skip = (page-1)*limit)', async () => {
      await service.findAll({ tenantId: 't-1', page: 3, limit: 20 });

      const call = prisma.staff.findMany.mock.calls[0][0];
      expect(call.take).toBe(20);
      expect(call.skip).toBe(40);
    });

    it('defaults page=1 and limit=50 when omitted (default-param arms)', async () => {
      const result = await service.findAll({ tenantId: 't-1' });

      const call = prisma.staff.findMany.mock.calls[0][0];
      expect(call.take).toBe(50);
      expect(call.skip).toBe(0);
      expect(result.meta).toEqual({ total: 0, page: 1, limit: 50 });
    });
  });

  describe('getStats derived counts', () => {
    it('derives nonTeaching from total minus teaching across the parallel counts', async () => {
      // total, active, onLeave, teaching, fullTime, partTime, contract
      prisma.staff.count
        .mockResolvedValueOnce(10) // total
        .mockResolvedValueOnce(7) // active
        .mockResolvedValueOnce(1) // onLeave
        .mockResolvedValueOnce(4) // teaching
        .mockResolvedValueOnce(6) // fullTime
        .mockResolvedValueOnce(3) // partTime
        .mockResolvedValueOnce(1); // contract

      const stats = await service.getStats('t-1');

      expect(stats).toEqual({
        total: 10,
        active: 7,
        onLeave: 1,
        teaching: 4,
        nonTeaching: 6,
        fullTime: 6,
        partTime: 3,
        contract: 1,
      });
    });

    it('counts teaching DB-side via the users→subject_assignments relation filter (no take cap)', async () => {
      await service.getStats('t-1');

      // Locking test: teaching is the 4th parallel count (total, active,
      // onLeave, teaching, ...). It must be a relation-filter count over the
      // FULL population — never a capped distinct-id list.
      expect(prisma.subject_assignments.findMany).not.toHaveBeenCalled();
      const teachingWhere = prisma.staff.count.mock.calls[3][0].where;
      expect(teachingWhere).toMatchObject({
        tenant_id: 't-1',
        deleted_at: null,
        users: {
          is: {
            tenant_id: 't-1',
            subject_assignments: { some: { tenant_id: 't-1' } },
          },
        },
      });
      // No user_id { in: [...] } cap drives the figure.
      expect(teachingWhere.user_id).toBeUndefined();
    });

    it('keeps an authenticated organization scope on every stats count', async () => {
      await service.getStats('t-1', 'school-a', {
        tenantWide: false,
        organizationIds: ['school-a'],
      });

      expect(prisma.staff.count).toHaveBeenCalledTimes(7);
      for (const [args] of prisma.staff.count.mock.calls) {
        expect(args.where).toMatchObject({
          tenant_id: 't-1',
          organization_id: 'school-a',
          deleted_at: null,
        });
      }
      expect(prisma.staff.count.mock.calls[3][0].where).toMatchObject({
        users: {
          is: {
            tenant_id: 't-1',
            subject_assignments: { some: { tenant_id: 't-1' } },
          },
        },
      });
    });

    it('reports the full teaching count for a >1000 population (DB-side, not truncated to the old cap)', async () => {
      // total, active, onLeave, teaching, fullTime, partTime, contract
      prisma.staff.count
        .mockResolvedValueOnce(5000) // total
        .mockResolvedValueOnce(4800) // active
        .mockResolvedValueOnce(50) // onLeave
        .mockResolvedValueOnce(3200) // teaching (> the old 1000 cap)
        .mockResolvedValueOnce(4000) // fullTime
        .mockResolvedValueOnce(700) // partTime
        .mockResolvedValueOnce(300); // contract

      const stats = await service.getStats('t-1');

      expect(stats.teaching).toBe(3200);
      expect(stats.nonTeaching).toBe(5000 - 3200);
    });
  });

  describe('findOne returns the row', () => {
    it('returns the resolved staff record', async () => {
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });

      const result = await service.findOne('staff-1', 't-1', tenantWideScope);

      expect(result).toEqual({ id: 'staff-1' });
    });
  });
});

describe('graph-work-and-leave D4 behaviour', () => {
  /** The service over a prisma double that records every model it touches. */
  const crud = () => {
    const updateUserById = jest
      .fn()
      .mockResolvedValue({ data: {}, error: null });
    const { proxy, touched } = recordAccess({
      staff: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'staff-1', user_id: 'user-1' }),
        update: jest.fn().mockResolvedValue({ id: 'staff-1' }),
        updateManyAndReturn: jest.fn().mockResolvedValue([{ id: 'staff-1' }]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      subject_assignments: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      classes: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      user_roles: {
        findMany: jest.fn().mockResolvedValue([{ role: 'admin' }]),
        groupBy: jest.fn().mockResolvedValue([{ role: 'teacher' }]),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        count: jest.fn().mockResolvedValue(0),
      },
      profiles: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      user_sessions: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      $executeRaw: jest.fn().mockResolvedValue(0),
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          { target_is_owner: false, owner_would_remain: false },
        ]),
      $transaction: jest.fn(function (this: unknown, operation: unknown) {
        return typeof operation === 'function'
          ? (operation as (tx: unknown) => unknown)(this)
          : Promise.all(operation as Promise<unknown>[]);
      }),
    });
    const service = new StaffCoreCrudService(
      proxy as never,
      {
        auth: { admin: { updateUserById } },
      } as never,
    );
    return {
      service,
      touched,
      staff: (proxy as unknown as { staff: Record<string, jest.Mock> }).staff,
    };
  };

  it('BP-EMPLOYMENT-CHANGE-AC-001 Concurrent term change is rejected on a stale base', async () => {
    // Given a staff member whose terms are effective-dated versions
    const w = createWorld();
    const base = {
      effective_from: '2026-01-01',
      reason: 'Hire',
      intent_id: intent(),
    };
    await w.wl.terms(
      S1,
      { expected_version: 0, ...base, compensation_ref: 'C1' },
      actor(ADMIN),
    );
    await w.wl.terms(
      S1,
      {
        expected_version: 1,
        effective_from: '2026-06-01',
        reason: 'Raise',
        intent_id: intent(),
        compensation_ref: 'C2',
      },
      actor(ADMIN),
    );
    // When the generic staff edit carries term fields and a base version
    const { service, touched, staff } = crud();
    await service.update('staff-1', 't-1', {
      designation: 'Senior Teacher',
      compensation_ref: 'C3',
      schedule_ref: 'S3',
      location_ref: 'L3',
      benefits_ref: 'B3',
      notice_ref: 'N3',
      expected_version: 2,
      effective_from: '2026-09-01',
    } as never);
    // Then only real staff columns are written, and the term history is never touched
    const data = staff.updateManyAndReturn.mock.calls[0][0].data as Record<
      string,
      unknown
    >;
    expect(Object.keys(data).sort()).toEqual(['designation', 'updated_at']);
    expect(touchedFeature43(touched)).toEqual([]);
    // And the versioned operation is the only path: a stale base is rejected with both versions
    const stale = await refused(
      () =>
        w.wl.terms(
          S1,
          {
            expected_version: 1,
            effective_from: '2026-09-01',
            reason: 'Late',
            intent_id: intent(),
          },
          actor(ADMIN),
        ),
      409,
      WL_CODES.TERMS_STALE_BASE,
    );
    expect(stale.details).toMatchObject({
      expected_version: 1,
      current_version: 2,
    });
    // And prior terms persist as readable history
    const history = (await w.wl.history(S1, {}, actor(ADMIN))).data;
    expect(history.map((v) => v.compensation_ref)).toEqual(['C2', 'C1']);
  });

  it('BP-EMPLOYMENT-CLOCK-MANUAL-AC-001 Manual entry records source, uncertainty and corrections', async () => {
    // Given manual entry is admitted and an entry was corrected
    const w = createWorld();
    await w.wl.capability(
      'MANUAL',
      { organization_id: O1, enabled: true },
      actor(ADMIN),
    );
    const mine = await w.wl.manual(
      {
        observed_at: '2026-03-09T07:55:00Z',
        uncertainty_seconds: 900,
        intent_id: intent(),
      },
      actor(U1),
    );
    await w.wl.manual(
      {
        observed_at: '2026-03-09T07:40:00Z',
        uncertainty_seconds: 300,
        corrects_id: mine.id,
        intent_id: intent(),
      },
      actor(U1),
    );
    // When the staff record is edited or the employee is offboarded
    const { service, touched, staff } = crud();
    await service.update('staff-1', 't-1', {
      designation: 'Teacher',
      observed_at: '2026-03-09T08:00:00Z',
      uncertainty_seconds: 0,
      source: 'MANUAL',
    } as never);
    await service.remove('staff-1', 't-1', 'admin-user');
    // Then neither path writes, reads or deletes time evidence
    expect(touchedFeature43(touched)).toEqual([]);
    expect(
      Object.keys(
        staff.updateManyAndReturn.mock.calls[0][0].data as object,
      ).sort(),
    ).toEqual(['designation', 'updated_at']);
    // And the original observation and its correction both stay readable
    const rows = w.rows('time_observations').filter((r) => r.staff_id === S1);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      source: 'MANUAL',
      uncertainty_seconds: 900,
      id: mine.id,
    });
    expect(rows[1]).toMatchObject({
      corrects_id: mine.id,
      uncertainty_seconds: 300,
    });
  });
});
