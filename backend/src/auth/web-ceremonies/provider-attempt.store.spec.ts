import {
  ProviderAttemptStore,
  type ProviderAttemptBinding,
} from './provider-attempt.store';

const binding: ProviderAttemptBinding = {
  ceremony: 'OAUTH',
  state: 'st',
  verifier: 'vf',
  redirect: 'rd',
  origin: 'https://o',
  flightKey: 'fk',
  expiresAt: new Date(9000),
};

function build() {
  const f = {
    create: jest.fn().mockResolvedValue({ id: 'a1' }),
    findUnique: jest.fn().mockResolvedValue(null),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  return {
    f,
    store: new ProviderAttemptStore({ bff_ceremony_attempts: f } as never),
  };
}

describe('ProviderAttemptStore', () => {
  it('begin stores digests only, never the plaintext state/verifier/redirect/flight key', async () => {
    const t = build();
    await expect(t.store.begin(binding)).resolves.toBe('a1');
    const data = t.f.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      origin: 'https://o',
      expires_at: new Date(9000),
    });
    const serialised = JSON.stringify(data);
    for (const secret of ['"st"', '"vf"', '"rd"', '"fk"'])
      expect(serialised).not.toContain(secret);
  });

  it('begin returns null on the unique-index violation (concurrent attempt) and masks other errors', async () => {
    const t = build();
    t.f.create.mockRejectedValue({ code: 'P2002' });
    await expect(t.store.begin(binding)).resolves.toBeNull();
    t.f.create.mockRejectedValue(new Error('pg'));
    await expect(t.store.begin(binding)).rejects.toBeDefined();
    t.f.create.mockRejectedValue(null);
    await expect(t.store.begin(binding)).rejects.toBeDefined();
    t.f.create.mockRejectedValue('P2002');
    await expect(t.store.begin(binding)).rejects.toBeDefined();
  });

  it('findByState looks up by the state digest and maps the record', async () => {
    const t = build();
    await expect(
      t.store.findByState(binding.ceremony, 'st'),
    ).resolves.toBeNull();
    expect(t.f.findUnique.mock.calls[0][0].where.state_digest).not.toBe('st');
    t.f.findUnique.mockResolvedValue({
      id: 'a1',
      ceremony: binding.ceremony,
      state_digest: 'sd',
      verifier_digest: 'vd',
      redirect_digest: 'rdg',
      origin: 'o',
      flight_digest: 'fd',
      status: 'PENDING',
      expires_at: new Date(1),
    });
    await expect(t.store.findByState(binding.ceremony, 'st')).resolves.toEqual({
      id: 'a1',
      ceremony: binding.ceremony,
      stateDigest: 'sd',
      verifierDigest: 'vd',
      redirectDigest: 'rdg',
      origin: 'o',
      flightDigest: 'fd',
      status: 'PENDING',
      expiresAt: new Date(1),
    });
    t.f.findUnique.mockRejectedValue(new Error('x'));
    await expect(
      t.store.findByState(binding.ceremony, 'st'),
    ).rejects.toBeDefined();
  });

  it('invalidateFlight only touches PENDING attempts of the digested flight and swallows errors', async () => {
    const t = build();
    await t.store.invalidateFlight(binding.ceremony, 'fk', 'CONCURRENT', 5);
    const arg = t.f.updateMany.mock.calls[0][0];
    expect(arg.where).toMatchObject({
      ceremony: binding.ceremony,
      status: 'PENDING',
    });
    expect(arg.where.flight_digest).not.toBe('fk');
    expect(arg.data).toEqual({
      status: 'INVALIDATED',
      terminal_at: new Date(5),
      terminal_reason: 'CONCURRENT',
    });
    t.f.updateMany.mockRejectedValue(new Error('x'));
    await expect(
      t.store.invalidateFlight(binding.ceremony, 'fk', 'r', 5),
    ).resolves.toBeUndefined();
  });

  it('invalidate only touches PENDING and swallows errors', async () => {
    const t = build();
    await t.store.invalidate('a1', 'BAD', 5);
    expect(t.f.updateMany).toHaveBeenCalledWith({
      where: { id: 'a1', status: 'PENDING' },
      data: {
        status: 'INVALIDATED',
        terminal_at: new Date(5),
        terminal_reason: 'BAD',
      },
    });
    t.f.updateMany.mockRejectedValue(new Error('x'));
    await expect(t.store.invalidate('a1', 'BAD', 5)).resolves.toBeUndefined();
  });

  it('consume is a single-use unexpired PENDING -> CONSUMED CAS', async () => {
    const t = build();
    await expect(t.store.consume('a1', 100)).resolves.toBe(true);
    expect(t.f.updateMany).toHaveBeenCalledWith({
      where: { id: 'a1', status: 'PENDING', expires_at: { gt: new Date(100) } },
      data: {
        status: 'CONSUMED',
        terminal_at: new Date(100),
        terminal_reason: 'CONSUMED',
      },
    });
    t.f.updateMany.mockResolvedValue({ count: 0 });
    await expect(t.store.consume('a1', 100)).resolves.toBe(false);
    t.f.updateMany.mockRejectedValue(new Error('x'));
    await expect(t.store.consume('a1', 100)).rejects.toBeDefined();
  });
});
