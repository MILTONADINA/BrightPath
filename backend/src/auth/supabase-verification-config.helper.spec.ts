import Joi from 'joi';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { ConfigService } from '@nestjs/config';
import { EventFeedCursorService } from '../events/event-feed-cursor.service';
import { EventsModule } from '../events/events.module';
import { supabaseVerificationConfig } from './supabase-verification-config.helper';

const schema = Joi.object(supabaseVerificationConfig);
describe('Supabase verification startup configuration', () => {
  // INV-VERIFY-081 (hermetic env): ConfigService falls back to process.env, so ambient cursor
  // key material would mask the JWKS-only (no legacy secret) case.
  const ISOLATED = ['SUPABASE_JWT_SECRET', 'EVENT_FEED_CURSOR_SECRET'] as const;
  const saved = ISOLATED.map((key) => [key, process.env[key]] as const);
  beforeEach(() => {
    for (const key of ISOLATED) delete process.env[key];
  });
  afterEach(() => {
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  it('admits legacy settings and JWKS-only settings with independent cursor custody', () => {
    expect(
      schema.validate({
        SUPABASE_URL: 'https://unit.supabase.co',
        SUPABASE_JWT_SECRET: 'test-legacy',
        EVENT_FEED_CURSOR_SECRET: 'test-cursor',
      }).error,
    ).toBeUndefined();
    expect(
      schema.validate({
        SUPABASE_URL: 'http://127.0.0.1:54321',
        EVENT_FEED_CURSOR_SECRET: 'test-cursor',
      }).error,
    ).toBeUndefined();
  });
  it.each([
    {},
    { SUPABASE_JWT_SECRET: 'legacy' },
    { SUPABASE_URL: 'ftp://unit.invalid', EVENT_FEED_CURSOR_SECRET: 'cursor' },
    { SUPABASE_URL: 'not-a-url', SUPABASE_JWT_SECRET: 'legacy' },
  ])(
    'refuses startup when a trusted issuer/JWKS origin is unavailable: %j',
    (config) => {
      expect(schema.validate(config).error).toBeDefined();
    },
  );
  it('retains the separate cursor encryption prerequisite', () => {
    expect(
      schema.validate({ SUPABASE_URL: 'https://unit.supabase.co' }).error
        ?.message,
    ).toContain('EVENT_FEED_CURSOR_SECRET');
  });
  it('keys cursors only by EVENT_FEED_CURSOR_SECRET; a JWT-secret-keyed cursor forces a resync (FR-005)', () => {
    const providers: unknown[] = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      EventsModule,
    );
    const provider = providers.find(
      (
        entry,
      ): entry is {
        provide: typeof EventFeedCursorService;
        useFactory: (config: ConfigService) => EventFeedCursorService;
      } =>
        typeof entry === 'object' &&
        entry !== null &&
        'provide' in entry &&
        entry.provide === EventFeedCursorService,
    );
    expect(provider).toBeDefined();
    const codec = provider?.useFactory(
      new ConfigService({
        SUPABASE_JWT_SECRET: 'legacy',
        EVENT_FEED_CURSOR_SECRET: 'cursor',
      }),
    );
    const dedicated = new EventFeedCursorService(
      new ConfigService({ SUPABASE_JWT_SECRET: 'cursor' }),
    );
    const legacy = new EventFeedCursorService(
      new ConfigService({ SUPABASE_JWT_SECRET: 'legacy' }),
    );
    expect(
      codec?.decode(dedicated.encode('tenant', 'user', 1n), 'tenant', 'user')
        ?.cursor,
    ).toBe(1n);
    expect(
      codec?.decode(legacy.encode('tenant', 'user', 1n), 'tenant', 'user'),
    ).toBeNull();
    expect(() =>
      provider?.useFactory(
        new ConfigService({ SUPABASE_JWT_SECRET: 'legacy' }),
      ),
    ).toThrow();
  });
});
