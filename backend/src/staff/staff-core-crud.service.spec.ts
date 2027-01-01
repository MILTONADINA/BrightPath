import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { StaffCoreCrudService } from './staff-core-crud.service';
import { EmploymentRelationshipsExitService } from './employment-relationships-exit.service';
import {
  type ActiveReleaseProfile,
  bindStaffV1ProfileSource,
  STAFF_ACCOUNT_CORE_FIELDS,
  STAFF_ACCOUNT_DATA_CLASS,
} from './staff-v1-data-class.helper';
import { PrismaService } from '../prisma/prisma.service';
import { STAFF_DIRECTORY_SCALAR_SELECT } from './staff-directory-select';
import {
  NO_STAFF_ORGANIZATION_SCOPE,
  staffOrganizationScopeWhere,
  staffTenantRelationWhere,
} from './staff-organization-scope.helper';
import { randomUUID } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { RecruitmentCapability } from '../common/capabilities/recruitment.capabilities';
import { RecruitmentGrantSource } from '../recruitment/recruitment-capability.guard';
import { RecruitmentConversionService } from '../recruitment/recruitment-conversion.service';
import type { RequisitionActor } from '../recruitment/recruitment-requisition-model.helper';
import { noCanonicalGrants } from './no-canonical-grants.spec-helper';

