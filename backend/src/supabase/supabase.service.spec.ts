import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service';

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(),
}));

const createClientMock = jest.mocked(createClient);
const CLIENT_OPTIONS = {
  auth: { autoRefreshToken: false, persistSession: false },
};

/** A ConfigService that answers only the keys given. */
function configWith(values: Record<string, string>): ConfigService {
  const config = new ConfigService();
  jest
    .spyOn(config, 'get')
    .mockImplementation((key: string) => values[key] as never);
  return config;
}

describe('SupabaseService', () => {
  let warn: jest.SpyInstance;

  beforeEach(() => {
    createClientMock.mockReset();
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  afterEach(() => jest.restoreAllMocks());

  it('builds one non-persisting client from SUPABASE_URL and the service role key, and serves it', () => {
    const client = { auth: {} };
    createClientMock.mockReturnValue(client as never);
    const service = new SupabaseService(
      configWith({
        SUPABASE_URL: 'https://custom.supabase.co',
        VITE_SUPABASE_URL: 'https://ignored.example',
        SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
        VITE_SUPABASE_ANON_KEY: 'anon-ignored',
      }),
    );

    service.onModuleInit();

    expect(createClientMock).toHaveBeenCalledTimes(1);
    expect(createClientMock).toHaveBeenCalledWith(
      'https://custom.supabase.co',
      'service-role-key',
      CLIENT_OPTIONS,
    );
    expect(service.getClient()).toBe(client);
    expect(warn).not.toHaveBeenCalled();
  });

  it('falls back to VITE_SUPABASE_URL and the anon key when the primary keys are absent', () => {
    new SupabaseService(
      configWith({
        VITE_SUPABASE_URL: 'https://vite.supabase.co',
        VITE_SUPABASE_ANON_KEY: 'anon-key',
      }),
    ).onModuleInit();

    expect(createClientMock).toHaveBeenCalledWith(
      'https://vite.supabase.co',
      'anon-key',
      CLIENT_OPTIONS,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it('uses SUPABASE_INTERNAL_URL for server REST calls when set', () => {
    new SupabaseService(
      configWith({
        SUPABASE_URL: 'https://public.supabase.co',
        SUPABASE_INTERNAL_URL: 'http://kong:8000',
        SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
      }),
    ).onModuleInit();

    expect(createClientMock).toHaveBeenCalledWith(
      'http://kong:8000',
      'service-role-key',
      CLIENT_OPTIONS,
    );
  });

  it('refuses a non-http SUPABASE_INTERNAL_URL before building a client', () => {
    const service = new SupabaseService(
      configWith({ SUPABASE_INTERNAL_URL: 'postgres://db:5432/postgres' }),
    );

    expect(() => service.onModuleInit()).toThrow(
      'SUPABASE_INTERNAL_URL must be an http or https URL',
    );
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it('warns and builds a keyless local client when no key and no URL are configured', () => {
    const client = { auth: {} };
    createClientMock.mockReturnValue(client as never);
    const service = new SupabaseService(configWith({}));
    service.onModuleInit();

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      'Supabase service role key not found - some features may not work',
    );
    expect(createClientMock).toHaveBeenCalledWith(
      'http://127.0.0.1:54321',
      '',
      CLIENT_OPTIONS,
    );
    expect(service.getClient()).toBe(client);
  });

  it('should NOT warn when service role key is configured (line 27 falsy arm)', () => {
    new SupabaseService(
      configWith({ SUPABASE_SERVICE_ROLE_KEY: 'service-role-key' }),
    ).onModuleInit();

    expect(warn).not.toHaveBeenCalled();
    expect(createClientMock).toHaveBeenCalledTimes(1);
    expect(createClientMock).toHaveBeenCalledWith(
      'http://127.0.0.1:54321',
      'service-role-key',
      CLIENT_OPTIONS,
    );
  });
});
