import { ConfigService } from '@nestjs/config';
import { createClient } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service';

jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn() }));
const settings = {
  SUPABASE_URL: 'https://identity.example.test',
  SUPABASE_INTERNAL_URL: 'http://gateway.test:8000',
  SUPABASE_SERVICE_ROLE_KEY: 'test-key-1',
};

describe('F-016/F-017 Supabase startup requires exact server configuration', () => {
  beforeEach(() => jest.clearAllMocks());
  for (const name of [
    'SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'SUPABASE_INTERNAL_URL',
  ]) {
    it.each([undefined, '', ' \t '])(
      `refuses missing ${name} (%p), even with public build aliases`,
      (value) => {
        const service = new SupabaseService(
          new ConfigService({
            ...settings,
            [name]: value,
            VITE_SUPABASE_URL: 'https://browser.example.test',
            VITE_SUPABASE_ANON_KEY: 'test-key-2',
          }),
        );
        expect(() => service.onModuleInit()).toThrow(
          `SUPABASE_NOT_CONFIGURED: ${name}`,
        );
        expect(createClient).not.toHaveBeenCalled();
      },
    );
  }
  it('constructs only the configured internal route with a service credential', () => {
    new SupabaseService(new ConfigService(settings)).onModuleInit();
    expect(createClient).toHaveBeenCalledWith(
      'http://gateway.test:8000',
      'test-key-1',
      { auth: { autoRefreshToken: false, persistSession: false } },
    );
  });
  it.each(['SUPABASE_URL', 'SUPABASE_INTERNAL_URL'])(
    'refuses invalid %s without echoing the value',
    (name) => {
      const service = new SupabaseService(
        new ConfigService({
          ...settings,
          [name]: 'ftp://invalid.example.test',
        }),
      );
      expect(() => service.onModuleInit()).toThrow(
        `${name} must be an http or https URL`,
      );
      expect(createClient).not.toHaveBeenCalled();
    },
  );
});
