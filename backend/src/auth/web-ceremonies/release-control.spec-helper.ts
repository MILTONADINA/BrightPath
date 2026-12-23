import { unitPrisma } from '../role-grants/role-grants.spec-helper';
import { loadBffConfig } from '../bff-config.helper';
import { createBffWebSessionRuntime } from '../bff-web-session.runtime';
import { createWebCeremoniesRuntime } from './web-ceremonies.runtime';

const key = (byte: number) => Buffer.alloc(32, byte).toString('base64url');
const ENV = {
  BFF_WEB_SESSION_ENABLED: 'true',
  BFF_CEREMONIES_ENABLED: 'true',
  BFF_PORTAL_ORIGIN: 'https://portal.example.test',
  BFF_SESSION_ACTIVE_KEY_ID: 'v1',
  BFF_SESSION_KEYS: 'v1',
  BFF_HANDLE_KEY_V1: key(1),
  BFF_ENCRYPTION_KEY_V1: key(2),
  BFF_IDLE_TIMEOUT_SECONDS: '1800',
  BFF_ABSOLUTE_TIMEOUT_SECONDS: '43200',
  SUPABASE_URL: 'https://provider.example.test',
  SUPABASE_INTERNAL_URL: 'https://provider.example.test',
  // Explicit synthetic attempt windows: none is compiled in (INV-TRUTH-247).
  BFF_LOGIN_ATTEMPT_SECONDS: '60',
  BFF_REFRESH_ATTEMPT_SECONDS: '30',
  BFF_PROVIDER_TIMEOUT_MS: '10000',
  SUPABASE_ANON_KEY: 'unit-test-placeholder',
};

/** Real composition, with no provider adapter or database connection opened. */
export function releaseControlCeremonies(prisma = unitPrisma()) {
  const bff = createBffWebSessionRuntime(loadBffConfig(ENV), ENV, prisma, {
    validateProviderAccessToken: jest.fn(),
    applyBrowserSupportElevation: jest.fn(),
  });
  const runtime = createWebCeremoniesRuntime(ENV, bff, prisma);
  if (!runtime) throw new Error('runtime not built');
  return runtime;
}
