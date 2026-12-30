import {
  REDACTED,
  correlationIdFor,
  redactDetails,
  redactSafeMessage,
} from './error-contract.redaction';

const entry = (details: string[]) => ({ details }) as never;

describe('error-contract redaction coverage gaps', () => {
  it('returns an empty message for non-string input', () => {
    expect(redactSafeMessage(42)).toBe('');
    expect(redactSafeMessage(undefined)).toBe('');
  });

  it('keeps nothing without a registry entry or allowlisted keys', () => {
    expect(redactDetails({ a: 1 }, null)).toBeNull();
    expect(redactDetails(null, entry(['a']))).toBeNull();
    expect(redactDetails({ a: 1 }, entry([]))).toBeNull();
    expect(redactDetails({ a: 1 }, entry(['b']))).toBeNull();
  });

  it('passes allowlisted primitives, redacts strings and bounds arrays to scalars', () => {
    const out = redactDetails(
      {
        count: 3,
        flag: false,
        none: null,
        note: 'contact a@b.example now',
        list: ['x', 2, { nested: 1 }, true],
        obj: { nope: 1 },
        ignored: 'x',
      },
      entry(['count', 'flag', 'none', 'note', 'list', 'obj', 'missing']),
    );
    expect(out).toEqual({
      count: 3,
      flag: false,
      none: null,
      note: `contact ${REDACTED} now`,
      list: ['x', 2],
    });
  });

  it('passes caller-scoped evidence verbatim only when allowlisted', () => {
    const rec = { id: 'abc' };
    expect(
      redactDetails(
        { server_record: rec, server_id: 's1' },
        entry(['server_record', 'server_id']),
      ),
    ).toEqual({
      server_record: rec,
      server_id: 's1',
    });
    expect(
      redactDetails({ server_record: rec }, entry(['server_id'])),
    ).toBeNull();
  });

  it('accepts a tombstone token only when exactly 64 hex characters', () => {
    const token = 'a'.repeat(64);
    expect(
      redactDetails({ tombstone_token: token }, entry(['tombstone_token'])),
    ).toEqual({ tombstone_token: token });
    expect(
      redactDetails({ tombstone_token: 'short' }, entry(['tombstone_token'])),
    ).toBeNull();
    expect(
      redactDetails({ tombstone_token: 5 }, entry(['tombstone_token'])),
    ).toBeNull();
  });

  it('prefers a well-formed request id, then header, else generates one', () => {
    expect(correlationIdFor('req-12345678', 'hdr-12345678')).toBe(
      'req-12345678',
    );
    expect(correlationIdFor('bad id', 'hdr-12345678')).toBe('hdr-12345678');
    const generated = correlationIdFor(undefined, 'x');
    expect(generated).toMatch(/^[0-9a-f-]{36}$/);
  });
});
