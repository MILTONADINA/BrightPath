import { Test, TestingModule } from '@nestjs/testing';
import { IntegrationsController } from './integrations.controller';
import { IntegrationsService } from './integrations.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Prisma } from '@prisma/client';
import { Reflector } from '@nestjs/core';
import {
  HttpException,
  type ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  JOIN_GRANT_MAX_TTL_SECONDS,
  hashCapability,
} from '../common/graph-lms-video-provider-policy-helper';
import { SandboxVideoProviderAdapter } from './video-adapters/sandbox-video-provider.adapter';
import { LmsVideoLessonsController } from '../lms/video/lms-video-lessons.controller';
import { LmsVideoLessonsService } from '../lms/video/lms-video-lessons.service';
import {
  LmsVideoIdempotencyKeyGuard,
  LmsVideoOperationGuard,
} from '../lms/video/lms-video-lessons.helper';
import { participantKey } from '../lms/video/lms-video-join.helper';
import { LmsVideoWebhookController } from './lms-video-webhook.controller';
import { LmsVideoWebhookService } from './lms-video-webhook.service';
import {
  SANDBOX_SIGNATURE_HEADER,
  SANDBOX_TIMESTAMP_HEADER,
  sandboxCallbackMac,
  type LmsVideoCallbackAccount,
} from './lms-video-webhook.helper';

// Feature 72 D4: the release-profile projection and the (empty) grant table
// are opened ONLY inside the 0664 journey below, to reach the domain path; by
// default they mirror the real release-1 posture (nothing listed or granted).
const mockV72Gate = { listed: new Set<string>(), granted: false };
jest.mock('../common/capabilities/lms-video-provider.capabilities', () => {
  const actual = jest.requireActual(
    '../common/capabilities/lms-video-provider.capabilities',
  );
  return {
    ...actual,
    isVideoOperationListedByReleaseProfile: (op: string) =>
      mockV72Gate.listed.has(op),
    isLmsVideoProviderGranted: () => mockV72Gate.granted,
  };
});
const mockV72Assignments: Record<string, unknown[]> = {};
jest.mock('../teacher/teacher-effective-assignment.helper', () => ({
  ...jest.requireActual('../teacher/teacher-effective-assignment.helper'),
  loadEffectiveTeachingAssignments: jest.fn(
    (_p: unknown, _t: string, userId: string) =>
      Promise.resolve(mockV72Assignments[userId] ?? []),
  ),
}));
jest.mock('../common/tenant-timezone.util', () => ({
  ...jest.requireActual('../common/tenant-timezone.util'),
  resolveTenantTimezone: jest.fn(() => Promise.resolve('Africa/Nairobi')),
}));
import { of } from 'rxjs';
import { IntegrationsCredentialsService } from './integrations-credentials.service';
import { IntegrationsTestService } from './integrations-test.service';
import { IntegrationsMessagingTestService } from './integrations-messaging-test.service';
import { bestStatus } from './provider-decisions.helper';
import {
  decideProviderOperation,
  decisionsInvalidatedBy,
  type ProviderEvidenceKind,
  type ProviderOperationDecision,
} from '../common/graph-provider-custody-policy-helper';

const NOW = new Date('2026-11-10T12:00:00Z');

function evidence(
  env: 'sandbox' | 'live',
  kinds: ProviderEvidenceKind[],
): ProviderOperationDecision['evidence'] {
  return kinds.map((kind) => ({
    kind,
    digest: `sha256:${kind}`,
    environment: env,
    valid_to: null,
    revoked: false,
  }));
}

const COLLECTION_EVIDENCE: ProviderEvidenceKind[] = [
  'account_contract',
  'callback_contract',
  'reconciliation_runbook',
];

function mpesaDecision(
  over: Partial<ProviderOperationDecision> = {},
): ProviderOperationDecision {
  return {
    id: 'd-mpesa-collect',
    catalogue_operation_id: 'finance.collection.mobile_money',
    provider: 'mpesa',
    product_version: 'daraja-v1',
    country: 'KE',
    currency: 'KES',
    account_ref: '174379',
    signing_key_ref: null,
    environment: 'sandbox',
    status: 'SANDBOX_VERIFIED',
    valid_from: new Date('2026-01-01T00:00:00Z'),
    valid_to: null,
    evidence: evidence('sandbox', COLLECTION_EVIDENCE),
    required_evidence: COLLECTION_EVIDENCE,
    ...over,
  };
}

/** In-memory ProviderDecisionsService over the real D2 policy helper. */
function fakeDecisions(rows: ProviderOperationDecision[]) {
  const of_ = (provider: string) => rows.filter((d) => d.provider === provider);
  return {
    rows,
    evaluate: jest.fn(async (_t: string, req: any) =>
      decideProviderOperation(req, of_(req.provider), NOW),
    ),
    status: jest.fn(async (_t: string, provider: string) =>
      bestStatus(of_(provider), NOW),
    ),
    invalidateOnChange: jest.fn(async (_t: string, change: any) => {
      const ids = decisionsInvalidatedBy(change, rows);
      rows
        .filter((d) => ids.includes(d.id))
        .forEach((d) => (d.status = 'INVALIDATED'));
      return ids.length;
    }),
    invalidateAllForProvider: jest.fn(async () => 0),
  };
}