describe('StaffCoreCrudService', () => {
  let service: StaffCoreCrudService;
  let prisma: any;
  let updateUserById: jest.Mock;
  let exitService: EmploymentRelationshipsExitService;
  const tenantWideScope = { tenantWide: true, organizationIds: [] };

  beforeEach(async () => {
    updateUserById = jest.fn().mockResolvedValue({ data: {}, error: null });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StaffCoreCrudService,
        EmploymentRelationshipsExitService,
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
            hr_exit_transitions: {
              findFirst: jest.fn(),
              updateMany: jest.fn().mockResolvedValue({ count: 1 }),
            },
            hr_employments: {
              findFirst: jest.fn(),
              updateMany: jest.fn().mockResolvedValue({ count: 1 }),
            },
            user_roles: {
              findMany: jest.fn().mockResolvedValue([{ role: 'admin' }]),
              groupBy: jest.fn().mockResolvedValue([{ role: 'admin' }]),
              deleteMany: jest.fn().mockResolvedValue({ count: 3 }),
              count: jest.fn().mockResolvedValue(0),
            },
            profiles: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
            // FR-004: staff mutations write their audit fact in-transaction.
            audit_logs: { create: jest.fn().mockResolvedValue({}) },
            user_sessions: {
              updateMany: jest
                .fn()
                .mockImplementation(({ where }: any) =>
                  Promise.resolve({ count: where.session_token ? 0 : 1 }),
                ),
              create: jest.fn().mockResolvedValue({}),
            },
            $executeRaw: jest.fn().mockResolvedValue(0),
            $queryRaw: jest.fn().mockResolvedValue([
              // One row serves the owner-continuity read and the feature-36
              // FR-003 authority-generation bump (RETURNING generation).
              {
                target_is_owner: false,
                owner_would_remain: false,
                generation: BigInt(1),
              },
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
    noCanonicalGrants(prisma);
    exitService = module.get(EmploymentRelationshipsExitService);
  });

  afterEach(() => jest.clearAllMocks());

  // US-17.2 / FR-013 (feature 17): DELETE /staff/:id no longer tombstones the
  // row. It schedules the cancellable exit; at its effective instant the fence
  // revokes this tenant's grants/sessions atomically and RETAINS every history
  // row. These tests schedule an exit whose instant is already due, so the
  // fence runs in the same call, and assert the same safety intents the old
  // immediate-delete tests protected.
  describe('remove (scheduled exit, fenced at the effective instant)', () => {
    const DUE = new Date('2026-01-01T00:00:00.000Z');
    const EXIT = {
      intentId: 'exit-intent-1',
      effectiveAt: DUE.toISOString(),
      reason: 'Resigned',
    };
    const transitionRow = {
      id: 'exit-1',
      tenant_id: 't-1',
      organization_id: 'org-1',
      employment_id: 'emp-1',
      state: 'scheduled',
      effective_at: DUE,
      actor_id: 'admin-user',
    };
    let schedule: jest.SpyInstance;

    beforeEach(() => {
      schedule = jest.spyOn(exitService, 'schedule').mockResolvedValue({
        id: 'exit-1',
        employment_id: 'emp-1',
        state: 'scheduled',
        effective_at: DUE,
      } as never);
      // No prior intent replay; the fence then reads the scheduled transition.
      prisma.hr_exit_transitions.findFirst.mockImplementation(
        ({ where }: { where: { intent_id?: string } }) =>
          Promise.resolve(where.intent_id ? null : transitionRow),
      );
      prisma.hr_employments.findFirst.mockResolvedValue({
        id: 'emp-1',
        staff_id: 'staff-1',
      });
    });

    it('blocks an admin from offboarding a higher-authority principal', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-principal',
        user_id: 'principal-user',
        organization_id: 'org-1',
      });
      prisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      prisma.user_roles.groupBy.mockResolvedValue([{ role: 'principal' }]);

      await expect(
        service.remove('staff-principal', 't-1', 'admin-user', EXIT),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.user_roles.groupBy).toHaveBeenCalledWith({
        by: ['role', 'organization_id'],
        where: { user_id: 'principal-user', tenant_id: 't-1' },
      });
      // Ceiling at scheduling time: nothing is scheduled, fenced or banned.
      expect(schedule).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.staff.updateMany).not.toHaveBeenCalled();
      expect(prisma.user_roles.deleteMany).not.toHaveBeenCalled();
      expect(updateUserById).not.toHaveBeenCalled();
    });

    it('rechecks a concurrently elevated target role inside the transaction', async () => {
      let inTransaction = false;
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: 'target-user',
        organization_id: 'org-1',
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
        service.remove('staff-1', 't-1', 'admin-user', EXIT),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: 'Serializable',
      });
      expect(prisma.staff.updateMany).not.toHaveBeenCalled();
      expect(prisma.user_roles.deleteMany).not.toHaveBeenCalled();
      // The transition stays 'scheduled' (never reported as fenced).
      expect(prisma.hr_exit_transitions.updateMany).not.toHaveBeenCalled();
    });

    it('retains the row: terminates employment_status and never tombstones or hard-deletes', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: 'user-1',
        organization_id: 'org-1',
      });

      await service.remove('staff-1', 't-1', 'admin-user', EXIT);

      // Regression: a HARD delete would cascade-wipe dependent HR/payroll rows;
      // FR-013 also retains the row itself (no deleted_at tombstone).
      expect(prisma.staff.deleteMany).not.toHaveBeenCalled();
      expect(prisma.staff.delete).not.toHaveBeenCalled();

      expect(prisma.staff.updateMany).toHaveBeenCalledTimes(1);
      const arg = prisma.staff.updateMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        id: 'staff-1',
        tenant_id: 't-1',
        organization_id: 'org-1',
      });
      expect(arg.data).toEqual({
        employment_status: 'terminated',
        updated_at: expect.any(Date),
      });
      expect(arg.data.deleted_at).toBeUndefined();
    });

    it('resolves the target with a tenant-scoped, not-already-deleted findFirst', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: 'user-1',
        organization_id: 'org-1',
      });

      await service.remove('staff-1', 't-1', 'admin-user', EXIT);

      expect(prisma.staff.findFirst).toHaveBeenNthCalledWith(1, {
        where: {
          id: 'staff-1',
          tenant_id: 't-1',
          deleted_at: null,
          ...staffTenantRelationWhere(
            't-1',
            staffOrganizationScopeWhere(NO_STAFF_ORGANIZATION_SCOPE),
          ),
        },
        select: { id: true, user_id: true, organization_id: true },
      });
    });

    it('returns the exit transition result (effected when the instant is due)', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: 'user-1',
        organization_id: 'org-1',
      });

      const result = await service.remove('staff-1', 't-1', 'admin-user', EXIT);

      expect(result).toEqual({
        transition_id: 'exit-1',
        employment_id: 'emp-1',
        staff_id: 'staff-1',
        state: 'effected',
        effective_at: DUE.toISOString(),
        fenced: true,
      });
      expect(schedule).toHaveBeenCalledWith(
        't-1',
        NO_STAFF_ORGANIZATION_SCOPE,
        'emp-1',
        {
          intent_id: 'exit-intent-1',
          effective_at: DUE.toISOString(),
          reason: 'Resigned',
        },
        'admin-user',
        expect.any(Date),
      );
    });

    it('REVOKES IDENTITY at the fence: drops tenant roles, archives the profile, ends sessions and deactivates teaching — atomically', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: 'user-1',
        organization_id: 'org-1',
      });

      await service.remove('staff-1', 't-1', 'admin-user', EXIT);

      // Regression (HIGH): a fired teacher must not keep their TEACHER grant
      // and go on reading class rosters / marking attendance from the app.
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
      // All of it in ONE transaction: a partial revocation is the bug.
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.$transaction.mock.calls[0][0]).toEqual(
        expect.any(Function),
      );
      expect(prisma.hr_exit_transitions.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'exit-1',
          tenant_id: 't-1',
          organization_id: 'org-1',
          state: 'scheduled',
        },
        data: { state: 'effected', fencing_event_ref: expect.any(String) },
      });
    });

    it('clears classes.class_teacher_id and terminates employment_status', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: 'user-1',
        organization_id: 'org-1',
      });

      await service.remove('staff-1', 't-1', 'admin-user', EXIT);

      expect(prisma.classes.updateMany).toHaveBeenCalledWith({
        where: { class_teacher_id: 'staff-1', tenant_id: 't-1' },
        data: { class_teacher_id: null, updated_at: expect.any(Date) },
      });
      expect(prisma.staff.updateMany).toHaveBeenCalledWith({
        where: { id: 'staff-1', tenant_id: 't-1', organization_id: 'org-1' },
        data: {
          employment_status: 'terminated',
          updated_at: expect.any(Date),
        },
      });
      expect(prisma.hr_employments.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'emp-1',
          tenant_id: 't-1',
          organization_id: 'org-1',
          status: 'active',
        },
        data: { status: 'ended', updated_at: expect.any(Date) },
      });
    });

    it('bans the Supabase auth user AFTER the transaction commits', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: 'user-1',
        organization_id: 'org-1',
      });

      await service.remove('staff-1', 't-1', 'admin-user', EXIT);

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
        organization_id: 'org-1',
      });
      // supabase-js resolves with { error }; it does not throw.
      updateUserById.mockResolvedValue({
        data: null,
        error: { message: 'supabase down' },
      });

      const result = await service.remove('staff-1', 't-1', 'admin-user', EXIT);

      expect(result).toMatchObject({ state: 'effected', fenced: true });
      expect(prisma.user_roles.deleteMany).toHaveBeenCalled();
    });

    it('survives a throwing Supabase admin client without losing the revocation', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: 'user-1',
        organization_id: 'org-1',
      });
      updateUserById.mockRejectedValue(new Error('network'));

      await expect(
        service.remove('staff-1', 't-1', 'admin-user', EXIT),
      ).resolves.toMatchObject({ state: 'effected', fenced: true });
      expect(prisma.user_roles.deleteMany).toHaveBeenCalled();
    });

    it('skips the identity ops when the staff row carries no linked user', async () => {
      prisma.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: null,
        organization_id: 'org-1',
      });

      await service.remove('staff-1', 't-1', 'admin-user', EXIT);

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
        service.remove('staff-x', 't-1', 'admin-user', EXIT),
      ).rejects.toThrow('Employment record not found');
      expect(schedule).not.toHaveBeenCalled();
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
      // The users relation must be a secret-stripped SELECT, never a raw
      // include (FR-017: the whole record is the minimized directory SELECT).
      expect(arg.include).toBeUndefined();
      expect(arg.select.users.select).toBeDefined();
      expect(arg.select.users.select.password_hash).toBeUndefined();
      expect(arg.select.users.select.two_factor_secret).toBeUndefined();
      expect(arg.select.users.select.settings).toBeUndefined();
      expect(arg.select.users.select.email).toBe(true);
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
        prisma.staff.findMany.mock.calls[0][0].select.users.select;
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
      expect(Array.from(prisma.staff.count.mock.calls).length).toBeGreaterThan(
        0,
      );
      for (const call of prisma.staff.count.mock.calls) {
        expect(call[0].where).toMatchObject({
          tenant_id: 't-1',
          deleted_at: null,
        });
      }
    });
  });

  describe('update', () => {
    // FR-017: the V1 floor rejects these HR fields outright (FR-017 specs);
    // this block proves the update mapping under a signed profile whose
    // staff_account row admits them.
    beforeEach(() =>
      bindStaffV1ProfileSource(
        () =>
          ({
            signed: true,
            dataClasses: [
              {
                data_class: STAFF_ACCOUNT_DATA_CLASS,
                admitted_fields: [
                  ...STAFF_ACCOUNT_CORE_FIELDS,
                  'designation',
                  'employment_type',
                  'department',
                  'compensation',
                  'national_id',
                  'bank_details',
                  'tax_and_statutory',
                  'employment_terms',
                  'employment_exit',
                ],
              },
            ],
          }) as ActiveReleaseProfile,
      ),
    );
    afterEach(() => bindStaffV1ProfileSource(null));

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
        // FR-017: the write returns only the minimized directory scalars.
        select: STAFF_DIRECTORY_SCALAR_SELECT,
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
          salary: 85000,
          national_id: '12345678',
          bank_account_number: '0011223344',
          tax_pin: 'A001',
        },
        tenantWideScope,
      );

      const data = prisma.staff.updateManyAndReturn.mock.calls[0][0].data;
      expect(data).toMatchObject({
        designation: 'Senior Teacher',
        employee_type: 'part_time',
        department: 'Science',
        salary: 85000,
        national_id: '12345678',
        bank_account_number: '0011223344',
        tax_pin: 'A001',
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

      // The refusal is synchronous, before any read or write (same contract as
      // the FR-017 data-class backstop in fr-017-staff-v1-data-class.spec).
      expect(() =>
        service.update(
          'staff-1',
          't-1',
          {
            employment_status: 'terminated',
            termination_date: '2026-06-16T00:00:00.000Z',
          },
          tenantWideScope,
        ),
      ).toThrow(
        // FR-013: an exit is scheduled through DELETE and fenced at its instant.
        'Schedule a staff exit through DELETE /staff/:id; access is fenced at its effective instant',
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

    it('builds a case-insensitive OR search across staff_number, full_name and work email only (search arm)', async () => {
      await service.findAll({ tenantId: 't-1', search: 'ada' });

      // FR-017: search matches only projected V1-floor fields, so a hit can
      // never disclose a value (e.g. designation) the response omits.
      const where = prisma.staff.findMany.mock.calls[0][0].where;
      expect(where.OR).toEqual([
        { staff_number: { contains: 'ada', mode: 'insensitive' } },
        {
          profiles: { full_name: { contains: 'ada', mode: 'insensitive' } },
        },
        {
          profiles: { email: { contains: 'ada', mode: 'insensitive' } },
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
      // Declared completeness (API pagination contract): an empty page is complete.
      expect(result.meta).toEqual({
        total: 0,
        page: 1,
        limit: 50,
        complete: true,
        hasMore: false,
      });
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

// D3 primitive anchor for BPA-RECRUITMENT hiring-to-employment conversion
// (features/feature-32-recruitment.md US-32.5 / FR-001, FR-002;
// BP-EMPLOYMENT-CONVERSION-AC-001). The real RecruitmentConversionService runs
// against an in-memory store of the offer/conversion tables only. staff,
// users, user_roles, sessions, payees and every other table throw on access,
// so a conversion that created a staff account, role grant, session or payee
// would fail this test.
describe('BP-EMPLOYMENT-CONVERSION primitive (RecruitmentConversionService)', () => {
  const TENANT = 'tenant-1';
  const SCHOOL_A = '0a000000-0000-4000-8000-00000000000a';
  const APPROVER_A = '1a000000-0000-4000-8000-0000000000a1';
  const APPROVER_B = '1b000000-0000-4000-8000-0000000000b1';
  const OFFER_1 = '7f000000-0000-4000-8000-000000000011';
  const OFFER_2 = '7f000000-0000-4000-8000-000000000012';
  const APPLICATION_1 = '6a000000-0000-4000-8000-000000000011';
  const APPLICATION_2 = '6a000000-0000-4000-8000-000000000012';
  const COMPLETE_INTENT = '5a1e0000-0000-4000-8000-000000000601';
  const ABANDON_INTENT = '5a1e0000-0000-4000-8000-000000000602';
  const RECOVER_INTENT = '5a1e0000-0000-4000-8000-000000000603';
  const CAPABILITY: RecruitmentCapability = 'recruitment.conversion.complete';

  type Row = Record<string, unknown>;
  type Where = Record<string, unknown>;

  const UNIQUE: Record<string, string[][]> = {
    recruitment_offers: [],
    recruitment_offer_operation_intents: [['tenant_id', 'intent_id']],
    recruitment_employment_relationships: [
      ['tenant_id', 'organization_id', 'offer_id'],
    ],
    recruitment_employment_conversions: [
      ['tenant_id', 'organization_id', 'offer_id'],
    ],
  };

  const acceptedOffer = (id: string, applicationId: string): Row => ({
    id,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    requisition_id: '3e000000-0000-4000-8000-000000000003',
    candidate_ref: null,
    application_id: applicationId,
    version_no: 1,
    supersedes_offer_id: null,
    compensation_min: '1200.00',
    compensation_max: '1500.00',
    currency: 'KES',
    start_date: new Date('2027-01-15T00:00:00Z'),
    terms_ref: 'offer-terms-2027-v1',
    terms_digest: 'a'.repeat(64),
    state: 'accepted',
    decision_evidence_ref: 'evidence-acceptance-letter-01',
    decided_at: new Date('2026-11-10T17:00:00Z'),
    issued_at: new Date('2026-11-10T15:00:00Z'),
  });

  /** Read before a conversion: a withdrawn application is never converted. */
  const openApplication = (id: string): Row => {
    const { tenant_id, organization_id } = acceptedOffer(OFFER_1, id);
    return { id, tenant_id, organization_id, status: 'offered' };
  };

  function conversionStore() {
    let state: Record<string, Row[]> = {
      recruitment_offers: [
        acceptedOffer(OFFER_1, APPLICATION_1),
        acceptedOffer(OFFER_2, APPLICATION_2),
      ],
      recruitment_applications: [
        openApplication(APPLICATION_1),
        openApplication(APPLICATION_2),
      ],
      recruitment_offer_operation_intents: [],
      recruitment_employment_relationships: [],
      recruitment_employment_conversions: [],
    };
    const queries: Array<{ table: string; where: Where }> = [];
    const touched: string[] = [];
    const matches = (row: Row, where: Where = {}) =>
      Object.entries(where).every(([key, value]) => {
        if (value === undefined) return true;
        if (value !== null && typeof value === 'object' && 'in' in value) {
          return (value as { in: unknown[] }).in.includes(row[key]);
        }
        return row[key] === value;
      });
    const unique = () =>
      Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
    const delegate = (table: string) => ({
      findFirst: async ({ where }: { where: Where }) => {
        queries.push({ table, where });
        return state[table].find((row) => matches(row, where)) ?? null;
      },
      create: async ({ data }: { data: Row }) => {
        for (const keys of UNIQUE[table] ?? []) {
          if (
            state[table].some((row) => keys.every((k) => row[k] === data[k]))
          ) {
            throw unique();
          }
        }
        const row: Row = {
          id: randomUUID(),
          ...(table === 'recruitment_employment_conversions'
            ? { employment_id: null }
            : {}),
          ...data,
        };
        state[table].push(row);
        return row;
      },
      update: async ({ where, data }: { where: Where; data: Row }) => {
        const hit = state[table].find((row) => matches(row, where));
        if (!hit) throw new Error(`${table} row missing`);
        Object.assign(hit, data);
        return hit;
      },
    });
    const delegates: Record<string, unknown> = {};
    const tables: Record<string, unknown> = new Proxy(delegates, {
      get(target, prop) {
        if (typeof prop !== 'string') return undefined;
        if (prop === '$transaction') {
          return async (cb: (tx: unknown) => Promise<unknown>) => {
            const snapshot = structuredClone(state);
            try {
              return await cb(tables);
            } catch (error) {
              state = snapshot;
              throw error;
            }
          };
        }
        if (prop in state) return (target[prop] ??= delegate(prop));
        if (prop === 'then' || prop === 'constructor') return undefined;
        touched.push(prop);
        throw new Error(`conversion touched a foreign table: ${prop}`);
      },
    });
    return {
      tables,
      queries,
      touched,
      rows: (table: string) => state[table],
    };
  }

  /** Grant source whose answer can change between attempts (authority is never cached). */
  class MutableGrantSource extends RecruitmentGrantSource {
    readonly granted = new Set<string>();
    calls = 0;
    capabilitiesOf(
      actor: RequisitionActor,
    ): Promise<readonly RecruitmentCapability[]> {
      this.calls += 1;
      return Promise.resolve(
        this.granted.has(actor.userId) ? [CAPABILITY] : [],
      );
    }
  }

  function conversionSetup() {
    const store = conversionStore();
    const prisma: PrismaService = Object.create(PrismaService.prototype);
    for (const prop of ['$transaction', ...Object.keys(UNIQUE)]) {
      Object.defineProperty(prisma, prop, { get: () => store.tables[prop] });
    }
    const audit = { logAwait: jest.fn(async () => undefined) };
    const auditService: AuditService = Object.assign(
      Object.create(AuditService.prototype),
      audit,
    );
    const grants = new MutableGrantSource();
    const conversions = new RecruitmentConversionService(
      prisma,
      auditService,
      grants,
    );
    const actor = (userId: string): RequisitionActor => ({
      tenantId: TENANT,
      userId,
      scope: { tenantWide: false, organizationIds: [SCHOOL_A] },
    });
    return { store, audit, grants, conversions, actor };
  }

  async function refusalCode(promise: Promise<unknown>): Promise<string> {
    try {
      await promise;
    } catch (error) {
      if (error instanceof DomainException) return error.code;
      throw error;
    }
    throw new Error('expected a refusal');
  }

  it('primitive: BP-EMPLOYMENT-CONVERSION-AC-001: Retry onboarding after ambiguous response and changed authority', async () => {
    const { store, audit, grants, conversions, actor } = conversionSetup();
    const employments = () =>
      store.rows('recruitment_employment_relationships');
    const conversionsOf = (offerId: string) =>
      store
        .rows('recruitment_employment_conversions')
        .filter((row) => row.offer_id === offerId);

    // Ambiguous response: the first completion commits but its response is lost.
    grants.granted.add(APPROVER_A);
    const first = await conversions.complete(actor(APPROVER_A), OFFER_1, {
      intent_id: COMPLETE_INTENT,
    });
    expect(first.state).toBe('completed');
    expect(employments()).toHaveLength(1);
    const auditAfterFirst = audit.logAwait.mock.calls.length;

    // The approver's authority changes in between: the retry by the same
    // intent_id is re-validated against CURRENT authority and refused (same
    // contract as recruitment-hiring.journey.spec and feature 32 failure table:
    // "Retry; new approver completes"), writing nothing.
    grants.granted.delete(APPROVER_A);
    expect(
      await refusalCode(
        conversions.complete(actor(APPROVER_A), OFFER_1, {
          intent_id: COMPLETE_INTENT,
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_CONVERSION_APPROVER_NOT_AUTHORIZED);
    expect(employments()).toHaveLength(1);
    expect(audit.logAwait.mock.calls.length).toBe(auditAfterFirst);
    // Once authorized again, the same intent reconciles to the one employment.
    grants.granted.add(APPROVER_A);
    const retried = await conversions.complete(actor(APPROVER_A), OFFER_1, {
      intent_id: COMPLETE_INTENT,
    });
    expect(retried).toEqual(first);
    expect(employments()).toHaveLength(1);
    expect(audit.logAwait.mock.calls.length).toBe(auditAfterFirst);
    // A differently keyed attempt never makes a second employment.
    expect(
      await refusalCode(
        conversions.complete(actor(APPROVER_A), OFFER_1, {
          intent_id: randomUUID(),
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_CONVERSION_ALREADY_COMPLETED);
    expect(employments()).toHaveLength(1);

    // Abandonment is explicit and creates no employment.
    const abandoned = await conversions.abandon(actor(APPROVER_A), OFFER_2, {
      intent_id: ABANDON_INTENT,
    });
    expect(abandoned).toMatchObject({
      offer_id: OFFER_2,
      state: 'abandoned',
      employment_id: null,
    });
    expect(employments()).toHaveLength(1);

    // Changed authority: the approver lost the capability, so recovery refuses
    // and writes nothing; the abandoned conversion stays recoverable.
    grants.granted.delete(APPROVER_A);
    const callsBefore = grants.calls;
    expect(
      await refusalCode(
        conversions.complete(actor(APPROVER_A), OFFER_2, {
          intent_id: RECOVER_INTENT,
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_CONVERSION_APPROVER_NOT_AUTHORIZED);
    expect(grants.calls).toBe(callsBefore + 1);
    expect(employments()).toHaveLength(1);
    expect(conversionsOf(OFFER_2)).toHaveLength(1);
    expect(conversionsOf(OFFER_2)[0].state).toBe('abandoned');
    expect(
      store
        .rows('recruitment_offer_operation_intents')
        .some((row) => row.intent_id === RECOVER_INTENT),
    ).toBe(false);

    // A currently authorized approver recovers it to exactly one employment on
    // the same conversion record.
    grants.granted.add(APPROVER_B);
    const recovered = await conversions.complete(actor(APPROVER_B), OFFER_2, {
      intent_id: RECOVER_INTENT,
    });
    expect(recovered.state).toBe('completed');
    expect(conversionsOf(OFFER_2)).toHaveLength(1);
    expect(conversionsOf(OFFER_2)[0].employment_id).toBe(
      recovered.employment_id,
    );
    expect(employments()).toHaveLength(2);
    expect(
      employments().filter((row) => row.offer_id === OFFER_2),
    ).toHaveLength(1);

    // No role grant, session, account or payee: the declared side effects are
    // zero, employment rows carry no access fields, and no foreign table
    // (staff, users, user_roles, payees, sessions) was ever touched.
    for (const result of [first, recovered]) {
      expect(result.side_effects).toEqual({
        roleGrants: 0,
        sessions: 0,
        accounts: 0,
        payees: 0,
      });
    }
    for (const employment of employments()) {
      expect(Object.keys(employment).sort()).toEqual(
        [
          'application_id',
          'candidate_ref',
          'id',
          'offer_id',
          'organization_id',
          'start_date',
          'tenant_id',
        ].sort(),
      );
    }
    expect(store.touched).toEqual([]);
    for (const { where } of store.queries) {
      expect(where.tenant_id).toBe(TENANT);
    }
  });
});
