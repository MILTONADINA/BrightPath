import { evaluateReleaseClaim as f49EvaluateReleaseClaim } from '../alumni-outcomes/alumni-journey-claims.helper';
import { Test, TestingModule } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { of, throwError } from 'rxjs';
import { IntegrationsTestService } from './integrations-test.service';
import { IntegrationsCredentialsService } from './integrations-credentials.service';
import { IntegrationsMessagingTestService } from './integrations-messaging-test.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderDecisionsService } from './provider-decisions.service';
import { bestStatus } from './provider-decisions.helper';
import { productionSafeStatus } from './integrations-provider-gate.helper';
import {
  decideProviderOperation,
  type ProviderEvidenceKind,
  type ProviderOperationDecision,
} from '../common/graph-provider-custody-policy-helper';
import { ErrorCode } from '../common/errors/error-codes';

const NOW = new Date('2026-11-10T12:00:00Z');

function evidence(
  env: 'sandbox' | 'live',
  kinds: ProviderEvidenceKind[],
  over: Partial<Record<ProviderEvidenceKind, object>> = {},
) {
  return kinds.map((kind) => ({
    kind,
    digest: `sha256:${kind}`,
    environment: env,
    valid_to: null,
    revoked: false,
    ...(over[kind] ?? {}),
  }));
}

