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
        SUPABASE_INTERNAL_URL: 'https://custom.supabase.co',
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

  it('refuses VITE_SUPABASE_URL and the anon key when the server inputs are absent', () => {
    expect(() =>
      new SupabaseService(
        configWith({
          VITE_SUPABASE_URL: 'https://vite.supabase.co',
          VITE_SUPABASE_ANON_KEY: 'anon-key',
        }),
      ).onModuleInit(),
    ).toThrow('SUPABASE_NOT_CONFIGURED: SUPABASE_URL');

    expect(createClientMock).not.toHaveBeenCalled();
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
      configWith({
        SUPABASE_URL: 'https://identity.example.test',
        SUPABASE_SERVICE_ROLE_KEY: 'test-key-1',
        SUPABASE_INTERNAL_URL: 'postgres://db:5432/postgres',
      }),
    );

    expect(() => service.onModuleInit()).toThrow(
      'SUPABASE_INTERNAL_URL must be an http or https URL',
    );
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it('refuses before any client construction when server configuration is absent', () => {
    const client = { auth: {} };
    createClientMock.mockReturnValue(client as never);
    const service = new SupabaseService(configWith({}));
    expect(() => service.onModuleInit()).toThrow(
      'SUPABASE_NOT_CONFIGURED: SUPABASE_URL',
    );

    expect(warn).toHaveBeenCalledTimes(0);
    expect(warn).not.toHaveBeenCalled();
    expect(createClientMock).not.toHaveBeenCalled();
    expect(service.getClient()).toBeUndefined();
  });

  it('should NOT warn when service role key is configured (line 27 falsy arm)', () => {
    new SupabaseService(
      configWith({
        SUPABASE_URL: 'https://identity.example.test',
        SUPABASE_INTERNAL_URL: 'https://identity.example.test',
        SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
      }),
    ).onModuleInit();

    expect(warn).not.toHaveBeenCalled();
    expect(createClientMock).toHaveBeenCalledTimes(1);
    expect(createClientMock).toHaveBeenCalledWith(
      'https://identity.example.test',
      'service-role-key',
      CLIENT_OPTIONS,
    );
  });
});
