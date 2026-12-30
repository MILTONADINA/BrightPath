import type { FactoryProvider } from '@nestjs/common';
import { createClient } from '@supabase/supabase-js';
import { AuthModule } from './auth.module';
import { SupabaseStrategy } from './supabase.strategy';

// G6.4: the SUPABASE_CLIENT factory is driven for real; createClient keeps its
// actual implementation but records the URL and key the module resolved.
jest.mock('@supabase/supabase-js', () => {
  const actual: typeof import('@supabase/supabase-js') = jest.requireActual(
    '@supabase/supabase-js',
  );
  return { ...actual, createClient: jest.fn(actual.createClient) };
});

const ENV_KEYS = [
  'SUPABASE_INTERNAL_URL',
  'SUPABASE_URL',
  'VITE_SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
] as const;

function supabaseClientProvider(): FactoryProvider {
  const providers: unknown[] = Reflect.getMetadata('providers', AuthModule);
  const found = providers.find(
    (p): p is FactoryProvider =>
      typeof p === 'object' &&
      p !== null &&
      'provide' in p &&
      p.provide === 'SUPABASE_CLIENT',
  );
  if (!found) throw new Error('SUPABASE_CLIENT provider is not registered');
  return found;
}

describe('AuthModule', () => {
  const saved: Partial<Record<(typeof ENV_KEYS)[number], string>> = {};
  /** The value the factory returned must be exactly createClient's result. */
  const lastClient = (): unknown =>
    jest.mocked(createClient).mock.results.at(-1)?.value;

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
    jest.mocked(createClient).mockClear();
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      const value = saved[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it('registers the SUPABASE_CLIENT factory and exports it with the strategy', () => {
    expect(supabaseClientProvider().useFactory).toBeInstanceOf(Function);
    const exported: unknown[] = Reflect.getMetadata('exports', AuthModule);
    expect(exported).toEqual(
      expect.arrayContaining(['SUPABASE_CLIENT', SupabaseStrategy]),
    );
  });

  it('should create SUPABASE_CLIENT via useFactory (line 21)', () => {
    process.env.SUPABASE_URL = 'https://test.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';
    const client: unknown = supabaseClientProvider().useFactory();
    expect(client).toHaveProperty('auth');
    expect(createClient).toHaveBeenCalledWith(
      'https://test.supabase.co',
      'test-key',
    );
  });

  it('prefers a valid SUPABASE_INTERNAL_URL over the public URL', () => {
    process.env.SUPABASE_INTERNAL_URL = 'http://supabase-kong:8000';
    process.env.SUPABASE_URL = 'https://public.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';
    expect(supabaseClientProvider().useFactory()).toBe(lastClient());
    expect(createClient).toHaveBeenCalledWith(
      'http://supabase-kong:8000',
      'test-key',
    );
  });

  describe('AuthModule branch: VITE_SUPABASE_URL fallback', () => {
    it('should use VITE_SUPABASE_URL when SUPABASE_URL missing', () => {
      process.env.VITE_SUPABASE_URL = 'https://vite-fallback.supabase.co';
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';
      expect(supabaseClientProvider().useFactory()).toBe(lastClient());
      expect(createClient).toHaveBeenCalledWith(
        'https://vite-fallback.supabase.co',
        'test-key',
      );
    });
  });

  describe('AuthModule branch: service role key missing', () => {
    it('should use empty string when service role key is missing', () => {
      process.env.SUPABASE_URL = 'https://test.supabase.co';
      // The empty key reaches createClient, which refuses it at construction.
      expect(() => supabaseClientProvider().useFactory()).toThrow(
        'supabaseKey is required.',
      );
      expect(createClient).toHaveBeenCalledWith('https://test.supabase.co', '');
    });
  });

  describe('SUPABASE_CLIENT factory — all URLs falsy', () => {
    it('should use empty string when both SUPABASE_URL and VITE_SUPABASE_URL are missing', () => {
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';
      expect(() => supabaseClientProvider().useFactory()).toThrow(
        'supabaseUrl is required.',
      );
      expect(createClient).toHaveBeenCalledWith('', 'test-key');
    });
  });
});
