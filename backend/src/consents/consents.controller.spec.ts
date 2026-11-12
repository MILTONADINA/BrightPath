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

/**
 * Feature 83 scoped consent surface (BP-BLUEPRINT-0434-CONSENT-001).
 * D4 anchor: ConsentScopeController rows FR-007, FR-008 and US-83.5.
 */
describe('ConsentScopeController (feature 83 scoped consent)', () => {
  // Imported lazily so the legacy suite above stays independent of the new
  // module wiring (consent-scope.capabilities is applied by the integrator).
  /* eslint-disable @typescript-eslint/no-var-requires */
  const { ConsentScopeController } = require('./consent-scope.controller');
  const { ConsentScopeService } = require('./consent-scope.service');
  const {
    ConsentQueuedRecheckService,
    UnregisteredLawfulExceptionVerifier,
  } = require('./consent-queued-recheck.service');
  /* eslint-enable @typescript-eslint/no-var-requires */

  const reflector = new Reflector();
  const proto = ConsentScopeController.prototype;
  const user = { sub: 'guardian-user', tenant_id: 'tenant-a' } as any;
  const req = {
    organizationScope: { tenantWide: false, organizationIds: ['school-1'] },
  } as any;
  const registry = [
    {
      operation: 'reports.share_with_guardian',
      purpose: 'report_sharing',
      fields: ['grades'],
      audience: 'guardian',
      noticeVersion: 'notice-2',
    },
  ];
  const grantRow = {
    id: 'g1',
    tenant_id: 'tenant-a',
    organization_id: 'school-1',
    subject_kind: 'STUDENT',
    subject_ref: 'student-1',
    grantor_ref: 'guardian-user',
    authority: 'REPRESENTATIVE',
    age_basis: 'MINOR',
    purpose: 'report_sharing',
    fields: ['grades'],
    audience: 'guardian',
    notice_version: 'notice-2',
    granted_at: new Date(Date.now() - 60_000),
    withdrawn_at: null as Date | null,
    superseded_by: null,
    withdraw_intent_id: null as string | null,
    version: 1,
  };

  function makeDb() {
    const db: any = {
      consent_scope_grants: {
        findFirst: jest.fn().mockResolvedValue(grantRow),
        findFirstOrThrow: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn(),
      },
      student_guardians: { findFirst: jest.fn().mockResolvedValue({ id: 'l' }) },
      students: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-1' }),
      },
      audit_logs: { create: jest.fn() },
      $executeRaw: jest.fn(),
    };
    db.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(db));
    return db;
  }

  const ageResolver = {
    resolve: () => Promise.resolve({ basis: 'MINOR', policyVersion: 'lb08-t' }),
  };

  it('FR-007 every scoped consent route is deny-by-default (empty capability grants)', () => {
    for (const handler of ['grant', 'withdraw', 'check'] as const) {
      expect(
        reflector.getAllAndOverride(ROLES_KEY, [proto[handler], ConsentScopeController]),
      ).toEqual([]);
      expect(
        reflector.getAllAndOverride(SKIP_ROLES_KEY, [proto[handler], ConsentScopeController]),
      ).toBeUndefined();
    }
  });

  it('FR-007 check derives tenant from the principal and school from the authorizing scope', async () => {
    const db = makeDb();
    const controller = new ConsentScopeController(
      new ConsentScopeService(db, registry, ageResolver),
    );
    await expect(
      controller.check(user, req, {
        operation: 'reports.share_with_guardian',
        subject_kind: 'STUDENT',
        subject_ref: 'student-1',
      }),
    ).resolves.toEqual({ valid: true, code: null });
    expect(db.consent_scope_grants.findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: 'tenant-a',
      organization_id: { in: ['school-1'] },
    });
  });

  it('FR-007 an unregistered operation answers RELEASE.OPERATION.DISABLED', async () => {
    const controller = new ConsentScopeController(
      new ConsentScopeService(makeDb(), [], ageResolver),
    );
    await expect(
      controller.check(user, req, {
        operation: 'reports.share_with_guardian',
        subject_kind: 'STUDENT',
        subject_ref: 'student-1',
      }),
    ).rejects.toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
  });

  it('FR-007 a missing authorizing scope fails closed', () => {
    const controller = new ConsentScopeController(
      new ConsentScopeService(makeDb(), registry, ageResolver),
    );
    expect(() =>
      controller.check(user, {} as any, {
        operation: 'reports.share_with_guardian',
        subject_kind: 'STUDENT',
        subject_ref: 'student-1',
      }),
    ).toThrow(ForbiddenException);
  });

  it('FR-008 withdrawal through the route stops queued processing at the boundary', async () => {
    const db = makeDb();
    const withdrawnAt = new Date(Date.now() - 1000);
    db.consent_scope_grants.findFirstOrThrow.mockResolvedValue({
      ...grantRow,
      withdrawn_at: withdrawnAt,
      version: 2,
    });
    const controller = new ConsentScopeController(
      new ConsentScopeService(db, registry, ageResolver),
    );
    await expect(
      controller.withdraw(user, req, 'g1', { intent_id: 'w-1', expected_version: 1 }),
    ).resolves.toMatchObject({ id: 'g1', version: 2 });
    expect(db.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'consent.withdrawn' }),
      }),
    );

    db.consent_scope_grants.findFirst.mockResolvedValue({
      ...grantRow,
      withdrawn_at: withdrawnAt,
    });
    const queue = new ConsentQueuedRecheckService(
      db,
      new UnregisteredLawfulExceptionVerifier(),
    );
    await expect(
      queue.recheck(
        { tenantId: 'tenant-a', organizationId: 'school-1' },
        {
          subjectKind: 'STUDENT',
          subjectRef: 'student-1',
          purpose: 'report_sharing',
          fields: ['grades'],
          audience: 'guardian',
          noticeVersionAtEnqueue: 'notice-2',
          grantorRefAtEnqueue: 'guardian-user',
          lawfulExceptionRef: null,
        },
      ),
    ).resolves.toEqual({ run: false, code: 'CONSENT.GRANT.WITHDRAWN' });
  });

  it('US-83.5 a stale withdrawal version is refused and nothing is written', async () => {
    const db = makeDb();
    const controller = new ConsentScopeController(
      new ConsentScopeService(db, registry, ageResolver),
    );
    await expect(
      controller.withdraw(user, req, 'g1', { intent_id: 'w-2', expected_version: 7 }),
    ).rejects.toMatchObject({ code: 'CONSENT.GRANT.VERSION_STALE' });
    expect(db.consent_scope_grants.updateMany).not.toHaveBeenCalled();
    expect(db.audit_logs.create).not.toHaveBeenCalled();
  });

  it('US-83.5 an unrelated caller cannot withdraw and learns nothing about the grant', async () => {
    const db = makeDb();
    db.student_guardians.findFirst.mockResolvedValue(null);
    const controller = new ConsentScopeController(
      new ConsentScopeService(db, registry, ageResolver),
    );
    await expect(
      controller.withdraw(
        { sub: 'stranger', tenant_id: 'tenant-a' } as any,
        req,
        'g1',
        { intent_id: 'w-3', expected_version: 1 },
      ),
    ).rejects.toMatchObject({ code: 'CONSENT.GRANT.NOT_FOUND' });
    expect(db.consent_scope_grants.updateMany).not.toHaveBeenCalled();
  });
});
