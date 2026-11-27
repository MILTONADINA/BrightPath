import { Test, TestingModule } from '@nestjs/testing';
import { QueueStatusController } from './queue-status.controller';
import { QueueStatusService } from './queue-status.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { APP_ROLES } from '../auth/app-roles';
import {
  ACTOR,
  TENANT,
  makeWebhookPrisma,
} from '../integrations/testing/webhook-prisma.fixture';
import { PROVIDER_SANDBOX_CASES } from './provider-sandbox-case.helper';
import { ProviderSandboxRecorderService } from './provider-sandbox-recorder.service';
import { ProviderSandboxRecordsController } from './provider-sandbox-records.controller';

// Authorization is enforced by SupabaseGuard + RolesGuard; this spec covers the
// controller's delegation of BOTH authorization inputs (tenant + normalized
// roles) to QueueStatusService, which decides the scope fail-closed.
describe('QueueStatusController', () => {
  let controller: QueueStatusController;
  const getStatus = jest.fn();

  const snapshot = {
    pending: 3,
    processing: 1,
    failed: 2,
    recentFailures: [
      {
        id: 'job-1',
        queue: 'sms',
        name: 'send-sms',
        attempts: 3,
        last_error: 'gateway timeout',
        updated_at: new Date('2026-06-11T00:00:00Z'),
      },
    ],
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    getStatus.mockResolvedValue(snapshot);

    const module: TestingModule = await Test.createTestingModule({
      controllers: [QueueStatusController],
      providers: [{ provide: QueueStatusService, useValue: { getStatus } }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<QueueStatusController>(QueueStatusController);
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('scopes the status to the caller tenant and returns the snapshot', async () => {
    const req = {
      user: { sub: 'u1', tenant_id: 'tenant-1' },
      userRoles: [APP_ROLES.ADMIN],
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as never;
    const result = await controller.getStatus(req);
    // FR-011 (feature 95): only the signed identity is forwarded; the
    // guard-derived role labels and organization scope are never authority.
    expect(getStatus).toHaveBeenCalledWith({
      tenantId: 'tenant-1',
      userId: 'u1',
    });
    expect(Object.keys(getStatus.mock.calls[0][0]).sort()).toEqual([
      'tenantId',
      'userId',
    ]);
    expect(result).toBe(snapshot);
  });

  // The controller must NOT collapse a tenant-less caller into "global scope".
  // The service resolves the caller's capability rows and denies a caller
  // without a global control-plane row (FR-011).
  it('forwards the caller roles for a tenant-less caller', async () => {
    const req = {
      user: { sub: 'u1' },
      userRoles: [APP_ROLES.ADMIN],
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as never;
    await controller.getStatus(req);
    // FR-011 (feature 95): only the signed identity is forwarded; the
    // guard-derived role labels and organization scope are never authority.
    expect(getStatus).toHaveBeenCalledWith({
      tenantId: undefined,
      userId: 'u1',
    });
    expect(Object.keys(getStatus.mock.calls[0][0]).sort()).toEqual([
      'tenantId',
      'userId',
    ]);
  });

  it('forwards platform_admin for the legitimate global-view caller', async () => {
    const req = {
      user: { sub: 'u-platform' },
      userRoles: [APP_ROLES.PLATFORM_ADMIN],
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as never;
    await controller.getStatus(req);
    // FR-011 (feature 95): only the signed identity is forwarded; the
    // guard-derived role labels and organization scope are never authority.
    expect(getStatus).toHaveBeenCalledWith({
      tenantId: undefined,
      userId: 'u-platform',
    });
    expect(Object.keys(getStatus.mock.calls[0][0]).sort()).toEqual([
      'tenantId',
      'userId',
    ]);
  });

  it('never invents a role set when RolesGuard attached none', async () => {
    const req = { user: { sub: 'u1' } } as never;
    await controller.getStatus(req);
    expect(getStatus).toHaveBeenCalledWith({
      tenantId: undefined,
      roles: undefined,
      userId: 'u1',
      organizationScope: undefined,
    });
  });

  // Feature 76 US-76.4 (BP-BLUEPRINT-0462-AC-001, D4 anchor): the read-only
  // sandbox records route returns one row per recorded case, each with its
  // own expected and observed outcome, tenant-scoped and bounded.
  it('exposes each recorded sandbox denial and reconciliation independently', async () => {
    const prisma = makeWebhookPrisma();
    const recorder = new ProviderSandboxRecorderService(prisma as never);
    await recorder.runAndRecord(TENANT, ACTOR, 'sandbox', [
      ...PROVIDER_SANDBOX_CASES,
      // One drifted case must stay visible on its own row.
      {
        id: 'drifted_case',
        expected: 'DENIED',
        run: () => ({ outcome: 'RECONCILED', reason: 'allowed' }),
      },
    ]);
    const recorded = (
      prisma.provider_sandbox_case_records.createMany.mock.calls[0][0]
        .data as Array<Record<string, unknown>>
    ).map((r, i) => ({
      id: `rec-${String(i).padStart(3, '0')}`,
      run_id: r.run_id,
      case_id: r.case_id,
      environment: r.environment,
      expected_outcome: r.expected_outcome,
      observed_outcome: r.observed_outcome,
      reason_class: r.reason_class,
      matched: r.matched,
      real_effect: r.real_effect,
      recorded_at: new Date('2026-11-10T00:00:00Z'),
    }));
    prisma.provider_sandbox_case_records.findMany.mockResolvedValue(recorded);

    const recordsController = new ProviderSandboxRecordsController(recorder);
    const page = await recordsController.list(
      { limit: 100 } as never,
      {
        user: { sub: 'u1', tenant_id: TENANT },
      } as never,
    );

    const query =
      prisma.provider_sandbox_case_records.findMany.mock.calls[0][0];
    expect(query.where).toEqual({ tenant_id: TENANT });
    expect(query.take).toBe(101);
    expect(page.next_cursor).toBeNull();
    expect(page.data).toHaveLength(PROVIDER_SANDBOX_CASES.length + 1);
    expect(new Set(page.data.map((r) => r.case_id)).size).toBe(
      page.data.length,
    );

    for (const c of PROVIDER_SANDBOX_CASES) {
      const row = page.data.find((r) => r.case_id === c.id);
      expect(row).toMatchObject({
        expected_outcome: c.expected,
        observed_outcome: c.expected,
        matched: true,
        real_effect: false,
      });
    }
    const denials = page.data
      .filter((r) => r.observed_outcome === 'DENIED')
      .map((r) => r.case_id);
    const reconciliations = page.data
      .filter((r) => r.observed_outcome === 'RECONCILED')
      .map((r) => r.case_id);
    expect(denials).toEqual(
      expect.arrayContaining([
        'wrong_account',
        'replay',
        'quota_exhaustion',
        'subscription_revocation',
      ]),
    );
    expect(reconciliations).toEqual(
      expect.arrayContaining(['callback_before_request', 'duplicate_callback']),
    );
    // The drifted case is reported on its own row without hiding the others.
    expect(page.data.find((r) => r.case_id === 'drifted_case')).toMatchObject({
      expected_outcome: 'DENIED',
      observed_outcome: 'RECONCILED',
      matched: false,
    });
    expect(page.data.filter((r) => r.matched === false)).toHaveLength(1);

    // A caller without a tenant never reaches the records.
    prisma.provider_sandbox_case_records.findMany.mockClear();
    expect(() =>
      recordsController.list({} as never, { user: { sub: 'u1' } } as never),
    ).toThrow('Tenant context required');
    expect(
      prisma.provider_sandbox_case_records.findMany,
    ).not.toHaveBeenCalled();
  });
});
