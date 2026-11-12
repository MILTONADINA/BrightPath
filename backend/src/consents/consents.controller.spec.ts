import {
  ForbiddenException,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { ConsentsController } from './consents.controller';
import { ConsentsService } from './consents.service';

describe('ConsentsController', () => {
  let controller: ConsentsController;
  const tx = { $queryRaw: jest.fn(), $executeRaw: jest.fn() };
  const prisma = {
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
    user_roles: { findMany: jest.fn() },
    $transaction: jest.fn((callback: (client: typeof tx) => unknown) =>
      callback(tx),
    ),
  };
  const req = {
    user: { sub: 'user-controller-tag', tenant_id: 'tenant-controller-tag' },
  } as any;

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(
      (callback: (client: typeof tx) => unknown) => callback(tx),
    );
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ConsentsController],
      providers: [
        ConsentsService,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(ConsentsController);
  });

  it('is defined', () => expect(controller).toBeDefined());

  it('checks consent using the authenticated tenant', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{ id: 'active-tag' }]);
    await expect(controller.checkConsent(req, 'analytics')).resolves.toEqual({
      opted_in: true,
    });
    expect(JSON.stringify(prisma.$queryRaw.mock.calls[0])).toContain(
      'tenant-controller-tag',
    );
  });

  it('preserves a successful no-row consent check as false', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([]);
    await expect(controller.checkConsent(req, 'analytics')).resolves.toEqual({
      opted_in: false,
    });
  });

  it('propagates self-check lookup outages', async () => {
    prisma.$queryRaw.mockRejectedValueOnce(new Error('DB down'));
    await expect(controller.checkConsent(req, 'analytics')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('grants and revokes within authenticated tenant context', async () => {
    tx.$executeRaw.mockResolvedValue(1);
    tx.$queryRaw.mockResolvedValueOnce([]);
    await expect(
      controller.grantConsent(req, { type: 'marketing' }),
    ).resolves.toEqual({ success: true });

    tx.$executeRaw.mockReset().mockResolvedValue(1);
    await expect(
      controller.revokeConsent(req, { type: 'marketing' }),
    ).resolves.toEqual({ success: true });
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
  });

  it.each(['grantConsent', 'revokeConsent'] as const)(
    '%s rejects a JWT without trusted tenant context',
    async (method) => {
      await expect(
        controller[method]({ user: { sub: 'user-controller-tag' } } as any, {
          type: 'marketing',
        }),
      ).rejects.toThrow(ForbiddenException);
    },
  );

  it.each(['grantConsent', 'revokeConsent'] as const)(
    '%s propagates transition write errors',
    async (method) => {
      prisma.$transaction.mockRejectedValueOnce(new Error('write down'));
      await expect(
        controller[method](req, { type: 'marketing' }),
      ).rejects.toThrow(InternalServerErrorException);
    },
  );

  it('returns a non-empty batch result scoped to the authenticated tenant', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{ user_id: 'user-1-tag' }]);
    const result = await controller.batchCheckConsents(req, {
      userIds: ['user-1-tag', 'user-2-tag'],
      type: 'analytics',
    });
    expect(result).toHaveLength(2);
    expect(result).toEqual([
      { user_id: 'user-1-tag', opted_in: true },
      { user_id: 'user-2-tag', opted_in: false },
    ]);
    expect(JSON.stringify(prisma.$queryRaw.mock.calls[0])).toContain(
      'tenant-controller-tag',
    );
  });

  it('propagates batch lookup outages and rejects missing tenant context', async () => {
    prisma.$queryRaw.mockRejectedValueOnce({ code: 'DB_DOWN' });
    await expect(
      controller.batchCheckConsents(req, {
        userIds: ['user-1-tag'],
        type: 'analytics',
      }),
    ).rejects.toThrow(ServiceUnavailableException);
    await expect(
      controller.batchCheckConsents({ user: { sub: 'admin-tag' } } as any, {
        userIds: ['user-1-tag'],
        type: 'analytics',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  describe('RBAC metadata', () => {
    const reflector = new Reflector();
    const proto = ConsentsController.prototype;
    const skipRolesFor = (handler: keyof typeof proto) =>
      reflector.getAllAndOverride<boolean>(SKIP_ROLES_KEY, [
        proto[handler] as any,
        ConsentsController,
      ]);

    it.each(['checkConsent', 'grantConsent', 'revokeConsent'] as const)(
      'keeps authenticated self-service handler %s role-independent',
      (handler) => expect(skipRolesFor(handler)).toBe(true),
    );

    it('keeps batch-check behind its admin/principal role gate', () => {
      expect(skipRolesFor('batchCheckConsents')).toBeUndefined();
      expect(
        reflector.getAllAndOverride(ROLES_KEY, [
          proto.batchCheckConsents,
          ConsentsController,
        ]),
      ).toEqual([UserRole.ADMIN, UserRole.PRINCIPAL]);
    });
  });
});

// ---------------------------------------------------------------------------
// Feature 45 Test Coverage Map, D3 contract anchor (BP-BLUEPRINT-0715).
// ---------------------------------------------------------------------------
import {
  boundaryAllowsField,
  type BoundaryKind,
  type FieldGrant,
} from '../common/graph-alumni-directory-mentorship-policy-helper';

describe('graph-alumni-directory-mentorship D3 contract', () => {
  /** In-memory consent ledger behind the real controller + service. */
  function ledgerHarness() {
    const active = new Set<string>();
    const sqlOf = (args: unknown[]): { text: string; values: unknown[] } => {
      const first = args[0] as { strings?: string[]; values?: unknown[] } | string[];
      if (Array.isArray(first)) return { text: first.join(' '), values: args.slice(1) };
      return { text: (first.strings ?? []).join(' '), values: first.values ?? [] };
    };
    const keyOf = (values: unknown[]) => `${values[0]}|${values[1]}|${values[2]}`;
    const tx = {
      $queryRaw: jest.fn(async (...args: unknown[]) => {
        const { text, values } = sqlOf(args);
        if (text.includes('granted = true')) return active.has(keyOf(values)) ? [{ id: 'c' }] : [];
        return [];
      }),
      $executeRaw: jest.fn(async (...args: unknown[]) => {
        const { text, values } = sqlOf(args);
        if (text.includes('pg_advisory_xact_lock')) return 0;
        if (text.includes('UPDATE')) return active.delete(keyOf(values)) ? 1 : 0;
        if (text.includes('INSERT') && text.includes('granted, granted_at')) {
          // INSERT values order: user, tenant, type -> normalise to tenant|user|type
          active.add(`${values[1]}|${values[0]}|${values[2]}`);
        }
        return 1;
      }),
    };
    const prisma = {
      // checkConsent: values are tenant, user, type
      $queryRaw: jest.fn(async (...args: unknown[]) => {
        const { values } = sqlOf(args);
        return active.has(keyOf(values)) ? [{ id: 'c' }] : [];
      }),
      $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
      user_roles: { findMany: jest.fn().mockResolvedValue([]) },
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ctrl = new ConsentsController(new ConsentsService(prisma as any));
    return { ctrl, prisma, tx };
  }

  it('BP-BLUEPRINT-0715-AC-001 Withdrawal applies to every boundary', async () => {
    const { ctrl, prisma } = ledgerHarness();
    const alumnus = { user: { sub: '00000000-0000-4000-8000-0000000000a1', tenant_id: '00000000-0000-4000-8000-0000000000f1' } } as any;
    const other = { user: { sub: '00000000-0000-4000-8000-0000000000a2', tenant_id: alumnus.user.tenant_id } } as any;

    await ctrl.grantConsent(alumnus, { type: 'alumni_directory' } as any);
    await ctrl.grantConsent(other, { type: 'alumni_directory' } as any);
    await expect(ctrl.checkConsent(alumnus, 'alumni_directory')).resolves.toEqual({ opted_in: true });

    // Withdrawal is self-service and binds to the token identity and tenant.
    await expect(ctrl.revokeConsent(alumnus, { type: 'alumni_directory' } as any)).resolves.toEqual({ success: true });
    // The very next boundary read applies it: no cached opt-in survives.
    await expect(ctrl.checkConsent(alumnus, 'alumni_directory')).resolves.toEqual({ opted_in: false });
    // ...and only the withdrawing alumnus is affected.
    await expect(ctrl.checkConsent(other, 'alumni_directory')).resolves.toEqual({ opted_in: true });
    const calls = prisma.$queryRaw.mock.calls;
    const checkSql = (calls[calls.length - 1][0] as unknown as string[]).join(' ');
    expect(checkSql).toContain('revoked_at IS NULL');
    expect(checkSql).toContain('tenant_id =');

    // The same current restriction holds at every directory boundary; an
    // alumni label (STAFF audience on a revoked grant) never re-admits it.
    const at = new Date('2026-11-10T12:00:00Z');
    const withdrawn: FieldGrant = {
      field: 'EMPLOYER', audience: 'STAFF', purpose: 'DIRECTORY',
      windowStart: new Date('2026-01-01T00:00:00Z'), windowEnd: null, revokedAt: new Date('2026-11-10T11:59:00Z'),
    };
    const boundaries: BoundaryKind[] = ['LOOKUP', 'SEARCH', 'COUNT', 'EXPORT', 'CACHE', 'QUEUED_COMMUNICATION'];
    for (const b of boundaries) {
      expect(
        boundaryAllowsField(b, { grants: [withdrawn], discoverySuspended: false, relationshipActive: true }, 'EMPLOYER', 'STAFF', 'DIRECTORY', at),
      ).toBe(false);
      // audience change, removed relationship and compromise deny too.
      const live = { ...withdrawn, revokedAt: null };
      expect(boundaryAllowsField(b, { grants: [live], discoverySuspended: false, relationshipActive: true }, 'EMPLOYER', 'SAME_SCHOOL_ALUMNI', 'DIRECTORY', at)).toBe(false);
      expect(boundaryAllowsField(b, { grants: [live], discoverySuspended: false, relationshipActive: false }, 'EMPLOYER', 'STAFF', 'DIRECTORY', at)).toBe(false);
      expect(boundaryAllowsField(b, { grants: [live], discoverySuspended: true, relationshipActive: true }, 'EMPLOYER', 'STAFF', 'DIRECTORY', at)).toBe(false);
    }
  });
});
