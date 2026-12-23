import { providerInternalTransport } from './provider-internal-transport.helper';
import { BffProviderExchange } from './bff-provider-exchange.helper';
import { providerPrincipalRequest } from './provider-principal-request.helper';
import { probeDependencies } from './bff-account-probe.helper';
import { createHmac } from 'node:crypto';

const env = {
  SUPABASE_URL: 'https://portal.example.test',
  SUPABASE_INTERNAL_URL: 'http://api-gw:8000',
  AUTH_CEREMONY_HASH_KEY: Buffer.alloc(32, 87).toString('base64url'),
};
it('SEC-087 isolates password accounts with private, normalized, non-address limiter keys', async () => {
  const fetcher = jest.fn<typeof fetch>().mockImplementation(async () =>
    Response.json({
      token_type: 'bearer',
      access_token: 'fixture-access',
      refresh_token: 'fixture-refresh',
    }),
  );
  const exchange = new BffProviderExchange(
    env.SUPABASE_URL,
    'fixture-anon',
    1000,
    providerInternalTransport(env, fetcher),
  );
  for (const email of [
    'One@example.test',
    '  ONE@example.test  ',
    'two@example.test',
  ])
    await exchange.password(email, 'fixture-password');
  const keys = fetcher.mock.calls.map(([url, init]) => {
    expect(new URL(String(url)).origin).toBe(env.SUPABASE_INTERNAL_URL);
    const key = new Headers(init?.headers).get('X-BP-Client-IP');
    expect(key).toMatch(/^[a-f0-9]{64}$/);
    expect(key).not.toBe('127.0.0.1');
    expect(key).not.toContain('@');
    expect(key).not.toContain('example.test');
    return key;
  });
  expect(keys[0]).toBe(keys[1]);
  expect(keys[0]).not.toBe(keys[2]);
});
it('SEC-087 refresh and authenticated ceremonies use the same provider-subject bucket', async () => {
  const fetcher = jest.fn<typeof fetch>().mockImplementation(async () =>
    Response.json({
      token_type: 'bearer',
      access_token: 'access',
      refresh_token: 'refresh',
    }),
  );
  const transport = providerInternalTransport(env, fetcher);
  const exchange = new BffProviderExchange(
    env.SUPABASE_URL,
    'fixture-anon',
    1000,
    transport,
  );
  await exchange.refresh('opaque-refresh', 'subject-one');
  await exchange.refresh('different-opaque-refresh', 'subject-one');
  await exchange.refresh('opaque-refresh', 'subject-two');
  await transport(
    `${env.SUPABASE_URL}/auth/v1/admin/users/subject-one`,
    providerPrincipalRequest(
      { userId: 'subject-one' },
      { headers: { 'X-BP-Client-IP': '203.0.113.2' } },
    ),
  );
  const keys = fetcher.mock.calls.map(([, init]) =>
    new Headers(init?.headers).get('X-BP-Client-IP'),
  );
  expect(keys[0]).toMatch(/^[a-f0-9]{64}$/);
  expect(keys[0]).toBe(keys[1]);
  expect(keys[0]).not.toBe(keys[2]);
  expect(keys[0]).toBe(keys[3]);
  expect(keys[3]).not.toBe('203.0.113.2');
  expect(keys[0]).not.toContain('subject-one');
});
it('SEC-087 refuses absent principal or derivation secret before private network I/O', async () => {
  const fetcher = jest.fn<typeof fetch>();
  const transport = providerInternalTransport(env, fetcher);
  await expect(
    transport(`${env.SUPABASE_URL}/auth/v1/token`, {
      headers: { 'X-BP-Client-IP': 'attacker-selected-key' },
    }),
  ).rejects.toThrow('Missing provider limiter principal');
  const exchange = new BffProviderExchange(
    env.SUPABASE_URL,
    'fixture-anon',
    1000,
    transport,
  );
  await expect(exchange.refresh('opaque-without-owner')).rejects.toMatchObject({
    status: 503,
  });
  expect(fetcher).not.toHaveBeenCalled();
  for (const value of [undefined, 'short', 'not base64!'])
    expect(() =>
      providerInternalTransport(
        { ...env, AUTH_CEREMONY_HASH_KEY: value },
        fetcher,
      ),
    ).toThrow('Invalid AUTH_CEREMONY_HASH_KEY');
});
it('SEC-087 synthetic unknown-account probes retain submitted-identifier isolation and NFKC folding', async () => {
  const fetcher = jest
    .fn<typeof fetch>()
    .mockImplementation(async () => new Response('{}', { status: 400 }));
  const exchange = new BffProviderExchange(
    env.SUPABASE_URL,
    'fixture-anon',
    1000,
    providerInternalTransport(env, fetcher),
  );
  const store = { probeAvailable: async () => undefined };
  for (const identifier of [
    'ＯＮＥ@example.test',
    ' one@EXAMPLE.test ',
    'two@example.test',
  ])
    await probeDependencies(store, exchange, identifier);
  const keys = fetcher.mock.calls.map(([, init]) =>
    new Headers(init?.headers).get('X-BP-Client-IP'),
  );
  expect(keys[0]).toBe(keys[1]);
  expect(keys[0]).not.toBe(keys[2]);
  const bodies = fetcher.mock.calls.map(([, init]) => init?.body);
  expect(bodies[0]).toBe(bodies[1]);
  expect(bodies[0]).toBe(bodies[2]);
  expect(bodies[0]).not.toContain('example.test');
});
it('SEC-087 derives a domain-separated HMAC and rotation changes keys without identity disclosure', async () => {
  const fetcher = jest
    .fn<typeof fetch>()
    .mockImplementation(async () => new Response('{}'));
  const request = (principal: { identifier: string } | { userId: string }) =>
    providerPrincipalRequest(principal, {});
  await providerInternalTransport(env, fetcher)(
    `${env.SUPABASE_URL}/auth/v1/user`,
    request({ identifier: '  ONE@example.test ' }),
  );
  await providerInternalTransport(env, fetcher)(
    `${env.SUPABASE_URL}/auth/v1/user`,
    request({ userId: 'one@example.test' }),
  );
  await providerInternalTransport(
    {
      ...env,
      AUTH_CEREMONY_HASH_KEY: Buffer.alloc(32, 88).toString('base64url'),
    },
    fetcher,
  )(
    `${env.SUPABASE_URL}/auth/v1/user`,
    request({ identifier: 'one@example.test' }),
  );
  const keys = fetcher.mock.calls.map(([, init]) =>
    new Headers(init?.headers).get('X-BP-Client-IP'),
  );
  expect(keys[0]).toBe(
    createHmac('sha256', Buffer.from(env.AUTH_CEREMONY_HASH_KEY, 'base64url'))
      .update('provider-limiter:v1\u0000identifier\u0000')
      .update('one@example.test')
      .digest('hex'),
  );
  expect(keys[0]).not.toBe(keys[1]);
  expect(keys[0]).not.toBe(keys[2]);
});
it('SEC-060 routes backend ceremonies privately without changing the public issuer or credentials', async () => {
  const fetcher = jest.fn<typeof fetch>().mockResolvedValue(new Response('{}'));
  const transport = providerInternalTransport(env, fetcher);
  await transport(
    `${env.SUPABASE_URL}/auth/v1/factors/f/verify`,
    providerPrincipalRequest(
      { userId: 'fixture-user' },
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer fixture-session',
          'X-BP-Client-IP': 'spoofed',
        },
        body: '{}',
      },
    ),
  );
  expect(fetcher.mock.calls[0][0]).toBe(
    'http://api-gw:8000/auth/v1/factors/f/verify',
  );
  const init = fetcher.mock.calls[0][1];
  expect(new Headers(init?.headers).get('Authorization')).toBe(
    'Bearer fixture-session',
  );
  expect(new Headers(init?.headers).get('X-BP-Client-IP')).toMatch(
    /^[a-f0-9]{64}$/,
  );
  expect(new Headers(init?.headers).get('X-BP-Client-IP')).not.toBe('spoofed');
  expect(init?.redirect).toBe('error');
  expect(init?.body).toBe('{}');
  expect(env.SUPABASE_URL).toBe('https://portal.example.test');
});
it('SEC-060 preserves hosted transport and rejects non-auth, confused origins and unsafe targets', async () => {
  const fetcher = jest.fn<typeof fetch>();
  const hosted = providerInternalTransport(
    { SUPABASE_URL: env.SUPABASE_URL, SUPABASE_INTERNAL_URL: env.SUPABASE_URL },
    fetcher,
  );
  await hosted(`${env.SUPABASE_URL}/auth/v1/token`, {
    headers: {
      'X-BP-Client-IP': 'spoofed',
      'Sb-Forwarded-For': '203.0.113.1',
      'X-Forwarded-For': '203.0.113.2',
    },
  });
  expect(fetcher.mock.calls[0][0]).toBe(`${env.SUPABASE_URL}/auth/v1/token`);
  expect(
    new Headers(fetcher.mock.calls[0][1]?.headers).get('X-BP-Client-IP'),
  ).toBeNull();
  expect(
    new Headers(fetcher.mock.calls[0][1]?.headers).get('Sb-Forwarded-For'),
  ).toBeNull();
  expect(
    new Headers(fetcher.mock.calls[0][1]?.headers).get('X-Forwarded-For'),
  ).toBeNull();
  fetcher.mockClear();
  const transport = providerInternalTransport(env, fetcher);
  for (const input of [
    'https://evil.example/auth/v1/token',
    `${env.SUPABASE_URL}/rest/v1/users`,
    `${env.SUPABASE_URL}.evil/auth/v1/token`,
  ])
    await expect(transport(input)).rejects.toThrow(
      'Invalid internal provider request',
    );
  expect(fetcher).not.toHaveBeenCalled();
  for (const target of [
    'http://evil.example',
    ['https://', 'user', ':', 'pass', '@example.test'].join(''),
    'https://example.test/path',
  ])
    expect(() =>
      providerInternalTransport(
        { ...env, SUPABASE_INTERNAL_URL: target },
        fetcher,
      ),
    ).toThrow('Invalid internal provider transport configuration');
});
