import { ConfigService } from '@nestjs/config';
import { createDecipheriv, createHash } from 'node:crypto';
import { EventFeedCursorService } from './event-feed-cursor.service';

const config = (secret?: string) =>
  new ConfigService(secret ? { SUPABASE_JWT_SECRET: secret } : {});

describe('EventFeedCursorService', () => {
  // INV-VERIFY-081 (hermetic env): ConfigService falls back to process.env, so an ambient
  // SUPABASE_JWT_SECRET would defeat the absent-key assertion.
  const savedSecret = process.env.SUPABASE_JWT_SECRET;
  beforeEach(() => {
    delete process.env.SUPABASE_JWT_SECRET;
  });
  afterEach(() => {
    if (savedSecret === undefined) delete process.env.SUPABASE_JWT_SECRET;
    else process.env.SUPABASE_JWT_SECRET = savedSecret;
  });
  const now = Date.parse('2026-09-04T12:00:00.000Z');

  it('requires server-only key material', () => {
    expect(() => new EventFeedCursorService(config())).toThrow(
      'SUPABASE_JWT_SECRET is required for cursors',
    );
  });

  it('round-trips across instances', () => {
    const writer = new EventFeedCursorService(config('shared-secret'));
    const reader = new EventFeedCursorService(config('shared-secret'));
    const token = writer.encode('tenant-sensitive', 'user-sensitive', 42n, now);

    expect(
      reader.decode(token, 'tenant-sensitive', 'user-sensitive', now),
    ).toEqual({ cursor: 42n, issuedAtMs: now });
  });

  it('authenticates and encrypts the complete principal and position envelope', () => {
    const codec = new EventFeedCursorService(config('shared-secret'));
    const bytes = Buffer.from(
      codec.encode('tenant-sensitive', 'user-sensitive', 42n, now),
      'base64url',
    );
    // Decode independently with the platform primitive. Looking for the short
    // string "42" in random base64 text is neither privacy proof nor stable.
    expect(bytes[0]).toBe(1);
    const key = createHash('sha256')
      .update('brightpath:event-feed-cursor:key:v1\0shared-secret', 'utf8')
      .digest();
    const decipher = createDecipheriv(
      'aes-256-gcm',
      key,
      bytes.subarray(1, 13),
      { authTagLength: 16 },
    );
    decipher.setAAD(Buffer.from('brightpath:event-feed-cursor:v1', 'utf8'));
    decipher.setAuthTag(bytes.subarray(13, 29));
    const plaintext = Buffer.concat([
      decipher.update(bytes.subarray(29)),
      decipher.final(),
    ]);
    expect(JSON.parse(plaintext.toString('utf8'))).toEqual({
      v: 1,
      t: 'tenant-sensitive',
      u: 'user-sensitive',
      c: '42',
      i: now,
    });
  });

  it('binds a cursor to tenant, user, key, integrity, and retention', () => {
    const codec = new EventFeedCursorService(config('cursor-secret'));
    const token = codec.encode('tenant-1', 'user-1', 0n, now);

    expect(codec.decode(token, 'tenant-2', 'user-1', now)).toBeNull();
    expect(codec.decode(token, 'tenant-1', 'user-2', now)).toBeNull();
    expect(
      new EventFeedCursorService(config('other-secret')).decode(
        token,
        'tenant-1',
        'user-1',
        now,
      ),
    ).toBeNull();
    // Mutate a byte, not a base64 character that may already be A or change
    // only unused padding bits. Each case is guaranteed to alter the frame.
    for (const offset of [0, 1, 13, 29]) {
      const altered = Buffer.from(token, 'base64url');
      altered[offset] ^= 1;
      expect(
        codec.decode(altered.toString('base64url'), 'tenant-1', 'user-1', now),
      ).toBeNull();
    }
    expect(
      codec.decode(token, 'tenant-1', 'user-1', now + 7 * 86_400_000 + 1),
    ).toBeNull();
    expect(
      codec.decode(token, 'tenant-1', 'user-1', now - 5 * 60_000 - 1),
    ).toBeNull();
  });

  it('refuses a cursor whose authentication tag is shortened', () => {
    const codec = new EventFeedCursorService(config('cursor-secret'));
    const bytes = Buffer.from(
      codec.encode('tenant-1', 'user-1', 7n, now),
      'base64url',
    );
    for (const tagBytes of [4, 8, 12, 15]) {
      const shortened = Buffer.concat([
        bytes.subarray(0, 13 + tagBytes),
        bytes.subarray(29),
      ]).toString('base64url');
      expect(codec.decode(shortened, 'tenant-1', 'user-1', now)).toBeNull();
    }
  });

  it('opens a cursor issued before the tag length was stated', () => {
    // Recorded from the codec as it was: default tag length, fixed IV.
    const earlier =
      'AQcHBwcHBwcHBwcHBzMHBNOTcz8hvygDayEDR0of5p4BfgDh7mHb82_i_UjEDEVgWNrClX0W1I_dlOaflOVDBRpI496_XFbJlVPJ0VqeQ4RYVEgo-WkfdVhv';
    const codec = new EventFeedCursorService(config('cursor-secret'));
    expect(codec.decode(earlier, 'tenant-1', 'user-1', now)).toEqual({
      cursor: 7n,
      issuedAtMs: now,
    });
  });

  it.each([
    '',
    'not-base64!',
    'AQ',
    'AgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  ])('rejects malformed cursor %p', (token) => {
    const codec = new EventFeedCursorService(config('cursor-secret'));
    expect(codec.decode(token, 'tenant-1', 'user-1', now)).toBeNull();
  });
});
