import Joi from 'joi';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { ConfigService } from '@nestjs/config';
import { EventFeedCursorService } from '../events/event-feed-cursor.service';
import { EventsModule } from '../events/events.module';
import { supabaseVerificationConfig } from './supabase-verification-config.helper';

const schema = Joi.object(supabaseVerificationConfig);
describe('Supabase verification startup configuration', () => {
  it('admits legacy settings and JWKS-only settings with independent cursor custody', () => {
    expect(
      schema.validate({
        SUPABASE_URL: 'https://unit.supabase.co',
        SUPABASE_JWT_SECRET: 'test-legacy',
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
  it('preserves legacy cursor keys and supplies the independent key for JWKS-only startup', () => {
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
    for (const config of [
      { SUPABASE_JWT_SECRET: 'legacy', EVENT_FEED_CURSOR_SECRET: 'other' },
      { EVENT_FEED_CURSOR_SECRET: 'cursor' },
    ]) {
      const codec = provider?.useFactory(new ConfigService(config));
      const original = new EventFeedCursorService(
        new ConfigService({
          SUPABASE_JWT_SECRET:
            config.SUPABASE_JWT_SECRET ?? config.EVENT_FEED_CURSOR_SECRET,
        }),
      );
      const token = original.encode('tenant', 'user', 1n);
      expect(codec?.decode(token, 'tenant', 'user').cursor).toBe(1n);
    }
  });
});
