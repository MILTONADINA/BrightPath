import { Test, TestingModule } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { of, throwError } from 'rxjs';
import { IntegrationsTestService } from './integrations-test.service';
import { IntegrationsCredentialsService } from './integrations-credentials.service';
import { IntegrationsMessagingTestService } from './integrations-messaging-test.service';
import { budgetGuardHarness } from '../common/abuse-budget/abuse-budget.spec-helper';
import { PROVIDER_TEST_BUDGET } from '../common/abuse-budget/abuse-budget-routes.helper';
import { ABUSE_BUDGET_CONFIG } from '../common/abuse-budget/abuse-budget.config';
import { ErrorCode } from '../common/errors/error-codes';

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
      ],
    }).compile();

    service = module.get(IntegrationsTestService);
  });

  afterEach(() => jest.clearAllMocks());

  it('hits the Airtel sandbox OAuth endpoint and returns success on a token', async () => {
    mockHttpService.post.mockReturnValue(
      of({ data: { access_token: 'tok-abc' } }),
    );

    const result = await service.testConnection(
      't1',
      'airtel',
      'airtel_money',
      airtelCreds,
    );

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

    await service.testConnection('t1', 'airtel', 'airtel_money', {
      ...airtelCreds,
      environment: 'production',
    });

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

    const result = await service.testConnection(
      't1',
      'airtel',
      'airtel_money',
      airtelCreds,
    );

    expect(result.success).toBe(false);
    expect(result.error).toBe('Connection test failed');
    expect(JSON.stringify(result)).not.toContain('invalid client');
  });

  it('fails closed when the API returns no access token', async () => {
    mockHttpService.post.mockReturnValue(of({ data: {} }));

    const result = await service.testConnection(
      't1',
      'airtel',
      'airtel_money',
      airtelCreds,
    );

    expect(result.success).toBe(false);
    expect(result.error).toContain('No access token');
  });

  it('rejects missing credentials without an HTTP call', async () => {
    const result = await service.testConnection(
      't1',
      'airtel',
      'airtel_money',
      {
        merchant_id: 'M123',
        environment: 'sandbox',
      },
    );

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

    const result = await service.testConnection('t1', 'mpesa', 'safaricom', {
      consumerKey: 'key',
      consumerSecret: 'secret',
      isSandbox: true,
    });

    expect(result).toEqual({ success: false, error: 'Connection test failed' });
    expect(JSON.stringify(result)).not.toContain('secret provider diagnostic');
  });

  it('does not expose a Stripe provider error in the connection result', async () => {
    mockHttpService.get.mockReturnValue(
      throwError(() => ({
        response: { data: { error: { message: 'sk_live leaked diagnostic' } } },
      })),
    );

    const result = await service.testConnection('t1', 'stripe', 'stripe', {
      secret_key: 'sk_test_value',
    });

    expect(result).toEqual({ success: false, error: 'Connection test failed' });
    expect(JSON.stringify(result)).not.toContain('sk_live');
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
      outcomes.filter((o) => o !== 'ok').every(
        (o) => o === ErrorCode.ABUSE_BUDGET_EXCEEDED,
      ),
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
