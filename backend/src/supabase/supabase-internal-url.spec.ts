import { ConfigService } from '@nestjs/config';
import { createClient } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service';

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(),
}));

const PUBLIC_URL = 'https://api.example.org';
const INTERNAL_URL = 'http://api-gw:8000';

function buildService(
  env: Record<string, string | undefined>,
): SupabaseService {
  const config = {
    get: jest.fn((key: string) => env[key]),
  } as unknown as ConfigService;
  return new SupabaseService(config);
}

describe('SupabaseService internal REST origin (SUPABASE_INTERNAL_URL)', () => {
  const mockedCreateClient = jest.mocked(createClient);

  beforeEach(() => {
    mockedCreateClient.mockReset();
    mockedCreateClient.mockReturnValue({ auth: {} } as never);
  });

  it('uses SUPABASE_INTERNAL_URL for the server-side client when set', () => {
    const service = buildService({
      SUPABASE_URL: PUBLIC_URL,
      SUPABASE_INTERNAL_URL: INTERNAL_URL,
      SUPABASE_SERVICE_ROLE_KEY: 'service-key',
    });

    service.onModuleInit();

    expect(mockedCreateClient).toHaveBeenCalledTimes(1);
    expect(mockedCreateClient.mock.calls[0][0]).toBe(INTERNAL_URL);
    expect(mockedCreateClient.mock.calls[0][0]).not.toBe(PUBLIC_URL);
  });

  it('uses the public SUPABASE_URL when SUPABASE_INTERNAL_URL is unset', () => {
    const service = buildService({
      SUPABASE_URL: PUBLIC_URL,
      SUPABASE_SERVICE_ROLE_KEY: 'service-key',
    });

    service.onModuleInit();

    expect(mockedCreateClient.mock.calls[0][0]).toBe(PUBLIC_URL);
  });

  it('treats an empty SUPABASE_INTERNAL_URL (compose default) as unset', () => {
    const service = buildService({
      SUPABASE_URL: PUBLIC_URL,
      SUPABASE_INTERNAL_URL: '',
      SUPABASE_SERVICE_ROLE_KEY: 'service-key',
    });

    service.onModuleInit();

    expect(mockedCreateClient.mock.calls[0][0]).toBe(PUBLIC_URL);
  });

  it.each([
    ['a non-http scheme', 'postgres://db:5432/postgres'],
    ['a bare host', 'api-gw:8000'],
    ['not a URL', 'not a url'],
  ])(
    'rejects an invalid SUPABASE_INTERNAL_URL (%s) at startup',
    (_label, value) => {
      const service = buildService({
        SUPABASE_URL: PUBLIC_URL,
        SUPABASE_INTERNAL_URL: value,
        SUPABASE_SERVICE_ROLE_KEY: 'service-key',
      });

      expect(() => service.onModuleInit()).toThrow(
        'SUPABASE_INTERNAL_URL must be an http or https URL',
      );
      expect(mockedCreateClient).not.toHaveBeenCalled();
    },
  );

  it('does not echo the rejected value in the error', () => {
    const service = buildService({
      SUPABASE_URL: PUBLIC_URL,
      SUPABASE_INTERNAL_URL: 'ftp://leaky-host.invalid/secret-path',
      SUPABASE_SERVICE_ROLE_KEY: 'service-key',
    });

    expect(() => service.onModuleInit()).toThrow(Error);
    try {
      service.onModuleInit();
    } catch (error) {
      expect((error as Error).message).not.toContain('leaky-host');
    }
  });
});