const COLLECTION_EVIDENCE: ProviderEvidenceKind[] = [
  'account_contract',
  'callback_contract',
  'reconciliation_runbook',
];
const SMS_EVIDENCE: ProviderEvidenceKind[] = [
  'account_contract',
  'pricing',
  'purpose_approval',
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

function smsDecision(
  over: Partial<ProviderOperationDecision> = {},
): ProviderOperationDecision {
  return {
    id: 'd-sms-dispatch',
    catalogue_operation_id: 'communication.sms.dispatch',
    provider: 'africastalking',
    product_version: 'messaging-version1',
    country: 'KE',
    currency: null,
    account_ref: 'sandbox',
    signing_key_ref: null,
    environment: 'sandbox',
    status: 'SANDBOX_VERIFIED',
    valid_from: new Date('2026-01-01T00:00:00Z'),
    valid_to: null,
    evidence: evidence('sandbox', SMS_EVIDENCE),
    required_evidence: SMS_EVIDENCE,
    admitted_purposes: ['connection_test.admin'],
    ...over,
  };
}

/** In-memory ProviderDecisionsService over the real D2 policy helper. */
function fakeDecisions(rows: ProviderOperationDecision[]) {
  const of = (provider: string) => rows.filter((d) => d.provider === provider);
  return {
    evaluate: jest.fn(async (_tenant: string, req: any) =>
      decideProviderOperation(req, of(req.provider), NOW),
    ),
    status: jest.fn(async (_tenant: string, provider: string) =>
      bestStatus(of(provider), NOW),
    ),
  };
}

const MPESA_SANDBOX = {
  consumerKey: 'ck-tag',
  consumerSecret: 'cs-tag',
  business_shortcode: '174379',
  isSandbox: true,
  currency: 'KES',
};

const prismaDouble = () => ({
  tenants: {
    findUnique: jest.fn().mockResolvedValue({ country_code: 'KE' }),
  },
});
import { budgetGuardHarness } from '../common/abuse-budget/abuse-budget.spec-helper';
import { PROVIDER_TEST_BUDGET } from '../common/abuse-budget/abuse-budget-routes.helper';
import { ABUSE_BUDGET_CONFIG } from '../common/abuse-budget/abuse-budget.config';

describe('IntegrationsTestService — Airtel Money', () => {
  let service: IntegrationsTestService;

  const mockHttpService = { get: jest.fn(), post: jest.fn() };
  const mockCredentials = { getCredentials: jest.fn() };
  const mockMessagingTest = {
    testSms: jest.fn(),
    testEmail: jest.fn(),
    testWhatsapp: jest.fn(),
  };

  const airtelCreds = {
    merchant_id: 'M123',
    environment: 'sandbox',
    api_key: 'client-id',
    api_secret: 'client-secret',
    currency: 'KES',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IntegrationsTestService,
        { provide: HttpService, useValue: mockHttpService },
        { provide: IntegrationsCredentialsService, useValue: mockCredentials },
        {
          provide: IntegrationsMessagingTestService,
          useValue: mockMessagingTest,
        },
        { provide: PrismaService, useValue: prismaDouble() },
        {
          provide: ProviderDecisionsService,
          useValue: fakeDecisions([mpesaDecision()]),
        },
      ],
    }).compile();

    service = module.get(IntegrationsTestService);
  });

  afterEach(() => jest.clearAllMocks());

  // FR-018 open question: Airtel has no defined merchant/account binding, so
  // the probe is unreachable through testConnection (deny by default).
  it('denies the Airtel probe before any HTTP call while its account binding is undefined', async () => {
    await expect(
      service.testConnection('t1', 'airtel', 'airtel_money', airtelCreds),
    ).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
      details: { reason: 'account_binding_undefined' },
    });
    expect(mockHttpService.post).not.toHaveBeenCalled();
  });

  // The probe itself (reached only once a binding and decision admit it).
  const probe = (creds: Record<string, unknown>) =>
    (service as any).testAirtel(creds) as Promise<any>;

  it('hits the Airtel sandbox OAuth endpoint and returns success on a token', async () => {
    mockHttpService.post.mockReturnValue(
      of({ data: { access_token: 'tok-abc' } }),
    );

    const result = await probe(airtelCreds);

    expect(result.success).toBe(true);
    const [url, body] = mockHttpService.post.mock.calls[0];
    expect(url).toBe('https://openapiuat.airtel.africa/auth/oauth2/token');
    expect(body).toMatchObject({
      client_id: 'client-id',
      client_secret: 'client-secret',
      grant_type: 'client_credentials',
    });
    // never leaks the real token back to the client
    expect(result.details).toEqual({ access_token: '***' });
  });

  it('uses the production base URL when environment is production', async () => {
    mockHttpService.post.mockReturnValue(of({ data: { access_token: 'tok' } }));

    await probe({ ...airtelCreds, environment: 'production' });

    expect(mockHttpService.post.mock.calls[0][0]).toBe(
      'https://openapi.airtel.africa/auth/oauth2/token',
    );
  });

  it('reports failure (not success) when Airtel rejects the credentials', async () => {
    mockHttpService.post.mockReturnValue(
      throwError(() => ({
        response: { data: { error_description: 'invalid client' } },
      })),
    );

    const result = await probe(airtelCreds);

    expect(result.success).toBe(false);
    expect(result.error).toBe('Connection test failed');
    expect(JSON.stringify(result)).not.toContain('invalid client');
  });

  it('fails closed when the API returns no access token', async () => {
    mockHttpService.post.mockReturnValue(of({ data: {} }));

    const result = await probe(airtelCreds);

    expect(result.success).toBe(false);
    expect(result.error).toContain('No access token');
  });

  it('rejects missing credentials without an HTTP call', async () => {
    const result = await probe({ merchant_id: 'M123', environment: 'sandbox' });

    expect(result.success).toBe(false);
    expect(result.error).toContain('Missing Airtel Money API credentials');
    expect(mockHttpService.post).not.toHaveBeenCalled();
  });

  it('does not expose an M-Pesa provider error in the connection result', async () => {
    mockHttpService.get.mockReturnValue(
      throwError(() => ({
        response: { data: { errorMessage: 'secret provider diagnostic' } },
      })),
    );

    const result = await service.testConnection(
      't1',
      'mpesa',
      'safaricom',
      MPESA_SANDBOX,
    );

    expect(result).toEqual({ success: false, error: 'Connection test failed' });
    expect(JSON.stringify(result)).not.toContain('secret provider diagnostic');
  });

  it('does not expose a Stripe provider error in the connection result', async () => {
    mockHttpService.get.mockReturnValue(
      throwError(() => ({
        response: { data: { error: { message: 'sk_live leaked diagnostic' } } },
      })),
    );

    const result = await (service as any).testStripe({
      secret_key: 'sk_test_value',
    });

    expect(result).toEqual({ success: false, error: 'Connection test failed' });
    expect(JSON.stringify(result)).not.toContain('sk_live');
  });
});

