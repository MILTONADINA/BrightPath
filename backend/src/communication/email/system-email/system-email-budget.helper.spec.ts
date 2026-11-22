import {
  isKeyedIdentifier,
  SystemEmailBudgetExceededError,
  systemEmailRecipientKey,
  systemEmailWindowStart,
} from './system-email-budget.helper';

const key = Buffer.alloc(32, 7);

describe('system email budget keys', () => {
  it('keys the normalized recipient: no mailbox is retained and case folds', () => {
    const keyed = systemEmailRecipientKey(key, '  Identity@Example.TEST ');
    expect(keyed).toMatch(/^[0-9a-f]{64}$/);
    expect(keyed).not.toContain('@');
    expect(systemEmailRecipientKey(key, 'identity@example.test')).toBe(keyed);
    expect(systemEmailRecipientKey(key, 'IDENTITY@EXAMPLE.TEST')).toBe(keyed);
    expect(systemEmailRecipientKey(key, 'other@example.test')).not.toBe(keyed);
  });

  it('keys the same mailbox differently under a different deployment key', () => {
    expect(
      systemEmailRecipientKey(Buffer.alloc(32, 8), 'identity@example.test'),
    ).not.toBe(systemEmailRecipientKey(key, 'identity@example.test'));
  });

  it('refuses an absent, weak or malformed identifier', () => {
    expect(() => systemEmailRecipientKey(Buffer.alloc(0), 'a@b.test')).toThrow(
      'SYSTEM_EMAIL_INVALID_FINGERPRINT_KEY',
    );
    expect(() =>
      systemEmailRecipientKey(Buffer.alloc(16, 1), 'a@b.test'),
    ).toThrow('SYSTEM_EMAIL_INVALID_FINGERPRINT_KEY');
    expect(() => systemEmailRecipientKey(key, '   ')).toThrow(
      'SYSTEM_EMAIL_INVALID_RECIPIENT',
    );
    expect(() => systemEmailRecipientKey(key, 'a@b.test c@d.test')).toThrow(
      'SYSTEM_EMAIL_INVALID_RECIPIENT',
    );
  });

  it('accepts only a 64-hex keyed identifier as a durable key', () => {
    expect(isKeyedIdentifier('e'.repeat(64))).toBe(true);
    for (const value of [
      'E'.repeat(64),
      'e'.repeat(63),
      'identity@example.test',
      '',
      undefined,
      null,
      64,
    ])
      expect(isKeyedIdentifier(value)).toBe(false);
  });
});

describe('system email budget windows', () => {
  it('buckets to the epoch-aligned window, so the same second is one row', () => {
    const start = systemEmailWindowStart(
      new Date('2026-11-22T10:17:42.123Z'),
      3600,
    );
    expect(start.toISOString()).toBe('2026-11-22T10:00:00.000Z');
    expect(
      systemEmailWindowStart(new Date('2026-11-22T10:59:59.999Z'), 3600),
    ).toEqual(start);
  });

  it('starts a fresh bucket at the boundary, which is what admits again', () => {
    expect(
      systemEmailWindowStart(new Date('2026-11-22T11:00:00.000Z'), 3600),
    ).toEqual(new Date('2026-11-22T11:00:00.000Z'));
    expect(
      systemEmailWindowStart(new Date('2026-11-22T11:00:00.000Z'), 60),
    ).toEqual(new Date('2026-11-22T11:00:00.000Z'));
  });

  it('refuses a non-positive or non-integer window', () => {
    const now = new Date('2026-11-22T10:00:00.000Z');
    for (const seconds of [0, -1, 1.5, Number.NaN])
      expect(() => systemEmailWindowStart(now, seconds)).toThrow(
        'SYSTEM_EMAIL_INVALID_BUDGET_WINDOW',
      );
  });
});

describe('system email budget refusal', () => {
  it('carries one closed reason and no identity', () => {
    const error = new SystemEmailBudgetExceededError();
    expect(error.reason).toBe('BUDGET_EXCEEDED');
    expect(error.message).toBe('SYSTEM_EMAIL_BUDGET_EXCEEDED');
    expect(JSON.stringify({ ...error })).not.toMatch(/@|https?:/);
  });
});
