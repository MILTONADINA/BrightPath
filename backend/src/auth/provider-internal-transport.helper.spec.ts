import { providerInternalTransport } from './provider-internal-transport.helper';

const env = {
  SUPABASE_URL: 'https://portal.example.test',
  SUPABASE_INTERNAL_URL: 'http://api-gw:8000',
};
it('SEC-060 routes backend ceremonies privately without changing the public issuer or credentials', async () => {
  const fetcher = jest.fn<typeof fetch>().mockResolvedValue(new Response('{}'));
  const transport = providerInternalTransport(env, fetcher);
  await transport(`${env.SUPABASE_URL}/auth/v1/factors/f/verify`, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer fixture-session',
      'X-BP-Client-IP': 'spoofed',
    },
    body: '{}',
  });
  expect(fetcher.mock.calls[0][0]).toBe(
    'http://api-gw:8000/auth/v1/factors/f/verify',
  );
  const init = fetcher.mock.calls[0][1];
  expect(new Headers(init?.headers).get('Authorization')).toBe(
    'Bearer fixture-session',
  );
  expect(new Headers(init?.headers).get('X-BP-Client-IP')).toBe('127.0.0.1');
  expect(init?.redirect).toBe('error');
  expect(init?.body).toBe('{}');
  expect(env.SUPABASE_URL).toBe('https://portal.example.test');
});
it('SEC-060 preserves hosted transport and rejects non-auth, confused origins and unsafe targets', async () => {
  const fetcher = jest.fn<typeof fetch>();
  expect(
    providerInternalTransport({ SUPABASE_URL: env.SUPABASE_URL }, fetcher),
  ).toBe(fetcher);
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
