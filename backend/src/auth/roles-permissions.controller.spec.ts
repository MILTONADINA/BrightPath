import { Test, TestingModule } from '@nestjs/testing';
import { RolesPermissionsController } from './roles-permissions.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { CheckRolePermissionDto } from './dto/check-role-permission.dto';
import {
  BASELINE_THREAT_CLASSES,
  SHARED_DEVICE_SENSITIVE_THREATS,
  TRUST_BOUNDARIES,
  evaluateJourneyAdmission,
  evaluateMissingInventory,
  securityLifecycleState,
} from '../common/graph-security-principal-threat-policy-helper';

/**
 * Regression coverage for R5-15 / R5-16: POST /auth/roles/permissions/check must
 * evaluate the body-supplied userId ONLY within the caller's tenant. The
 * service-role Prisma client bypasses RLS, so an unscoped user_roles.findMany let
 * a tenant-A admin pass a tenant-B UUID and read that user's cross-tenant
 * privilege profile (allowed:true => platform_admin) as a permission oracle.
 *
 * R4-16 (getIdentityByUsername / getIdentity tenant-scoping) must stay intact.
 */
describe('RolesPermissionsController', () => {
  let controller: RolesPermissionsController;

  const prisma = {
    user_roles: { findMany: jest.fn(), findFirst: jest.fn() },
    profiles: { findFirst: jest.fn() },
  };

  // tenant comes from the signed JWT, never the client body.
  const req = {
    user: { sub: 'admin-A', tenant_id: 't-A' },
    organizationScope: { tenantWide: true, organizationIds: [] },
  } as never;

  const dto = (
    over: Partial<CheckRolePermissionDto> = {},
  ): CheckRolePermissionDto => ({
    userId: 'target-user',
    action: 'read',
    entityType: 'students',
    ...over,
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RolesPermissionsController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(RolesPermissionsController);
  });

  afterEach(() => jest.clearAllMocks());

  describe('checkPermission (R5-15 / R5-16)', () => {
    it('scopes the user_roles lookup to the caller tenant + global rows', async () => {
      prisma.user_roles.findFirst.mockResolvedValue({ id: 'grant-1' });

      await controller.checkPermission(req, dto());

      expect(prisma.user_roles.findFirst).toHaveBeenCalledTimes(1);
      const where = prisma.user_roles.findFirst.mock.calls[0][0].where;
      // Without the tenant_id scope this is a cross-tenant enumeration.
      expect(where).toEqual(
        expect.objectContaining({
          user_id: 'target-user',
          OR: [{ tenant_id: 't-A' }],
          role: { in: expect.arrayContaining(['owner']) },
        }),
      );
      // INV-AUTHZ-350: a platform label is no authority inside a tenant.
      expect(where.role.in).not.toContain('platform_admin');
    });

    it('does NOT leak a cross-tenant platform_admin (target out of tenant => deny)', async () => {
      // A target whose only roles live in another tenant resolves zero rows
      // under the scoped query, so the platform_admin short-circuit is unreachable.
      prisma.user_roles.findFirst.mockResolvedValue(null);

      const result = await controller.checkPermission(
        req,
        dto({ userId: 'tenant-B-superadmin' }),
      );

      expect(result).toEqual({ allowed: false, reason: 'Permission denied' });
    });

    it('restricts a school-scoped evaluator to grants from the same school', async () => {
      prisma.user_roles.findFirst.mockResolvedValue(null);
      const schoolReq = {
        user: { sub: 'admin-A', tenant_id: 't-A' },
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-A'],
        },
      } as never;

      await controller.checkPermission(schoolReq, dto());

      expect(prisma.user_roles.findFirst).toHaveBeenCalledWith({
        where: expect.objectContaining({
          user_id: 'target-user',
          organization_id: { in: ['school-A'] },
        }),
        select: { id: true },
      });
    });

    // The double applies the query's user, tenant and role terms, so the answer
    // follows what is asked for rather than what the mock was told to return.
    it.each([
      ['a tenant-filed platform_admin row', 'platform_admin', 't-A', false],
      ['a global platform_admin row', 'platform_admin', null, false],
      ['a tenant owner row (control)', 'owner', 't-A', true],
    ])(
      'INV-AUTHZ-350: a permission check for a target holding %s',
      async (_name, role, tenantId, allowed) => {
        const row = { id: 'held', user_id: 'target-user', role, tenantId };
        prisma.user_roles.findFirst.mockImplementation(
          ({
            where,
          }: {
            where: {
              user_id: string;
              OR: Array<{ tenant_id: string | null }>;
              role: { in: string[] };
            };
          }) =>
            Promise.resolve(
              where.user_id === row.user_id &&
                where.OR.some((term) => term.tenant_id === row.tenantId) &&
                where.role.in.includes(row.role)
                ? { id: row.id }
                : null,
            ),
        );

        const result = await controller.checkPermission(req, dto());

        expect(result.allowed).toBe(allowed);
      },
    );

    it('grants per-entity permission for an in-tenant role', async () => {
      prisma.user_roles.findFirst.mockResolvedValue({ id: 'teacher-grant' });

      const result = await controller.checkPermission(
        req,
        dto({ action: 'read', entityType: 'students' }),
      );

      expect(result).toEqual({ allowed: true });
    });

    it('denies an action the in-tenant role does not cover', async () => {
      prisma.user_roles.findFirst.mockResolvedValue(null);

      const result = await controller.checkPermission(
        req,
        dto({ action: 'delete', entityType: 'students' }),
      );

      expect(result).toEqual({ allowed: false, reason: 'Permission denied' });
    });

    it('refuses without hitting the DB when the caller has no tenant', async () => {
      const noTenant = { user: { sub: 'admin-A' } } as never;

      const result = await controller.checkPermission(noTenant, dto());

      expect(result).toEqual({ allowed: false, reason: 'Permission denied' });
      expect(prisma.user_roles.findFirst).not.toHaveBeenCalled();
    });

    it('INV-TRUTH-004: finds an authorizing role beyond a 100-row prefix', async () => {
      prisma.user_roles.findMany.mockResolvedValue(
        Array.from({ length: 100 }, () => ({ role: 'parent' })),
      );
      prisma.user_roles.findFirst.mockResolvedValue({ id: 'late-principal' });

      const result = await controller.checkPermission(
        req,
        dto({ action: 'update', entityType: 'students' }),
      );

      expect(result).toEqual({ allowed: true });
      expect(
        prisma.user_roles.findFirst.mock.calls[0][0].where.role.in,
      ).toEqual(expect.arrayContaining(['principal']));
    });
  });

  describe('getIdentityByUsername (R4-16 must stay intact)', () => {
    it('binds the caller tenant_id and 400s on an empty username', async () => {
      prisma.profiles.findFirst.mockResolvedValue({
        id: 'i-1',
        email: 'jdoe@x.io',
        full_name: 'J Doe',
        tenant_id: 't-A',
      });

      await controller.getIdentityByUsername(req, 'jdoe@x.io');
      const where = prisma.profiles.findFirst.mock.calls[0][0].where;
      expect(where.tenant_id).toBe('t-A');

      await expect(
        controller.getIdentityByUsername(req, '   '),
      ).rejects.toThrow('username is required');
    });
  });

  describe('getIdentity (R4-16 must stay intact)', () => {
    it('scopes the by-id lookup to the caller tenant', async () => {
      prisma.profiles.findFirst.mockResolvedValue(null);

      await controller.getIdentity(req, 'some-uuid');
      const where = prisma.profiles.findFirst.mock.calls[0][0].where;
      expect(where).toEqual({ id: 'some-uuid', tenant_id: 't-A' });
    });

    it('cannot resolve a sibling-school identity', async () => {
      prisma.profiles.findFirst.mockResolvedValue(null);
      const schoolReq = {
        user: { sub: 'admin-A', tenant_id: 't-A' },
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-A'],
        },
      } as never;

      await controller.getIdentity(schoolReq, 'school-B-user');

      expect(prisma.profiles.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'school-B-user',
          tenant_id: 't-A',
          organization_id: { in: ['school-A'] },
        },
        select: { id: true, email: true, full_name: true, tenant_id: true },
      });
    });

    it('returns null without a DB hit when caller has no tenant', async () => {
      const noTenant = { user: { sub: 'admin-A' } } as never;

      const result = await controller.getIdentity(noTenant, 'some-uuid');

      expect(result).toBeNull();
      expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
    });
  });
});

