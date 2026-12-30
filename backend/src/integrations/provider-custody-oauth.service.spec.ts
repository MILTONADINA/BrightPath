import {
  OAUTH_CONNECT_OPERATION,
  ProviderCustodyOAuthService,
} from './provider-custody-oauth.service';
import {
  ProviderOAuthAdapter,
  ProviderTokenSet,
} from './provider-custody.helper';
import {
  ceremonyHash,
  containsProviderSecret,
} from './provider-custody-oauth-policy.helper';
import { ErrorCode } from '../common/errors/error-codes';

const NOW = new Date('2026-11-10T12:00:00Z');
const REDIRECT = 'https://api.example.test/api/v1/integrations/oauth/callback';
const ALICE = { tenantId: 't1', principalId: 'u1' };
const TOKENS: ProviderTokenSet = {
  access_token: ['ya29', 'SECRET-ACCESS'].join('.'),
  refresh_token: '1//SECRET-REFRESH',
  expires_at: null,
  account_ref: 'acct-1',
  scopes: ['classroom.courses.readonly'],
};

function setup(
  over: {
    adapters?: Map<string, ProviderOAuthAdapter>;
    admitted?: boolean;
  } = {},
) {
  const starts: any[] = [];
  const settings: any[] = [];
  const exchangeCode = jest.fn().mockResolvedValue(TOKENS);
  const adapter: ProviderOAuthAdapter = {
    provider: 'google_classroom',
    integration_type: 'lms',
    environment: 'sandbox',
    product_version: 'classroom-v1',
    scopes: ['classroom.courses.readonly'],
    authorizationUrl: (p) =>
      `https://sandbox.provider.test/auth?state=${p.state}&code_challenge=${p.pkce_challenge}`,
    exchangeCode,
  };
  const prisma: any = {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ country_code: 'KE' }),
    },
    integration_oauth_starts: {
      create: jest.fn(async ({ data }) => {
        const row = { id: `s${starts.length + 1}`, ...data };
        starts.push(row);
        return row;
      }),
      findFirst: jest.fn(
        async ({ where }) =>
          starts.find(
            (s) =>
              s.tenant_id === where.tenant_id &&
              s.state_hash === where.state_hash,
          ) ?? null,
      ),
      updateMany: jest.fn(async ({ where, data }) => {
        const row = starts.find(
          (s) =>
            s.id === where.id &&
            s.tenant_id === where.tenant_id &&
            !s.consumed_at &&
            s.expires_at > where.expires_at.gt,
        );
        if (!row) return { count: 0 };
        Object.assign(row, data);
        return { count: 1 };
      }),
    },
    integration_settings: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }) => settings.push(data)),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const encryption: any = {
    encrypt: (v: string) => `enc(${Buffer.from(v).toString('base64')})`,
    decrypt: (v: string) => Buffer.from(v.slice(4, -1), 'base64').toString(),
  };
  const config: any = { get: () => REDIRECT };
  const decisions: any = {
    assertAdmitted: jest.fn(async () => {
      if (over.admitted === false) {
        const { DomainException } =
          await import('../common/errors/domain.exception');
        throw new DomainException(
          ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
          'no',
        );
      }
      return 'dec-1';
    }),
    invalidateAllForProvider: jest.fn().mockResolvedValue(1),
  };
  const adapters = over.adapters ?? new Map([['google_classroom', adapter]]);
  const service = new ProviderCustodyOAuthService(
    prisma,
    encryption,
    config,
    decisions,
    adapters,
  );
  return { service, prisma, starts, settings, exchangeCode, decisions };
}

function stateFrom(url: string): string {
  return new URL(url).searchParams.get('state') as string;
}

describe('US-73.1 / FR-001 backend-owned OAuth start', () => {
  it('persists a hashed, single-use record and returns only the redirect', async () => {
    const { service, starts } = setup();
    const res = await service.start(
      ALICE,
      'google_classroom',
      'acct-1',
      'browser-A',
      NOW,
    );
    expect(Object.keys(res).sort()).toEqual(['expires_at', 'redirect_url']);
    const state = stateFrom(res.redirect_url);
    expect(starts[0].state_hash).toBe(ceremonyHash(state));
    expect(JSON.stringify(starts[0])).not.toContain(state);
    expect(starts[0]).toMatchObject({
      tenant_id: 't1',
      principal_id: 'u1',
      account_ref: 'acct-1',
      consumed_at: null,
    });
  });

  it('refuses a provider with no reviewed adapter (installed SDK is not support)', async () => {
    const { service } = setup({ adapters: new Map() });
    await expect(
      service.start(ALICE, 'zoom', 'a', 'b', NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
    });
  });

  it('refuses when no current provider decision admits the connection', async () => {
    const { service, starts } = setup({ admitted: false });
    await expect(
      service.start(ALICE, 'google_classroom', 'acct-1', 'b', NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
    });
    expect(starts).toHaveLength(0);
  });
});