/**
 * The real controller -> service -> credentials/test stack with a tenant
 * prisma double; only the provider HTTP and decision store are faked.
 */
function realStack(rows: ProviderOperationDecision[]) {
  let gateway: any = null;
  const prisma: any = {
    tenants: { findUnique: async () => ({ country_code: 'KE' }) },
    mpesa_settings: { findFirst: async () => null },
    payment_gateways: { findFirst: async () => null },
    payment_gateway_settings: {
      findFirst: async () => gateway,
      create: async ({ data }: any) =>
        (gateway = { id: 'gw-1', created_at: NOW, updated_at: NOW, ...data }),
      updateMany: async ({ data }: any) => {
        gateway = { ...gateway, ...data };
        return { count: 1 };
      },
    },
    integration_settings: {
      findFirst: async () => null,
      create: async ({ data }: any) => ({ id: 'is-1', ...data }),
      update: async ({ data }: any) => ({ id: 'is-1', ...data }),
    },
  };
  const encryption: any = {
    encrypt: (plain: string) => `canonical:${plain}`,
    decrypt: (cipher: string) => cipher.slice('canonical:'.length),
  };
  const decisions = fakeDecisions(rows);
  const http: any = {
    get: jest.fn(() => of({ data: { access_token: 'tok' } })),
    post: jest.fn(),
  };
  const credentials = new IntegrationsCredentialsService(
    prisma,
    { get: () => null } as any,
    encryption,
    decisions as any,
  );
  const messaging = new IntegrationsMessagingTestService(
    http,
    prisma,
    decisions as any,
  );
  const tests = new IntegrationsTestService(
    http,
    credentials,
    messaging,
    prisma,
    decisions as any,
  );
  const controller = new IntegrationsController(
    // Third argument: the facade's decision-read prisma (provider projection).
    new IntegrationsService(credentials, tests, prisma),
  );
  return { controller, http, decisions };
}

const TENANT_WIDE: any = {
  user: { tenant_id: 't1' },
  organizationScope: { tenantWide: true, organizationIds: [] },
};

