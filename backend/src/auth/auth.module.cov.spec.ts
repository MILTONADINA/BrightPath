import { AuthModule } from './auth.module';
import type { SupabaseClient } from '@supabase/supabase-js';
import { BFF_WEB_SESSION_RUNTIME } from './bff-web-session.runtime';
import { WEB_CEREMONIES_RUNTIME } from './web-ceremonies/web-ceremonies.runtime';
import { WEB_NATIVE_CREDENTIALS_RUNTIME } from './web-native-credentials.helper';

type FactoryProvider = {
  provide?: unknown;
  useFactory?: (...args: unknown[]) => unknown;
};

describe('AuthModule factories', () => {
  const previous = {
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_SERVICE_ROLE_KEY,
    bff: process.env.BFF_WEB_SESSION_ENABLED,
    internal: process.env.SUPABASE_INTERNAL_URL,
  };

  afterEach(() => {
    process.env.SUPABASE_URL = previous.url;
    process.env.SUPABASE_SERVICE_ROLE_KEY = previous.key;
    process.env.BFF_WEB_SESSION_ENABLED = previous.bff;
    if (previous.internal === undefined)
      delete process.env.SUPABASE_INTERNAL_URL;
    else process.env.SUPABASE_INTERNAL_URL = previous.internal;
    jest.restoreAllMocks();
  });

  it('builds a client and leaves ceremony runtimes unset when BFF is off', () => {
    process.env.SUPABASE_URL = 'http://127.0.0.1:9';
    process.env.SUPABASE_INTERNAL_URL = 'http://127.0.0.1:9';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role';
    delete process.env.BFF_WEB_SESSION_ENABLED;
    const providers = Reflect.getMetadata(
      'providers',
      AuthModule,
    ) as FactoryProvider[];
    const byToken = new Map(
      providers
        .filter((p) => p.useFactory)
        .map((p) => [p.provide, p.useFactory!]),
    );
    expect(byToken.get(BFF_WEB_SESSION_RUNTIME)!({}, {})).toBeNull();
    expect(byToken.get(WEB_CEREMONIES_RUNTIME)!(null, {})).toBeNull();
    expect(byToken.get(WEB_NATIVE_CREDENTIALS_RUNTIME)!(null, {})).toBeNull();
    const client = byToken.get('SUPABASE_CLIENT')!() as { auth: unknown };
    expect(client.auth).toBeDefined();
  });

  it('SEC-060 keeps administrative SDK Auth off the public route allowlist', async () => {
    process.env.SUPABASE_URL = 'https://public.example.test';
    process.env.SUPABASE_INTERNAL_URL = 'http://api-gw:8000';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role';
    const fetcher = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ id: '11111111-1111-4111-8111-111111111111' }),
        {
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    );
    const providers = Reflect.getMetadata(
      'providers',
      AuthModule,
    ) as FactoryProvider[];
    const factory = providers.find(
      (p) => p.provide === 'SUPABASE_CLIENT',
    )?.useFactory;
    expect(factory).toBeDefined();
    const client = factory!() as SupabaseClient;
    const result = await client.auth.admin.getUserById(
      '11111111-1111-4111-8111-111111111111',
    );
    expect(result.error).toBeNull();
    expect(fetcher.mock.calls[0][0]).toBe(
      'http://api-gw:8000/auth/v1/admin/users/11111111-1111-4111-8111-111111111111',
    );
    expect(process.env.SUPABASE_URL).toBe('https://public.example.test');
  });
});
