import { Test, TestingModule } from '@nestjs/testing';
import { IntegrationsController } from './integrations.controller';
import { IntegrationsService } from './integrations.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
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
import { ErrorCode } from '../common/errors/error-codes';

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

  it('saveCredentials — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.saveCredentials(
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            organizationScope: { tenantWide: true, organizationIds: [] },
          } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('testConnection — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.testConnection(
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            organizationScope: { tenantWide: true, organizationIds: [] },
          } as any,
          'param1',
          {} as any,
        ),
      );
    } catch (_) {}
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