/**
 * BPB-SECURITY-PRINCIPAL-THREAT D4 surface (US-82.1, BP-BLUEPRINT-0416/0417).
 * POST /auth/roles/permissions/check is ADVISORY: it reports whether a live
 * grant row covers (entityType, action) and creates nothing. It fails closed
 * on a missing action/entity type, never matches a role outside the matrix,
 * and no document-status or journey field on the body can turn it into
 * authority.
 */
describe('BPB-SECURITY-PRINCIPAL-THREAT surface', () => {
  const prisma = {
    user_roles: { findFirst: jest.fn(), findMany: jest.fn() },
  };
  const controller = new RolesPermissionsController(prisma as never);
  const req = {
    user: { sub: 'admin-A', tenant_id: 't-A' },
    organizationScope: { tenantWide: false, organizationIds: ['school-A'] },
  } as never;

  beforeEach(() => {
    prisma.user_roles.findFirst.mockReset();
    prisma.user_roles.findMany.mockReset();
  });

  it('BP-BLUEPRINT-0416-AC-001 Approved security draft heading without journey evidence confers nothing', async () => {
    prisma.user_roles.findFirst.mockResolvedValue(null);
    const body = {
      userId: 'target-user',
      action: 'read',
      entityType: 'students',
      // Document-status fields a client might send: never authority.
      documentStatus: 'APPROVED',
      securitySpecHeading: 'Approved security baseline',
      releaseReady: true,
      capabilityCreated: true,
    } as unknown as CheckRolePermissionDto;

    const result = await controller.checkPermission(req, body);

    // No live grant row -> denied; the response is advisory and carries no
    // capability, release or status field back.
    expect(result).toEqual({ allowed: false, reason: 'Permission denied' });
    expect(Object.keys(result).sort()).toEqual(['allowed', 'reason']);
    // The only read is the live grant row, under explicit tenant + school
    // predicates; no status field reached the query.
    expect(prisma.user_roles.findFirst).toHaveBeenCalledTimes(1);
    const where = prisma.user_roles.findFirst.mock.calls[0][0].where;
    expect(Object.keys(where).sort()).toEqual([
      'OR',
      'organization_id',
      'role',
      'user_id',
    ]);
    expect(where.OR).toEqual([{ tenant_id: 't-A' }]);
    expect(where.organization_id).toEqual({ in: ['school-A'] });
    expect(JSON.stringify(where)).not.toMatch(/APPROVED|Approved|release/);

    // The lifecycle policy agrees: the approved heading creates no capability,
    // keeps release blocked and names the absent journey evidence.
    const lifecycle = securityLifecycleState({
      requirementId: 'BP-BLUEPRINT-0416-001',
      journeyId: 'roles.permission_check',
      documentStatus: 'APPROVED',
      inventory: null,
      journeyEvidenceRef: null,
      acceptedDecisionRef: null,
    });
    expect(lifecycle.capabilityCreated).toBe(false);
    expect(lifecycle.releaseReady).toBe(false);
    expect(lifecycle.documentStatusConsidered).toBe(false);
    expect(lifecycle.missing).toEqual(
      expect.arrayContaining([
        'journey_threat_inventory',
        'journey_evidence',
        'accepted_decision',
      ]),
    );
  });

  it('BP-BLUEPRINT-0417-AC-001 Health-data journey on a shared device without an inventory is caught before admission', async () => {
    const healthCheck = (over: Record<string, unknown>) =>
      ({
        userId: 'nurse-user',
        action: 'read',
        entityType: 'health_records',
        deviceContext: 'SHARED_DEVICE',
        journeyId: 'nurse.clinic_visit',
        ...over,
      }) as unknown as CheckRolePermissionDto;

    // Missing or blank entity type / action: fail closed before any DB read.
    for (const over of [
      { entityType: undefined },
      { entityType: '   ' },
      { action: undefined },
      { action: '' },
    ]) {
      await expect(
        controller.checkPermission(req, healthCheck(over)),
      ).resolves.toEqual({ allowed: false, reason: 'Permission denied' });
    }
    expect(prisma.user_roles.findFirst).not.toHaveBeenCalled();

    // An inherited object key is not an entity: no crash, no wildcard.
    prisma.user_roles.findFirst.mockResolvedValue(null);
    for (const entityType of ['constructor', '__proto__', 'toString']) {
      await expect(
        controller.checkPermission(req, healthCheck({ entityType })),
      ).resolves.toEqual({ allowed: false, reason: 'Permission denied' });
    }

    // An unknown role (a "nurse" row the matrix does not define) is never in
    // the role set, so a health-record check is decided by matrix roles only.
    prisma.user_roles.findFirst.mockReset().mockResolvedValue(null);
    await expect(
      controller.checkPermission(req, healthCheck({})),
    ).resolves.toEqual({ allowed: false, reason: 'Permission denied' });
    const roles: string[] =
      prisma.user_roles.findFirst.mock.calls[0][0].where.role.in;
    expect(roles).not.toContain('nurse');
    expect(roles.sort()).toEqual(['owner']);

    // Specification review: with no inventory the custody and disclosure
    // threats are named and admission is refused without a capability owner.
    const missing = evaluateMissingInventory('nurse.clinic_visit');
    expect(missing.admitted).toBe(false);
    expect(missing.refusals).toEqual(
      expect.arrayContaining(['NO_CAPABILITY_OWNER', 'MISSING_THREAT']),
    );
    expect(missing.missingThreats).toEqual(
      expect.arrayContaining([...SHARED_DEVICE_SENSITIVE_THREATS]),
    );

    // Adding the inventory with a review receipt lets admission proceed...
    const admitted = evaluateJourneyAdmission({
      journeyId: 'nurse.clinic_visit',
      version: 1,
      assets: ['HEALTH_RECORD'],
      actors: ['nurse'],
      subjects: [{ kind: 'student', minor: true }],
      deviceContexts: ['SHARED_DEVICE'],
      threats: [...BASELINE_THREAT_CLASSES, ...SHARED_DEVICE_SENSITIVE_THREATS],
      boundariesCrossed: [TRUST_BOUNDARIES[0].name],
      capabilityOwner: 'health',
      reviewReceipt: 'review-receipt-1',
    });
    expect(admitted.admitted).toBe(true);
    // ...but admission is still not authority: the advisory check stays a
    // live-grant read and denies while no grant row exists.
    prisma.user_roles.findFirst.mockReset().mockResolvedValue(null);
    await expect(
      controller.checkPermission(
        req,
        healthCheck({ inventoryAdmitted: true, reviewReceipt: 'r-1' }),
      ),
    ).resolves.toEqual({ allowed: false, reason: 'Permission denied' });
  });
});
