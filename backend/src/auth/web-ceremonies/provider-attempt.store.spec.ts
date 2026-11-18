import { ProviderAttemptStore } from './provider-attempt.store';
import { attemptDigests } from './provider-attempt.policy';
import { ceremonyUnavailable } from './ceremony-errors.helper';

const NOW = 1_700_000_000_000;
const C = 'PASSWORD_LOGIN' as never;

function setup() {
  const t = {
    create: jest.fn().mockResolvedValue({ id: 'a-1' }),
    findUnique: jest.fn(),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  return { t, store: new ProviderAttemptStore({ bff_ceremony_attempts: t } as never) };
}

const binding = {
  ceremony: C,
  state: 'st',
  verifier: 've',
  redirect: 're',
  origin: 'https://o',
  flightKey: 'fk',
  expiresAt: new Date(NOW),
};

describe('ProviderAttemptStore', () => {
  it('begin stores only digests', async () => {
    const { t, store } = setup();
    await expect(store.begin(binding)).resolves.toBe('a-1');
    const d = attemptDigests(C);
    const data = t.create.mock.calls[0][0].data;
    expect(data.state_digest).toBe(d.state('st'));
    expect(data.verifier_digest).toBe(d.verifier('ve'));
    expect(data.flight_digest).toBe(d.flight('fk'));
    expect(JSON.stringify(data)).not.toContain('"st"');
  });

  it('begin returns null on a concurrent in-flight attempt', async () => {
    const { t, store } = setup();
    t.create.mockRejectedValue({ code: 'P2002' });
    await expect(store.begin(binding)).resolves.toBeNull();
  });

  it('begin fails closed on other errors', async () => {
    const { t, store } = setup();
    t.create.mockRejectedValueOnce(new Error('x'));
    await expect(store.begin(binding)).rejects.toMatchObject({ code: ceremonyUnavailable().code });
    t.create.mockRejectedValueOnce(null);
    await expect(store.begin(binding)).rejects.toMatchObject({ code: ceremonyUnavailable().code });
  });

  it('findByState maps the row or returns null', async () => {
    const { t, store } = setup();
    t.findUnique.mockResolvedValueOnce(null);
    await expect(store.findByState(C, 'st')).resolves.toBeNull();
    t.findUnique.mockResolvedValueOnce({
      id: 'a-1',
      ceremony: C,
      state_digest: 's',
      verifier_digest: 'v',
      redirect_digest: 'r',
      origin: 'o',
      flight_digest: 'f',
      status: 'PENDING',
      expires_at: new Date(NOW),
    });
    await expect(store.findByState(C, 'st')).resolves.toMatchObject({
      id: 'a-1',
      stateDigest: 's',
      status: 'PENDING',
    });
    t.findUnique.mockRejectedValueOnce(new Error('x'));
    await expect(store.findByState(C, 'st')).rejects.toMatchObject({
      code: ceremonyUnavailable().code,
    });
  });

  it('invalidateFlight and invalidate are best effort and target PENDING only', async () => {
    const { t, store } = setup();
    await store.invalidateFlight(C, 'fk', 'CONCURRENT', NOW);
    expect(t.updateMany.mock.calls[0][0].where).toEqual({
      ceremony: C,
      flight_digest: attemptDigests(C).flight('fk'),
      status: 'PENDING',
    });
    await store.invalidate('a-1', 'R', NOW);
    expect(t.updateMany.mock.calls[1][0].where).toEqual({ id: 'a-1', status: 'PENDING' });
    t.updateMany.mockRejectedValue(new Error('x'));
    await expect(store.invalidateFlight(C, 'fk', 'R', NOW)).resolves.toBeUndefined();
    await expect(store.invalidate('a', 'R', NOW)).resolves.toBeUndefined();
  });

  it('consume is single-use and fails closed', async () => {
    const { t, store } = setup();
    await expect(store.consume('a-1', NOW)).resolves.toBe(true);
    t.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(store.consume('a-1', NOW)).resolves.toBe(false);
    t.updateMany.mockRejectedValueOnce(new Error('x'));
    await expect(store.consume('a-1', NOW)).rejects.toMatchObject({
      code: ceremonyUnavailable().code,
    });
  });
});
