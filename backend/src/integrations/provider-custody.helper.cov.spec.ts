import { ErrorCode } from '../common/errors/error-codes';
import {
  ProviderOAuthAdapter,
  ProviderTokenSet,
  exchangeOrUnavailable,
  storeProviderTokens,
} from './provider-custody.helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const adapter: ProviderOAuthAdapter = {
  provider: 'google_classroom',
  integration_type: 'lms',
  environment: 'sandbox',
  product_version: 'classroom-v1',
  scopes: ['classroom.readonly'],
  authorizationUrl: () => 'https://sandbox.provider.test/auth',
  exchangeCode: async () => {
    throw new Error('upstream');
  },
};
const tokens: ProviderTokenSet = {
  access_token: 'access-test',
  refresh_token: null,
  expires_at: null,
  account_ref: 'acct-1',
  scopes: ['classroom.readonly'],
};

describe('provider custody token store gaps', () => {
  it('bumps token_version when a settings row already exists', async () => {
    const prisma: any = {
      integration_settings: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'row-1', token_version: 2 }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn(),
      },
    };
    const encryption = { encrypt: (v: string) => `enc:${v.length}` };
    await expect(
      storeProviderTokens(prisma, encryption as never, {
        tenantId: 't1',
        adapter,
        tokens,
        decisionId: 'dec-1',
        now: NOW,
      }),
    ).resolves.toEqual({
      provider: 'google_classroom',
      oauth_status: 'CONNECTED',
    });
    expect(prisma.integration_settings.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'row-1', tenant_id: 't1', token_version: 2 },
        data: expect.objectContaining({
          token_version: 3,
          oauth_status: 'CONNECTED',
        }),
      }),
    );
    expect(prisma.integration_settings.create).not.toHaveBeenCalled();
  });

  it('refuses a concurrent token_version change', async () => {
    const prisma: any = {
      integration_settings: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'row-1', token_version: 2 }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    await expect(
      storeProviderTokens(prisma, { encrypt: () => 'enc' } as never, {
        tenantId: 't1',
        adapter,
        tokens,
        decisionId: null,
        now: NOW,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_ALREADY_EXISTS });
  });

  it('maps a provider code-exchange failure to upstream unavailable', async () => {
    await expect(
      exchangeOrUnavailable(adapter, {
        code: 'c',
        pkce_verifier: 'v',
        nonce: 'n',
        redirect_uri: 'https://api.example.test/cb',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.PROVIDER_UPSTREAM_UNAVAILABLE });
  });
});
