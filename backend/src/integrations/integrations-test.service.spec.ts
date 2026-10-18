import { Test, TestingModule } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { of, throwError } from 'rxjs';
import { IntegrationsTestService } from './integrations-test.service';
import { IntegrationsCredentialsService } from './integrations-credentials.service';
import { IntegrationsMessagingTestService } from './integrations-messaging-test.service';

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
