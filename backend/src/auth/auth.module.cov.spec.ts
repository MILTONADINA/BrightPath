import { AuthModule } from './auth.module';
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
  };

  afterEach(() => {
    process.env.SUPABASE_URL = previous.url;
    process.env.SUPABASE_SERVICE_ROLE_KEY = previous.key;
    process.env.BFF_WEB_SESSION_ENABLED = previous.bff;
  });

  it('builds a client and leaves ceremony runtimes unset when BFF is off', () => {
    process.env.SUPABASE_URL = 'http://127.0.0.1:9';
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
});