describe('BPB-ALUMNI-OUTCOMES-INTERNATIONAL journey', () => {
  it('BP-BLUEPRINT-0729-AC-001 a responsive portal alone never marks the alumni experience mobile ready', () => {
    const responsivePortal = {
      journey: 'DIRECTORY',
      surface: 'PORTAL',
      mode: 'CONNECTED_ONLY' as const,
      admitted_in_profile: 'FIRST_SCHOOL_PORTAL_V1',
      provider_evidence_refs: [] as string[],
      merchant_evidence_ref: null,
      consent_evidence_ref: 'C',
      privacy_evidence_ref: 'P',
      recovery_evidence_ref: 'R',
      cache_max_age_seconds: null,
      cache_signature_ref: null,
    };
    const decision = f49EvaluateReleaseClaim(
      'MOBILE_READY',
      [responsivePortal],
      ['RESPONSIVE_PORTAL'],
    );
    expect(decision.supported).toBe(false);
    expect(decision.reasons).toEqual(
      expect.arrayContaining([
        'APPEARANCE_IS_NOT_EVIDENCE',
        'O_49_3_NO_NATIVE_OR_PWA_JOURNEY',
        'NO_ADMITTED_JOURNEY',
      ]),
    );
    expect(f49EvaluateReleaseClaim('PWA', [responsivePortal]).supported).toBe(
      false,
    );
    expect(
      f49EvaluateReleaseClaim('NATIVE', [responsivePortal]).supported,
    ).toBe(false);
  });
});

// ===========================================================================
// Feature 73 D3 anchors (FR-016, FR-021)
// ===========================================================================

