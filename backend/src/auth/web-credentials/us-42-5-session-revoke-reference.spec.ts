import {
  resolveSessionRevokeRef,
  toSessionFacts,
  type SessionSourceRow,
} from './session-facts.helper';

const KEY = Buffer.alloc(32, 9);
const mine: SessionSourceRow[] = [
  {
    id: 'bff-1',
    surface: 'PORTAL',
    userAgent: null,
    startedAt: null,
    lastActiveAt: null,
  },
  {
    id: 'dev-1',
    surface: 'DEVICE',
    userAgent: null,
    startedAt: null,
    lastActiveAt: null,
  },
];
const theirs: SessionSourceRow[] = [
  {
    id: 'bff-9',
    surface: 'PORTAL',
    userAgent: null,
    startedAt: null,
    lastActiveAt: null,
  },
];

describe('US-42.5 see and revoke my own sessions without exposing credentials', () => {
  it('my own reference resolves to exactly my row', () => {
    const facts = toSessionFacts(KEY, 'me', mine, 'bff-1');
    expect(facts.map((f) => f.current)).toEqual([true, false]);
    expect(resolveSessionRevokeRef(KEY, 'me', mine, facts[1].ref)).toEqual({
      id: 'dev-1',
      surface: 'DEVICE',
    });
  });

  it("another user's session reference resolves to nothing (404)", () => {
    const foreign = toSessionFacts(KEY, 'other', theirs, null)[0].ref;
    expect(resolveSessionRevokeRef(KEY, 'me', mine, foreign)).toBeNull();
    // Even if the foreign row id leaked into my list, the principal binding differs.
    expect(
      resolveSessionRevokeRef(KEY, 'me', [...mine, ...theirs], foreign),
    ).toBeNull();
  });

  it('malformed or raw-id references are rejected', () => {
    for (const ref of [
      '',
      'bff-1',
      'dev-1',
      'x'.repeat(43) + '!',
      'a'.repeat(44),
    ]) {
      expect(resolveSessionRevokeRef(KEY, 'me', mine, ref)).toBeNull();
    }
  });

  it('a reference made under another key does not resolve', () => {
    const ref = toSessionFacts(Buffer.alloc(32, 1), 'me', mine, null)[0].ref;
    expect(resolveSessionRevokeRef(KEY, 'me', mine, ref)).toBeNull();
  });
});
