import type { FactoryProvider } from '@nestjs/common';
import { createClient } from '@supabase/supabase-js';
import { AuthModule } from './auth.module';

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => ({ auth: {} })),
}));

const names = [
  'SUPABASE_URL',
  'SUPABASE_INTERNAL_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_ANON_KEY',
] as const;
let saved: NodeJS.ProcessEnv;
beforeEach(() => {
  saved = { ...process.env };
  Object.assign(process.env, {
    SUPABASE_URL: 'https://provider.example.test',
    SUPABASE_INTERNAL_URL: 'https://internal.example.test',
    SUPABASE_SERVICE_ROLE_KEY: 'test-key',
    VITE_SUPABASE_URL: 'https://alias.example.test',
    VITE_SUPABASE_ANON_KEY: 'test-anon',
  });
  jest.mocked(createClient).mockClear();
});
afterEach(() => {
  for (const name of names) {
    if (saved[name] === undefined) delete process.env[name];
    else process.env[name] = saved[name];
  }
});
function factory(): FactoryProvider<unknown> {
  const providers: unknown[] = Reflect.getMetadata('providers', AuthModule);
  const found = providers.find(
    (p): p is FactoryProvider<unknown> =>
      typeof p === 'object' &&
      p !== null &&
      'provide' in p &&
      p.provide === 'SUPABASE_CLIENT',
  );
  if (!found) throw new Error('Missing SUPABASE_CLIENT factory');
  return found;
}
it.each(names.slice(0, 3))(
  'refuses %s before SDK construction without public aliases',
  (name) => {
    for (const value of [undefined, '', '   ']) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
      expect(() => factory().useFactory()).toThrow(
        `SUPABASE_NOT_CONFIGURED: ${name}`,
      );
      expect(createClient).not.toHaveBeenCalled();
    }
  },
);
it('constructs the backend client only with explicit internal route and server credential', () => {
  expect(factory().useFactory()).toEqual({ auth: {} });
  expect(createClient).toHaveBeenCalledWith(
    'https://internal.example.test',
    'test-key',
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
});