describe('US-73.1 / FR-002 replayed state is refused before any provider call (BP-BLUEPRINT-0444-AC-001)', () => {
  async function started() {
    const ctx = setup();
    const res = await ctx.service.start(
      ALICE,
      'google_classroom',
      'acct-1',
      'browser-A',
      NOW,
    );
    return { ...ctx, state: stateFrom(res.redirect_url) };
  }

  it.each([
    ['a second browser', ALICE, 'browser-B'],
    ['a second principal', { tenantId: 't1', principalId: 'u2' }, 'browser-A'],
    ['another tenant', { tenantId: 't2', principalId: 'u1' }, 'browser-A'],
  ])('refuses %s', async (_l, who, browser) => {
    const { service, state, exchangeCode } = await started();
    await expect(
      service.callback(who, state, 'code', browser, NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.INTEGRATION_OAUTH_STATE_INVALID,
    });
    expect(exchangeCode).not.toHaveBeenCalled();
  });

  it('refuses a changed redirect', async () => {
    const { service, state, exchangeCode } = await started();
    (service as any).config = { get: () => 'https://evil.example.test/cb' };
    await expect(
      service.callback(ALICE, state, 'code', 'browser-A', NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.INTEGRATION_OAUTH_STATE_INVALID,
    });
    expect(exchangeCode).not.toHaveBeenCalled();
  });

  it('exactly one of two callbacks wins; the replay is refused without a provider call', async () => {
    const { service, state, exchangeCode } = await started();
    await expect(
      service.callback(ALICE, state, 'code', 'browser-A', NOW),
    ).resolves.toEqual({
      provider: 'google_classroom',
      oauth_status: 'CONNECTED',
    });
    await expect(
      service.callback(ALICE, state, 'code', 'browser-A', NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.INTEGRATION_OAUTH_STATE_INVALID,
    });
    expect(exchangeCode).toHaveBeenCalledTimes(1);
  });

  it('refuses when the start row is still valid but the consume loses the race', async () => {
    const { service, state, prisma, exchangeCode } = await started();
    prisma.integration_oauth_starts.updateMany.mockResolvedValueOnce({
      count: 0,
    });
    await expect(
      service.callback(ALICE, state, 'code', 'browser-A', NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.INTEGRATION_OAUTH_STATE_INVALID,
    });
    expect(exchangeCode).not.toHaveBeenCalled();
    expect(OAUTH_CONNECT_OPERATION).toBe('integration.oauth.connect');
  });

  it('refuses an expired start record', async () => {
    const { service, state, exchangeCode } = await started();
    const late = new Date(NOW.getTime() + 11 * 60 * 1000);
    await expect(
      service.callback(ALICE, state, 'code', 'browser-A', late),
    ).rejects.toMatchObject({
      code: ErrorCode.INTEGRATION_OAUTH_STATE_INVALID,
    });
    expect(exchangeCode).not.toHaveBeenCalled();
  });

  it('discards tokens for a different provider account', async () => {
    const { service, state, exchangeCode, settings } = await started();
    exchangeCode.mockResolvedValueOnce({ ...TOKENS, account_ref: 'other' });
    await expect(
      service.callback(ALICE, state, 'code', 'browser-A', NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.INTEGRATION_OAUTH_STATE_INVALID,
    });
    expect(settings).toHaveLength(0);
  });
});

describe('FR-003 tokens are stored encrypted and never returned', () => {
  it('stores ciphertext only and the response carries no secret', async () => {
    const { service, settings } = setup();
    const res = await service.start(
      ALICE,
      'google_classroom',
      'acct-1',
      'browser-A',
      NOW,
    );
    const out = await service.callback(
      ALICE,
      stateFrom(res.redirect_url),
      'code',
      'browser-A',
      NOW,
    );
    expect(containsProviderSecret(out)).toBe(false);
    expect(JSON.stringify(out)).not.toContain('SECRET');
    expect(JSON.stringify(settings)).not.toContain('SECRET-ACCESS');
    expect(settings[0]).toMatchObject({
      oauth_status: 'CONNECTED',
      is_active: false,
      token_version: 1,
    });
  });

  it('disconnect deletes token material and invalidates dependent decisions', async () => {
    const { service, prisma, decisions } = setup();
    prisma.integration_settings.updateMany.mockResolvedValueOnce({ count: 1 });
    await expect(
      service.disconnect(ALICE, 'google_classroom', NOW),
    ).resolves.toEqual({
      disconnected: true,
      decisions_invalidated: 1,
    });
    expect(prisma.integration_settings.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 't1', provider: 'google_classroom' },
        data: expect.objectContaining({
          oauth_token_encrypted: null,
          is_active: false,
        }),
      }),
    );
    expect(decisions.invalidateAllForProvider).toHaveBeenCalledWith(
      't1',
      'google_classroom',
      'disconnected',
      NOW,
    );
  });
});