describe('IntegrationsTestService', () => {
  function build(rows: ProviderOperationDecision[]) {
    const http = {
      get: jest.fn((url: string) =>
        url.includes('africastalking')
          ? of({ data: { UserData: { balance: 'KES 10' } } })
          : of({ data: { access_token: 'tok' } }),
      ),
      post: jest.fn(),
    };
    const prisma = prismaDouble();
    const decisions = fakeDecisions(rows);
    const messaging = new IntegrationsMessagingTestService(
      http as any,
      prisma as any,
      decisions as any,
    );
    const service = new IntegrationsTestService(
      http as any,
      { getCredentials: jest.fn() } as any,
      messaging,
      prisma as any,
      decisions as any,
    );
    const safaricomCalls = () =>
      http.get.mock.calls.filter(([url]) => String(url).includes('safaricom'));
    return { service, http, safaricomCalls };
  }

  const AT_SANDBOX = { apiKey: 'at-key-tag', username: 'sandbox' };

  it('denies a sandbox merchant or expired callback contract and leaves a separately valid provider available', async () => {
    const notAdmitted = (reason: string) => ({
      code: ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
      details: { reason },
    });

    // 1. A sandbox merchant against a live-approved decision.
    const liveOnly = build([
      mpesaDecision({
        environment: 'live',
        status: 'LIVE_APPROVED',
        evidence: evidence('live', COLLECTION_EVIDENCE),
      }),
      smsDecision(),
    ]);
    await expect(
      liveOnly.service.testConnection(
        't1',
        'mpesa',
        'safaricom',
        MPESA_SANDBOX,
      ),
    ).rejects.toMatchObject(notAdmitted('environment_mismatch'));
    expect(liveOnly.safaricomCalls()).toHaveLength(0);

    // 2. An expired callback contract on the exact sandbox decision.
    const expired = build([
      mpesaDecision({
        evidence: evidence('sandbox', COLLECTION_EVIDENCE, {
          callback_contract: { valid_to: new Date('2026-10-01T00:00:00Z') },
        }),
      }),
      smsDecision(),
    ]);
    await expect(
      expired.service.testConnection('t1', 'mpesa', 'safaricom', MPESA_SANDBOX),
    ).rejects.toMatchObject(notAdmitted('evidence_expired'));
    expect(expired.safaricomCalls()).toHaveLength(0);

    // The separately valid SMS provider stays available in both worlds.
    for (const world of [liveOnly, expired]) {
      const sms = await world.service.testConnection(
        't1',
        'sms',
        'africastalking',
        AT_SANDBOX,
      );
      expect(sms).toMatchObject({ success: true, provider_status: 'SANDBOX' });
    }
  });

  it('never promotes a sandbox pass or secret placeholder to production ENABLED', async () => {
    // A sandbox PASS reports SANDBOX, never ENABLED.
    const sandbox = build([mpesaDecision()]);
    const pass = await sandbox.service.testConnection(
      't1',
      'mpesa',
      'safaricom',
      MPESA_SANDBOX,
    );
    expect(pass).toMatchObject({ success: true, provider_status: 'SANDBOX' });
    expect(JSON.stringify(pass)).not.toContain('ENABLED');
    expect(sandbox.safaricomCalls()[0][0]).toContain(
      'https://sandbox.safaricom.co.ke',
    );

    // A secret placeholder is refused before any provider call.
    for (const placeholder of ['********', '<consumer-secret>', 'changeme']) {
      const world = build([mpesaDecision()]);
      await expect(
        world.service.testConnection('t1', 'mpesa', 'safaricom', {
          ...MPESA_SANDBOX,
          consumerSecret: placeholder,
        }),
      ).rejects.toMatchObject({
        code: ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
        details: { reason: 'secret_placeholder' },
      });
      expect(world.http.get).not.toHaveBeenCalled();
    }

    // Even a LIVE_APPROVED decision with complete live evidence cannot yield
    // a production effect while ADR-007's enforcer is absent.
    const live = build([
      mpesaDecision({
        environment: 'live',
        status: 'LIVE_APPROVED',
        evidence: evidence('live', COLLECTION_EVIDENCE),
      }),
    ]);
    await expect(
      live.service.testConnection('t1', 'mpesa', 'safaricom', {
        ...MPESA_SANDBOX,
        isSandbox: false,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
      details: { reason: 'release_authority_absent' },
    });
    expect(live.safaricomCalls()).toHaveLength(0);

    // The projected status is clamped below ENABLED in this runtime.
    expect(productionSafeStatus('ENABLED')).toBe('LIVE_PENDING_RELEASE');
  });
});

describe('BPB-API-PROVIDER-OBSERVABILITY primitive', () => {
  it('BP-BLUEPRINT-0413-AC-001 bounds provider test actions per target and per operation without locking the victim or the shared origin', async () => {
    const limits =
      ABUSE_BUDGET_CONFIG.operations['integrations.provider-test'].limits;
    const { attempt } = budgetGuardHarness();
    const messaging = {
      testSms: jest.fn().mockResolvedValue({ success: true }),
      testEmail: jest.fn().mockResolvedValue({ success: true }),
      testWhatsapp: jest.fn().mockResolvedValue({ success: true }),
    };
    const svc = new IntegrationsTestService(
      { get: jest.fn(), post: jest.fn() } as never,
      { getCredentials: jest.fn() } as never,
      messaging as unknown as IntegrationsMessagingTestService,
    );
    const nat = '198.51.100.30';
    const probe = async (
      user: { sub: string; tenant_id: string },
      type: string,
      provider: string,
    ): Promise<string> => {
      const gate = await attempt(PROVIDER_TEST_BUDGET, {
        ip: nat,
        params: { type },
        body: { provider },
        user,
      });
      if (gate.outcome !== 'ok') return gate.outcome;
      await svc.testConnection(user.tenant_id, type, provider, {
        apiKey: 'sandbox-fixture',
      });
      return 'ok';
    };
    const tenantA = '00000000-0000-4000-8000-00000000000a';
    const tenantB = '00000000-0000-4000-8000-00000000000b';
    const noisy = { sub: 'admin-noisy', tenant_id: tenantA };

    const outcomes: string[] = [];
    for (let i = 0; i < 30; i += 1)
      outcomes.push(await probe(noisy, 'email', 'resend'));
    // Per target: at most `target` provider calls ever leave the platform.
    expect(messaging.testEmail).toHaveBeenCalledTimes(limits.target!);
    expect(outcomes.filter((o) => o === 'ok')).toHaveLength(limits.target!);
    expect(
      outcomes
        .filter((o) => o !== 'ok')
        .every((o) => o === ErrorCode.ABUSE_BUDGET_EXCEEDED),
    ).toBe(true);
    // Per operation: the noisy principal is spent even on a fresh target.
    expect(await probe(noisy, 'sms', 'africastalking')).toBe(
      ErrorCode.ABUSE_BUDGET_EXCEEDED,
    );
    expect(messaging.testSms).not.toHaveBeenCalled();
    // The same provider target in another tenant is not locked out.
    expect(
      await probe({ sub: 'admin-b', tenant_id: tenantB }, 'email', 'resend'),
    ).toBe('ok');
    // Another administrator behind the same address keeps working.
    expect(
      await probe({ sub: 'admin-a2', tenant_id: tenantA }, 'sms', 'twilio'),
    ).toBe('ok');
    expect(messaging.testSms).toHaveBeenCalledTimes(1);
  });
});

describe('IntegrationsTestService payment probes once the gate admits them', () => {
  it('calls the Airtel and Stripe probes and reports the admitted status', async () => {
    await jest.isolateModulesAsync(async () => {
      jest.doMock('./integrations-provider-gate.helper', () => ({
        ...jest.requireActual('./integrations-provider-gate.helper'),
        admitPaymentConnectionTest: jest.fn().mockResolvedValue({
          decision_id: 'd-admit',
          provider_status: 'SANDBOX',
          environment: 'sandbox',
        }),
      }));
      const { of: rxOf } = await import('rxjs');
      const { IntegrationsTestService: Svc } =
        await import('./integrations-test.service');
      const http = {
        get: jest.fn().mockReturnValue(rxOf({ data: { object: 'balance' } })),
        post: jest
          .fn()
          .mockReturnValue(rxOf({ data: { access_token: 'tok' } })),
      };
      const service = new Svc(
        http as never,
        { getCredentials: jest.fn() } as never,
        { testEmail: jest.fn(), testSms: jest.fn() } as never,
      );
      const airtel = await service.testConnection(
        't1',
        'airtel',
        'airtel_money',
        {
          api_key: 'client-id',
          api_secret: 'client-secret',
          environment: 'sandbox',
        },
      );
      expect(airtel).toMatchObject({
        success: true,
        provider_status: 'SANDBOX',
      });
      expect(http.post.mock.calls[0][0]).toContain('openapiuat.airtel.africa');
      const stripe = await service.testConnection('t1', 'stripe', 'stripe', {
        secret_key: 'sk_test_value',
      });
      expect(stripe).toMatchObject({
        success: true,
        provider_status: 'SANDBOX',
      });
      expect(http.get).toHaveBeenCalledWith(
        'https://api.stripe.com/v1/balance',
        expect.objectContaining({
          headers: { Authorization: 'Bearer sk_test_value' },
        }),
      );
    });
  });
});