const MPESA = {
  consumer_key: 'ck-tag',
  consumer_secret: 'cs-tag',
  passkey: 'pk-tag',
  business_shortcode: '174379',
  environment: 'sandbox',
  currency: 'KES',
};
import { CanActivate, UnauthorizedException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { InboundProviderCallbackSeparationGuard } from './inbound-provider-callback-separation.guard';
import { buildSignedHeaders } from '../common/graph-provider-webhook-delivery-policy-helper';
import { MobileMoneySettlementController } from '../finance/mobile-money-settlement.controller';
import { AbuseBudgetGuard } from '../common/abuse-budget/abuse-budget.guard';
import {
  callbackHarness,
  callbackOutcome,
  fixtureKey,
  PAYMENT_OP,
  RESEND_OP,
  signPayment,
  signResend,
  type SignedRequest,
} from './provider-callback.spec-helper';

describe('IntegrationsController', () => {
  let controller: IntegrationsController;
  let service: typeof mockIntegrationsService;

  const mockIntegrationsService = {
    saveCredentials: jest.fn(),
    testConnection: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [IntegrationsController],
      providers: [
        { provide: IntegrationsService, useValue: mockIntegrationsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(AbuseBudgetGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<IntegrationsController>(IntegrationsController);
    service = mockIntegrationsService;
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('saveCredentials', () => {
    it('should call service with tenant scoped data', async () => {
      const req: any = {
        user: { tenant_id: 't1' },
        organizationScope: { tenantWide: true, organizationIds: [] },
      };
      const dto: any = { type: 'sms', provider: 'twilio', credentials: {} };
      service.saveCredentials.mockResolvedValue({ success: true });

      const result = await controller.saveCredentials(req, dto);

      expect(service.saveCredentials).toHaveBeenCalledWith(
        't1',
        'sms',
        'twilio',
        {},
      );
      expect(result).toEqual({ success: true });
    });

    it('rejects a school-scoped role before replacing tenant credentials', async () => {
      const req: any = {
        user: { tenant_id: 't1' },
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      };

      await expect(
        controller.saveCredentials(req, {
          type: 'mpesa',
          provider: 'mpesa',
          credentials: {},
        }),
      ).rejects.toThrow('tenant-wide role');
      expect(service.saveCredentials).not.toHaveBeenCalled();
    });
  });

  describe('testConnection', () => {
    it('should call service with type and credentials', async () => {
      const req: any = {
        user: { tenant_id: 't1' },
        organizationScope: { tenantWide: true, organizationIds: [] },
      };
      const dto: any = { provider: 'twilio', credentials: {} };
      service.testConnection.mockResolvedValue({ connected: true });

      const result = await controller.testConnection(req, 'sms', dto);

      expect(service.testConnection).toHaveBeenCalledWith(
        't1',
        'sms',
        'twilio',
        {},
      );
      expect(result).toEqual({ connected: true });
    });

    it('rejects a school-scoped role before reading tenant credentials', async () => {
      const req: any = {
        user: { tenant_id: 't1' },
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      };

      await expect(
        controller.testConnection(req, 'sms', { provider: 'twilio' }),
      ).rejects.toThrow('tenant-wide role');
      expect(service.testConnection).not.toHaveBeenCalled();
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  // A request with no user, or with an empty tenant/actor, must be refused
  // before any service (and so any service_role Prisma query) runs.
  async function expectRefusedWithoutServiceCall(
    invoke: () => unknown,
    refusal: abstract new (...args: never[]) => Error = ForbiddenException,
  ): Promise<void> {
    await expect((async () => invoke())()).rejects.toThrow(refusal);
    for (const fn of Object.values(mockIntegrationsService)) {
      expect(fn).not.toHaveBeenCalled();
    }
  }

  it('saveCredentials — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.saveCredentials(
        {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
          organizationScope: { tenantWide: true, organizationIds: [] },
        } as any,
        {} as any,
      ),
    );
  });

  it('testConnection — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.testConnection(
        {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
          organizationScope: { tenantWide: true, organizationIds: [] },
        } as any,
        'param1',
        {} as any,
      ),
    );
  });

  // =========================================================================
  // Feature 73 D4 anchors (FR-016, FR-018, FR-021)
  // =========================================================================

  describe('testConnection', () => {
    it.each([
      [
        'wrong product version',
        { product_version: 'daraja-v2' },
        {},
        'product_version_mismatch',
      ],
      ['currency', {}, { currency: 'UGX' }, 'currency_mismatch'],
    ])(
      'reports the provider operation as not admitted for a wrong product version or currency (%s)',
      async (_label, decisionOver, credsOver, reason) => {
        const { controller: real, http } = realStack([
          mpesaDecision(decisionOver),
        ]);

        const error = await real
          .testConnection(TENANT_WIDE, 'mpesa', {
            provider: 'safaricom',
            credentials: { ...MPESA, ...credsOver },
          } as any)
          .catch((e: any) => e);

        expect(error).toMatchObject({
          code: ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
          details: { reason },
        });
        expect(error.getStatus()).toBe(403);
        // Denied before any provider call.
        expect(http.get).not.toHaveBeenCalled();
      },
    );
  });

  describe('saveCredentials', () => {
    const refundDecision = () =>
      mpesaDecision({
        id: 'd-mpesa-refund',
        catalogue_operation_id: 'finance.refund.mobile_money',
        // Refund authority is required but not evidenced.
        required_evidence: [...COLLECTION_EVIDENCE, 'refund_authority'],
      });

    it('denies a dependent operation on wrong merchant or incomplete refund authority', async () => {
      // Wrong merchant/account: every dependent operation is denied.
      const wrong = realStack([mpesaDecision(), refundDecision()]);
      const wrongMerchant: any = await wrong.controller.saveCredentials(
        TENANT_WIDE,
        {
          type: 'mpesa',
          provider: 'mpesa',
          credentials: { ...MPESA, business_shortcode: '600000' },
        } as any,
      );
      expect(wrongMerchant.is_enabled).toBe(false);
      expect(wrongMerchant.provider_custody.operations).toEqual([
        {
          catalogue_operation_id: 'finance.collection.mobile_money',
          admitted: false,
          reason: 'account_mismatch',
        },
        {
          catalogue_operation_id: 'finance.refund.mobile_money',
          admitted: false,
          reason: 'account_mismatch',
        },
      ]);

      // Exact merchant: collection admitted, refund denied without authority.
      const exact = realStack([mpesaDecision(), refundDecision()]);
      const saved: any = await exact.controller.saveCredentials(TENANT_WIDE, {
        type: 'mpesa',
        provider: 'mpesa',
        credentials: MPESA,
      } as any);
      expect(saved.provider_custody.operations).toEqual([
        {
          catalogue_operation_id: 'finance.collection.mobile_money',
          admitted: true,
          reason: null,
        },
        {
          catalogue_operation_id: 'finance.refund.mobile_money',
          admitted: false,
          reason: 'evidence_missing',
        },
      ]);
      expect(JSON.stringify(saved)).not.toContain('cs-tag');
    });
  });

  it('refuses production enablement without live evidence and an accepted release authority', async () => {
    const liveDecision = (env: 'sandbox' | 'live') =>
      mpesaDecision({
        environment: 'live',
        status: 'LIVE_APPROVED',
        evidence: evidence(env, COLLECTION_EVIDENCE),
      });
    const production = { ...MPESA, environment: 'production' };

    // Sandbox-only evidence behind a live decision: missing live evidence.
    const sandboxOnly = realStack([liveDecision('sandbox')]);
    const noLiveEvidence: any = await sandboxOnly.controller.saveCredentials(
      TENANT_WIDE,
      { type: 'mpesa', provider: 'mpesa', credentials: production } as any,
    );
    expect(noLiveEvidence.is_enabled).toBe(false);
    expect(noLiveEvidence.provider_custody.operations[0]).toMatchObject({
      admitted: false,
      reason: 'evidence_sandbox_only',
    });
    expect(noLiveEvidence.provider_custody.provider_status).not.toBe('ENABLED');

    // Complete live evidence: still refused while ADR-007 is Proposed.
    const complete = realStack([liveDecision('live')]);
    const noAuthority: any = await complete.controller.saveCredentials(
      TENANT_WIDE,
      { type: 'mpesa', provider: 'mpesa', credentials: production } as any,
    );
    expect(noAuthority.is_enabled).toBe(false);
    expect(noAuthority.provider_custody).toMatchObject({
      provider_status: 'LIVE_PENDING_RELEASE',
      operations: [
        expect.objectContaining({
          admitted: false,
          reason: 'release_authority_absent',
        }),
        expect.anything(),
      ],
    });
    await expect(
      complete.controller.testConnection(TENANT_WIDE, 'mpesa', {
        provider: 'safaricom',
        credentials: production,
      } as any),
    ).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
      details: { reason: 'release_authority_absent' },
    });
    expect(complete.http.get).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Feature 72 (BPB-LMS-VIDEO-PROVIDER) D4 anchors, FR-002 / US-72.2 and
// FR-003 / US-72.3: joined journeys through the lesson and webhook
// controllers into their services. Written, not run (owner order 2026-11-10).
// ---------------------------------------------------------------------------

const V72_TENANT = '00000000-0000-4000-8000-000000000001';
const V72_ORG = '00000000-0000-4000-8000-000000000002';
const V72_CLASS = '00000000-0000-4000-8000-000000000003';
const V72_SECTION = '00000000-0000-4000-8000-000000000004';
const V72_SUBJECT = '00000000-0000-4000-8000-000000000005';
const V72_OTHER_LESSON = '00000000-0000-4000-8000-000000000006';
const V72_TEACHER = '00000000-0000-4000-8000-0000000000a1';
const V72_STALE_TEACHER = '00000000-0000-4000-8000-0000000000a2';
const V72_LEARNER_A = '00000000-0000-4000-8000-0000000000b1';
const V72_LEARNER_B = '00000000-0000-4000-8000-0000000000b2';
const V72_ACCOUNT = 'acct_sandbox_0001';
const V72_SECRET = 'current-webhook-secret';

type V72Row = Record<string, any>;
const v72Matches = (row: V72Row, where: V72Row = {}): boolean =>
  Object.entries(where).every(([k, v]) => {
    if (k === 'OR') return (v as V72Row[]).some((w) => v72Matches(row, w));
    if (v && typeof v === 'object' && 'in' in v)
      return (v.in as unknown[]).includes(row[k]);
    if (v && typeof v === 'object' && !(v instanceof Date)) return true; // relation filters
    return row[k] === v;
  });
const v72P2002 = () =>
  new Prisma.PrismaClientKnownRequestError('duplicate', {
    code: 'P2002',
    clientVersion: 'test',
  });

function v72LessonDb() {
  const db = {
    lessons: [] as V72Row[],
    sessions: [] as V72Row[],
    grants: [] as V72Row[],
  };
  const learners = new Set([V72_LEARNER_A, V72_LEARNER_B]);
  const profile = (operation: string) => ({
    operation,
    provider_ref: 'prov_sbx_0001',
    account_ref: 'acct_sbx_0001',
    country_code: 'KE',
    age_policy_ref: 'ev_age_0001',
    privacy_evidence_ref: 'ev_priv_0001',
    accessibility_evidence_ref: 'ev_a11y_0001',
    custody_ref: 'ev_cust_0001',
    webhook_reconciliation_ref: 'ev_hook_0001',
    outage_ref: 'ev_out_0001',
    residency_retention_ref: 'ev_res_0001',
    cost_owner_ref: 'ev_cost_0001',
    kill_switch_ref: 'ev_kill_0001',
    kill_switch_tripped: false,
  });
  const prisma: V72Row = {
    db,
    classes: {
      findFirst: jest.fn(async ({ where }: V72Row) =>
        where.id === V72_CLASS && where.tenant_id === V72_TENANT
          ? { organization_id: V72_ORG }
          : null,
      ),
    },
    lms_video_provider_profiles: {
      findFirst: jest.fn(async ({ where }: V72Row) =>
        where.tenant_id === V72_TENANT && where.organization_id === V72_ORG
          ? profile(where.operation)
          : null,
      ),
    },
    lms_lessons: {
      findFirst: jest.fn(
        async ({ where }: V72Row) =>
          db.lessons.find((r) => v72Matches(r, where)) ?? null,
      ),
      create: jest.fn(async ({ data }: V72Row) => {
        if (
          db.lessons.some(
            (r) =>
              r.intent_id === data.intent_id ||
              r.lesson_version_key === data.lesson_version_key,
          )
        )
          throw v72P2002();
        const row = { status: 'scheduled', created_at: new Date(), ...data };
        db.lessons.push(row);
        return row;
      }),
      count: jest.fn(
        async ({ where }: V72Row) =>
          db.lessons.filter((r) => v72Matches(r, where)).length,
      ),
      findMany: jest.fn(async ({ where, take }: V72Row) =>
        db.lessons.filter((r) => v72Matches(r, where)).slice(0, take),
      ),
    },
    lms_provider_sessions: {
      create: jest.fn(async ({ data }: V72Row) => {
        const row = {
          id: `sess-${db.sessions.length + 1}`,
          reconciliation_state: 'pending',
          provider_session_ref: null,
          ...data,
        };
        db.sessions.push(row);
        return row;
      }),
      findFirst: jest.fn(
        async ({ where }: V72Row) =>
          db.sessions.find((r) => v72Matches(r, where)) ?? null,
      ),
      findMany: jest.fn(async ({ where }: V72Row) =>
        db.sessions.filter((r) => v72Matches(r, where)),
      ),
      updateMany: jest.fn(async ({ where, data }: V72Row) => {
        const hit = db.sessions.filter((r) => v72Matches(r, where));
        hit.forEach((r) => Object.assign(r, data));
        return { count: hit.length };
      }),
    },
    lms_join_grants: {
      create: jest.fn(async ({ data }: V72Row) => {
        if (db.grants.some((g) => g.intent_id === data.intent_id))
          throw v72P2002();
        const row = { id: `grant-${db.grants.length + 1}`, ...data };
        db.grants.push(row);
        return row;
      }),
    },
    students: {
      count: jest.fn(async () => learners.size),
      findFirst: jest.fn(async ({ where }: V72Row) =>
        learners.has(where.profile_id)
          ? { id: `stu-${where.profile_id}` }
          : null,
      ),
    },
  };
  prisma.$transaction = jest.fn(async (fn: (tx: V72Row) => unknown) =>
    fn(prisma),
  );
  return prisma;
}

function v72Request(actorId: string, key = 'key-1'): any {
  return {
    user: { sub: actorId, tenant_id: V72_TENANT },
    authorizedRoleRows: [{ role: 'teacher', organization_id: V72_ORG }],
    headers: { 'idempotency-key': key },
  };
}

function v72Context(handler: unknown, request: unknown): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => LmsVideoLessonsController,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

function v72Thrown(fn: () => unknown): any {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error('expected the call to throw');
}

async function v72Status(
  run: () => Promise<unknown>,
): Promise<{ status: number; body: unknown }> {
  try {
    await run();
  } catch (error) {
    if (error instanceof HttpException)
      return { status: error.getStatus(), body: error.getResponse() };
    throw error;
  }
  throw new Error('expected a rejection');
}

// Pin only Date so the fixed 2026-11-20 lesson is always in the future of the code under test's clock
// (lms-video-lessons.service.ts reads new Date() for the join window). Timers stay real.
const PINNED_NOW = new Date('2026-11-20T06:00:00Z');
const PIN_ALL_BUT_DATE = [
  'hrtime',
  'nextTick',
  'performance',
  'queueMicrotask',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'requestIdleCallback',
  'cancelIdleCallback',
  'setImmediate',
  'clearImmediate',
  'setInterval',
  'clearInterval',
  'setTimeout',
  'clearTimeout',
] as const;
beforeEach(() =>
  jest.useFakeTimers({ now: PINNED_NOW, doNotFake: [...PIN_ALL_BUT_DATE] }),
);
afterEach(() => jest.useRealTimers());

describe('BPB-LMS-VIDEO-PROVIDER D4 joined journey', () => {
  afterEach(() => {
    mockV72Gate.listed = new Set();
    mockV72Gate.granted = false;
    for (const key of Object.keys(mockV72Assignments))
      delete mockV72Assignments[key];
  });

  it('BP-BLUEPRINT-0664-AC-001: Lose the provider room-creation response and repeat scheduling', async () => {
    const schedule = LmsVideoLessonsController.prototype.schedule;
    // Release 1: no signed profile lists `schedule`, so the route denies first.
    expect(
      v72Thrown(() =>
        new LmsVideoOperationGuard(new Reflector()).canActivate(
          v72Context(schedule, v72Request(V72_TEACHER)),
        ),
      ),
    ).toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
    // The effectful route requires an Idempotency-Key.
    expect(
      v72Thrown(() =>
        new LmsVideoIdempotencyKeyGuard().canActivate(
          v72Context(schedule, { headers: {} }),
        ),
      ),
    ).toMatchObject({ code: ErrorCode.VALIDATION_FIELD_REQUIRED });

    // Open the gate only to reach the domain path (see the jest.mock above).
    mockV72Gate.listed = new Set(['schedule', 'join']);
    mockV72Gate.granted = true;
    mockV72Assignments[V72_TEACHER] = [
      {
        classSectionId: V72_SECTION,
        parentClassId: V72_CLASS,
        subjectId: V72_SUBJECT,
        organizationId: V72_ORG,
      },
    ];
    const prisma = v72LessonDb();
    const adapter = new SandboxVideoProviderAdapter();
    const audit = {
      log: jest.fn(),
      logAwait: jest.fn().mockResolvedValue(undefined),
    };
    const callbacks = { releaseHeld: jest.fn().mockResolvedValue(0) };
    const service = new LmsVideoLessonsService(
      prisma as never,
      audit as never,
      adapter,
      callbacks as never,
    );
    const controller = new LmsVideoLessonsController(service);
    const dto = {
      intent_id: '11111111-1111-4111-8111-111111111111',
      class_id: V72_CLASS,
      subject_id: V72_SUBJECT,
      local_date: '2026-11-20',
      local_start_time: '09:00',
      local_end_time: '09:40',
    };

    // (continued) A stale teacher is denied and no provider call is made.
    const createRoom = jest.spyOn(adapter, 'createRoom');
    await expect(
      controller.schedule(dto, v72Request(V72_STALE_TEACHER)),
    ).rejects.toMatchObject({
      code: ErrorCode.AUTH_ROLE_INSUFFICIENT,
    });
    expect(createRoom).not.toHaveBeenCalled();
    expect(prisma.db.lessons).toHaveLength(0);

    // Given the provider created the room but the response was lost.
    adapter.scriptFault('create', 'timeout_after_create');
    const first = await controller.schedule(dto, v72Request(V72_TEACHER));
    expect(first.meeting_state).toBe('creating');

    // When I repeat the scheduling request for the same interval and audience,
    // exactly one room is reconciled and no second room is created.
    const repeat = await controller.schedule(dto, v72Request(V72_TEACHER));
    expect(repeat.id).toBe(first.id);
    expect(repeat.meeting_state).toBe('ready');
    expect(adapter.createEffects).toBe(1);
    expect(adapter.roomCount()).toBe(1);
    expect(createRoom).toHaveBeenCalledTimes(1);
    expect(prisma.db.lessons).toHaveLength(1);
    expect(prisma.db.sessions).toHaveLength(1);
    expect(JSON.stringify(repeat)).not.toMatch(
      /sbx_room_|join_url|password|passcode/,
    );
    // A different intent for the same lesson version creates nothing.
    await expect(
      controller.schedule(
        { ...dto, intent_id: '33333333-3333-4333-8333-333333333333' },
        v72Request(V72_TEACHER, 'key-2'),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_VIDEO_LESSON_ALREADY_SCHEDULED,
    });
    expect(adapter.createEffects).toBe(1);

    // Each permitted participant receives a participant-specific short-lived
    // handoff, never a reusable public URL or password.
    const joinA = await controller.join(
      first.id,
      { intent_id: '22222222-2222-4222-8222-222222222221' },
      v72Request(V72_LEARNER_A),
    );
    const joinB = await controller.join(
      first.id,
      { intent_id: '22222222-2222-4222-8222-222222222222' },
      v72Request(V72_LEARNER_B),
    );
    expect(joinA.handoff_token).not.toBe(joinB.handoff_token);
    for (const handoff of [joinA, joinB]) {
      expect(handoff.single_use).toBe(true);
      expect(handoff.handoff_token).not.toMatch(/^https?:\/\//);
      expect(
        new Date(handoff.expires_at).getTime() - Date.now(),
      ).toBeLessThanOrEqual(JOIN_GRANT_MAX_TTL_SECONDS * 1000);
    }
    expect(prisma.db.grants.map((g: V72Row) => g.capability_hash)).toEqual([
      hashCapability(joinA.handoff_token),
      hashCapability(joinB.handoff_token),
    ]);
    expect(JSON.stringify(prisma.db.grants)).not.toContain(joinA.handoff_token);

    // A delivery failure to one recipient creates no room and does not claim
    // the meeting occurred.
    adapter.scriptFault('handoff', 'error');
    await expect(
      controller.join(
        first.id,
        { intent_id: '22222222-2222-4222-8222-222222222223' },
        v72Request(V72_LEARNER_A),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.NOTIFICATION_DELIVERY_FAILED });
    expect(adapter.createEffects).toBe(1);
    expect(prisma.db.sessions[0].reconciliation_state).toBe('reconciled');
    expect(prisma.db.lessons[0].status).toBe('scheduled');
    expect(prisma.db.grants).toHaveLength(2);
  });

  it('BP-BLUEPRINT-0665-AC-001: Receive signed join and leave callbacks for a participant whose academic roster changed', async () => {
    const SESSION = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const LESSON = '33333333-3333-4333-8333-333333333333';
    const evidence: V72Row[] = [];
    const holds: V72Row[] = [];
    const attendance = {
      create: jest.fn(),
      createMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      upsert: jest.fn(),
    };
    const unique = (rows: V72Row[], data: V72Row) => {
      if (rows.some((r) => r.provider_event_id === data.provider_event_id)) {
        throw Object.assign(new Error('unique'), { code: 'P2002' });
      }
    };
    const client = {
      lms_participation_evidence: {
        findFirst: jest.fn(
          async ({ where }: V72Row) =>
            evidence.find((r) => v72Matches(r, where)) ?? null,
        ),
        create: jest.fn(async ({ data }: V72Row) => {
          unique(evidence, data);
          const row = { id: `ev-${evidence.length + 1}`, ...data };
          evidence.push(row);
          return { id: row.id };
        }),
      },
      lms_video_callback_holds: {
        findFirst: jest.fn(
          async ({ where }: V72Row) =>
            holds.find((r) => v72Matches(r, where)) ?? null,
        ),
        create: jest.fn(async ({ data }: V72Row) => {
          unique(holds, data);
          holds.push({ id: `hold-${holds.length + 1}`, ...data });
          return { id: `hold-${holds.length}` };
        }),
      },
      lms_provider_sessions: {
        findFirst: jest.fn(async ({ where }: V72Row) =>
          v72Matches(
            {
              id: SESSION,
              tenant_id: V72_TENANT,
              organization_id: V72_ORG,
              lesson_id: LESSON,
              provider_account_ref: V72_ACCOUNT,
              provider_session_ref: 'room-1',
              reconciliation_state: 'reconciled',
            },
            where,
          )
            ? {
                id: SESSION,
                tenant_id: V72_TENANT,
                organization_id: V72_ORG,
                lesson_id: LESSON,
              }
            : null,
        ),
      },
      lms_join_grants: {
        findMany: jest.fn(async ({ where }: V72Row) =>
          [
            {
              tenant_id: V72_TENANT,
              organization_id: V72_ORG,
              session_id: SESSION,
              participant_user_id: V72_LEARNER_A,
            },
          ].filter((r) => v72Matches(r, where)),
        ),
      },
      attendance_records: attendance,
      attendance,
    };
    const prisma = {
      ...client,
      $transaction: jest.fn(
        async (fn: (tx: typeof client) => Promise<unknown>) => fn(client),
      ),
    };
    const account: LmsVideoCallbackAccount = {
      tenantId: V72_TENANT,
      organizationId: V72_ORG,
      accountRef: V72_ACCOUNT,
      enabled: true,
      secrets: { current: V72_SECRET, previous: null },
    };
    const audit = { logAwait: jest.fn(async () => undefined) };
    // Given the participant was removed from the class roster during the lesson.
    const roster = { isCurrentParticipant: jest.fn(async () => false) };
    const service = new LmsVideoWebhookService(
      prisma as never,
      audit as never,
      { resolve: jest.fn(async () => account) },
      roster,
    );
    const controller = new LmsVideoWebhookController(service);

    const post = (
      body: V72Row,
      secret = V72_SECRET,
      ts = Math.floor(Date.now() / 1000),
    ) => {
      const raw = Buffer.from(JSON.stringify(body));
      return controller.receive(V72_ACCOUNT, {
        headers: {
          [SANDBOX_SIGNATURE_HEADER]: sandboxCallbackMac(secret, raw, ts),
          [SANDBOX_TIMESTAMP_HEADER]: String(ts),
        },
        body: raw,
      } as never);
    };
    const event = (over: V72Row = {}) => ({
      event_id: 'evt-join-1',
      event_type: 'participant.joined',
      provider_session_ref: 'room-1',
      lesson_ref: LESSON,
      participant_ref: participantKey(SESSION, V72_LEARNER_A),
      occurred_at: '2026-11-20T06:05:00.000Z',
      ...over,
    });

    // When signed join and leave callbacks arrive: 200, evidence, no attendance.
    await expect(post(event())).resolves.toEqual({
      outcome: 'accepted',
      attendance_effect: 'none',
    });
    await expect(
      post(
        event({
          event_id: 'evt-leave-1',
          event_type: 'participant.left',
          occurred_at: '2026-11-20T06:30:00.000Z',
        }),
      ),
    ).resolves.toEqual({ outcome: 'accepted', attendance_effect: 'none' });
    expect(evidence.map((r) => [r.event_kind, r.correlation_state])).toEqual([
      ['join', 'participant_not_in_roster'],
      ['leave', 'participant_not_in_roster'],
    ]);

    // Plus a forged one, a replay and one correlated to the wrong session.
    const forged = await v72Status(() =>
      post(event({ event_id: 'evt-forged' }), 'attacker-secret'),
    );
    const stale = await v72Status(() =>
      post(
        event({ event_id: 'evt-stale' }),
        V72_SECRET,
        Math.floor(Date.now() / 1000) - 3600,
      ),
    );
    const wrong = await v72Status(() =>
      post(event({ event_id: 'evt-wrong', lesson_ref: V72_OTHER_LESSON })),
    );
    expect(forged.status).toBe(401);
    expect(stale).toEqual(forged);
    expect(wrong).toEqual(forged);
    await expect(post(event())).resolves.toMatchObject({ outcome: 'replay' });
    expect(evidence).toHaveLength(2);

    // Only the approved academic rule and an authorized human correction can
    // turn evidence into attendance: this journey touched none.
    for (const fn of Object.values(attendance))
      expect(fn).not.toHaveBeenCalled();
  });
});

// The merge of feature 76 left this case outside its describe block.
describe('IntegrationsController inbound settlement separation', () => {
  // Feature 76 US-76.3 (BP-BLUEPRINT-0461-AC-001, D4 anchor): the inbound
  // settlement endpoint runs the separation guard FIRST, so a tenant webhook
  // signature is refused with an identity-opaque 401 before the provider
  // machine credential is checked and before any settlement effect.
  it('rejects a tenant webhook signature presented to an inbound settlement endpoint', async () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      MobileMoneySettlementController,
    ) as Array<new () => CanActivate>;
    expect(guards[0]).toBe(InboundProviderCallbackSeparationGuard);

    const settle = jest.fn();
    const settlementController = new MobileMoneySettlementController({
      settle,
    } as never);
    const body = {
      reference: 'MM-REF-1',
      tenant_id: 'tenant-victim',
      amount: '100.00',
      currency: 'KES',
    };
    const tenantSecret = `bpwhsec_${Buffer.alloc(32, 4).toString('base64')}`;
    const headers = {
      ...buildSignedHeaders(
        'evt-tenant-1',
        1_800_000_000,
        JSON.stringify(body),
        [tenantSecret],
      ),
      authorization: 'Bearer provider-machine-credential',
    };
    const ctx = {
      switchToHttp: () => ({ getRequest: () => ({ headers, body }) }),
    } as unknown as ExecutionContext;

    // Run the controller's declared guard chain in order, then the handler.
    const invoke = async () => {
      for (const Guard of guards) {
        if (!(await new Guard().canActivate(ctx))) return undefined;
      }
      return settlementController.settle(body as never);
    };

    let refused: unknown;
    try {
      await invoke();
    } catch (err) {
      refused = err;
    }
    expect(refused).toBeInstanceOf(UnauthorizedException);
    const response = (refused as UnauthorizedException).getResponse();
    expect((refused as UnauthorizedException).getStatus()).toBe(401);
    expect(response).toEqual({ statusCode: 401, message: 'Unauthorized' });
    expect(JSON.stringify(response)).not.toMatch(
      /tenant-victim|MM-REF-1|evt-tenant-1|webhook|signature/i,
    );
    expect(settle).not.toHaveBeenCalled();
  });
});

describe('BPB-API-PROVIDER-OBSERVABILITY primitive', () => {
  it('BP-BLUEPRINT-0411-PROVIDER-CALLBACK-AC-001 denies wrong bytes, key, account, environment, routing and invalid replay before durable acceptance and acknowledges a duplicate with its retained result', async () => {
    const NOW = 1_800_000_000_000;
    const TS = NOW / 1000;
    for (const op of [PAYMENT_OP, RESEND_OP]) {
      const { db, key, service } = callbackHarness(op);
      const body =
        op === PAYMENT_OP
          ? '{"status":"settled","reference":"R-11"}'
          : '{"type":"email.delivered","created_at":"2026-11-12"}';
      const sign = (
        secret: Buffer,
        o: { ts?: number; account?: string; environment?: string } = {},
      ): SignedRequest =>
        op === PAYMENT_OP
          ? signPayment(secret, body, { ts: TS, ...o })
          : signResend(secret, body, { ts: o.ts ?? TS });
      const genuine = sign(key.secret);
      const wrong: SignedRequest[] = [
        { ...genuine, rawBody: Buffer.from(`${body} `) }, // signed bytes
        sign(fixtureKey().secret), // key
        sign(key.secret, { ts: TS - 3600 }), // replay window
      ];
      if (op === PAYMENT_OP) {
        wrong.push(sign(key.secret, { account: 'acct_other' })); // account
        wrong.push(sign(key.secret, { environment: 'sandbox' })); // environment
      }
      for (const req of wrong) {
        expect(
          await callbackOutcome(
            service.receive(op, req.rawBody, req.headers, NOW),
          ),
        ).toBe(ErrorCode.PROVIDER_CALLBACK_REJECTED);
      }
      // Routing: a genuine delivery sent to another operation's route.
      const other = op === PAYMENT_OP ? RESEND_OP : PAYMENT_OP;
      expect(
        await callbackOutcome(
          service.receive(other, genuine.rawBody, genuine.headers, NOW),
        ),
      ).not.toBe('ok');
      expect(db.receipts).toHaveLength(0);
      expect(db.audit).toHaveLength(0);

      const first = await service.receive(
        op,
        genuine.rawBody,
        genuine.headers,
        NOW,
      );
      // Invalid replay: the byte-identical signed delivery again.
      expect(
        await callbackOutcome(
          service.receive(op, genuine.rawBody, genuine.headers, NOW + 1_000),
        ),
      ).toBe(ErrorCode.PROVIDER_CALLBACK_REJECTED);
      const retry = sign(key.secret, { ts: TS + 10 });
      const duplicate = await service.receive(
        op,
        retry.rawBody,
        retry.headers,
        NOW + 10_000,
      );
      expect(duplicate).toEqual(first);
      expect(db.receipts).toHaveLength(1);
      expect(db.receipts[0].duplicate_count).toBe(1);
    }
  });
});
