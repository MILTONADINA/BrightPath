import { ceremonyStoreSqlDouble } from './auth-ceremonies.fixtures.spec-helper';

const sqlText = (call: unknown[]) => (call[0] as { sql: string }).sql;
const sqlValues = (call: unknown[]) =>
  (call[0] as { values: unknown[] }).values;

function build() {
  const q = jest.fn().mockResolvedValue([]);
  const store = ceremonyStoreSqlDouble(q);
  return { q, store };
}
const issueInput = {
  purpose: 'recovery' as never,
  subjectUserId: 'u1',
  tokenHash: 'h',
  origin: 'https://o',
  ttlSeconds: 60,
};

describe('AuthCeremonyStore', () => {
  it('issue supersedes earlier pending artifacts for the subject+purpose, then inserts only a hash', async () => {
    const t = build();
    const expires = new Date(1);
    t.q
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ expires_at: expires }]);
    await expect(t.store.issue(issueInput)).resolves.toBe(expires);
    expect(sqlText(t.q.mock.calls[0])).toMatch(/SET outcome = 'superseded'/);
    expect(sqlValues(t.q.mock.calls[0])).toEqual(['u1', 'recovery']);
    expect(sqlValues(t.q.mock.calls[1])).toEqual([
      'recovery',
      'u1',
      'h',
      'https://o',
      60,
    ]);
  });

  it('issue fails closed when the insert returns no row', async () => {
    const t = build();
    await expect(t.store.issue(issueInput)).rejects.toBeDefined();
  });

  it('maps a database failure to the opaque unavailable error', async () => {
    const t = build();
    t.q.mockRejectedValue(new Error('pg detail'));
    await expect(t.store.find('h', 'recovery' as never)).rejects.not.toThrow(
      /pg detail/,
    );
  });

  it('treats a non-array driver result as no rows', async () => {
    const t = build();
    t.q.mockResolvedValue(undefined);
    await expect(t.store.find('h', 'recovery' as never)).resolves.toBeNull();
  });

  it('find reads by token hash and purpose and returns the first row', async () => {
    const t = build();
    const row = {
      id: 'c1',
      subject_user_id: 'u1',
      claim_intent_id: null,
      claimed_at: null,
      outcome: 'pending',
    };
    t.q.mockResolvedValue([row]);
    await expect(t.store.find('h', 'recovery' as never)).resolves.toBe(row);
    expect(sqlValues(t.q.mock.calls[0])).toEqual(['h', 'recovery']);
  });

  it('attempt is origin-bound, expiry-bound and attempt-limited', async () => {
    const t = build();
    await expect(
      t.store.attempt({
        tokenHash: 'h',
        purpose: 'setup' as never,
        origin: 'https://o',
        attemptLimit: 3,
      }),
    ).resolves.toBeNull();
    const text = sqlText(t.q.mock.calls[0]);
    expect(text).toMatch(/origin = /);
    expect(text).toMatch(/expires_at > clock_timestamp\(\)/);
    expect(text).toMatch(/attempt_count < /);
    expect(sqlValues(t.q.mock.calls[0])).toEqual([
      'h',
      'setup',
      'https://o',
      3,
    ]);
    t.q.mockResolvedValue([{ id: 'c1' }]);
    await expect(
      t.store.attempt({
        tokenHash: 'h',
        purpose: 'setup' as never,
        origin: 'https://o',
        attemptLimit: 3,
      }),
    ).resolves.toEqual({ id: 'c1' });
  });

  it('claim is a single-winner CAS', async () => {
    const t = build();
    t.q.mockResolvedValueOnce([{ id: 'c1' }]).mockResolvedValueOnce([]);
    await expect(t.store.claim('c1', 'i1')).resolves.toBe(true);
    await expect(t.store.claim('c1', 'i2')).resolves.toBe(false);
    expect(sqlText(t.q.mock.calls[0])).toMatch(
      /outcome = 'pending'\s+AND \(claimed_at IS NULL OR claimed_at \+ interval '30 seconds' <= clock_timestamp\(\)\)/,
    );
  });

  it('release only frees a claim held by the same intent', async () => {
    const t = build();
    await t.store.release('c1', 'i1', 1);
    expect(sqlText(t.q.mock.calls[0])).toMatch(/claim_intent_id = /);
    expect(sqlValues(t.q.mock.calls[0])).toEqual(['c1', 'i1', 1]);
  });

  it('settle is restricted to the claiming intent and honours an explicit transaction client', async () => {
    const t = build();
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'c1' }]) };
    await expect(t.store.settle('c1', 'i1', 'completed', tx, 1)).resolves.toBe(
      true,
    );
    expect(t.q).not.toHaveBeenCalled();
    expect(sqlText(tx.$queryRaw.mock.calls[0])).toMatch(
      /claim_intent_id = .* AND outcome IN \('pending', 'indeterminate'\)/s,
    );
    expect(sqlValues(tx.$queryRaw.mock.calls[0])).toEqual([
      'completed',
      'c1',
      'i1',
      1,
    ]);
    await expect(
      t.store.settle('c1', 'i2', 'indeterminate', undefined, 1),
    ).resolves.toBe(false);
  });

  it('event appends a redacted fact via the given client', async () => {
    const t = build();
    await t.store.event({
      ceremonyId: 'c1',
      subjectUserId: null,
      kind: 'CLAIMED',
    });
    expect(sqlValues(t.q.mock.calls[0])).toEqual(['c1', null, 'CLAIMED']);
    const tx = { $queryRaw: jest.fn().mockResolvedValue([]) };
    await t.store.event(
      { ceremonyId: null, subjectUserId: 'u1', kind: 'K' },
      tx as never,
    );
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
  });
});
