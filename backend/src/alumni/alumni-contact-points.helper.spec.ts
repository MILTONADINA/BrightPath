const validatedSecret = jest.fn();
jest.mock('../config/validated-secrets', () => ({
  validatedSecret: (...a: unknown[]) => validatedSecret(...a),
}));
const auditConsentEvent = jest.fn(async () => undefined);
jest.mock('./alumni-consent-context.helper', () => ({
  ...jest.requireActual('./alumni-consent-context.helper'),
  auditConsentEvent: (...a: unknown[]) => (auditConsentEvent as any)(...a),
}));

type Mod = typeof import('./alumni-contact-points.helper');
const load = (secret: string | Error): Mod => {
  validatedSecret.mockReset();
  if (secret instanceof Error)
    validatedSecret.mockImplementation(() => {
      throw secret;
    });
  else validatedSecret.mockReturnValue(secret);
  let mod!: Mod;
  jest.isolateModules(() => {
    mod = require('./alumni-contact-points.helper');
  });
  return mod;
};
const SECRET = 'x'.repeat(40);
const ctx = (over = {}) => ({
  tenantId: 't1',
  organizationId: 'o1',
  alumniId: 'a1',
  identityVersion: 1,
  actorUserId: 'u1',
  actorKind: 'SUBJECT' as const,
  ...over,
});

function make(opts: { replay?: unknown; latest?: unknown } = {}) {
  const tx = {
    $executeRaw: jest.fn(async () => 1),
    alumni_contact_points: {
      findFirst: jest
        .fn()
        .mockResolvedValueOnce(opts.replay ?? null)
        .mockResolvedValueOnce(opts.latest ?? null),
      updateMany: jest.fn(async () => ({ count: 1 })),
      create: jest.fn(async ({ data }: any) => ({ id: 'c1', ...data })),
    },
  };
  const deps = {
    now: () => new Date('2026-11-12T10:00:00Z'),
    prisma: { $transaction: jest.fn(async (fn: any) => fn(tx)) },
    encryption: { encrypt: jest.fn((v: string) => `enc(${v})`) },
  } as never;
  return { tx, deps };
}
const input = {
  value: ' A@B.com ',
  purpose: 'EVENTS' as never,
  intent_id: 'i1',
  expected_version: 0,
};

describe('alumni contact points', () => {
  it('normalises email to lower-case and phone by stripping separators', () => {
    const m = load(SECRET);
    expect(m.normaliseContact('EMAIL' as never, '  A@B.Com ')).toBe('a@b.com');
    expect(m.normaliseContact('PHONE' as never, ' +254 (700) 123-456 ')).toBe(
      '+254700123456',
    );
  });

  it('lookup hash is tenant-scoped, normalised and deterministic', () => {
    const m = load(SECRET);
    const a = m.contactLookupHash('t1', 'EMAIL' as never, 'A@B.com');
    expect(a).toBe(m.contactLookupHash('t1', 'EMAIL' as never, ' a@b.com '));
    expect(a).not.toBe(m.contactLookupHash('t2', 'EMAIL' as never, 'a@b.com'));
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });

  it('fails closed when the encryption secret is invalid, absent or short', () => {
    expect(() =>
      load(new Error('missing')).contactLookupHash('t', 'EMAIL' as never, 'a'),
    ).toThrow('ENCRYPTION_KEY must be at least 32 characters');
    expect(() =>
      load('short').contactLookupHash('t', 'EMAIL' as never, 'a'),
    ).toThrow('ENCRYPTION_KEY must be at least 32 characters');
  });

  it('only the subject may put a contact point', async () => {
    const m = load(SECRET);
    await expect(
      m.putContactPoint(
        make().deps,
        ctx({ actorKind: 'STAFF' }),
        'EMAIL' as never,
        input,
      ),
    ).rejects.toMatchObject({
      message: 'Only the alumnus can change their own contact points',
    });
  });

  it('creates version 1 unverified, encrypted and never echoing the value', async () => {
    const m = load(SECRET);
    const { tx, deps } = make();
    const out = await m.putContactPoint(deps, ctx(), 'EMAIL' as never, input);
    expect(out).toEqual({
      kind: 'EMAIL',
      version: 1,
      purpose: 'EVENTS',
      verified: false,
    });
    expect(JSON.stringify(out)).not.toContain('a@b.com');
    const data = tx.alumni_contact_points.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
      alumni_id: 'a1',
      value_ciphertext: 'enc(a@b.com)',
      verified_at: null,
      version: 1,
    });
    expect(tx.alumni_contact_points.updateMany).not.toHaveBeenCalled();
  });

  it('supersedes the previous version scoped by tenant, school and alumnus', async () => {
    const m = load(SECRET);
    const { tx, deps } = make({
      latest: { id: 'old', version: 2, superseded_at: null },
    });
    const out = await m.putContactPoint(deps, ctx(), 'EMAIL' as never, {
      ...input,
      expected_version: 2,
    });
    expect(out.version).toBe(3);
    expect(tx.alumni_contact_points.updateMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 't1',
        organization_id: 'o1',
        alumni_id: 'a1',
        id: 'old',
        superseded_at: null,
      },
      data: { superseded_at: new Date('2026-11-12T10:00:00Z') },
    });
  });

  it('refuses a stale expected version with the current version', async () => {
    const m = load(SECRET);
    const { tx, deps } = make({
      latest: { id: 'old', version: 4, superseded_at: null },
    });
    await expect(
      m.putContactPoint(deps, ctx(), 'EMAIL' as never, input),
    ).rejects.toMatchObject({
      message: 'The contact point changed since it was read',
    });
    expect(tx.alumni_contact_points.create).not.toHaveBeenCalled();
  });

  it('replays the first effect for the same intent and rejects a reused intent with another value', async () => {
    const m = load(SECRET);
    const lookup = m.contactLookupHash('t1', 'EMAIL' as never, input.value);
    const replay = {
      id: 'c0',
      alumni_id: 'a1',
      kind: 'EMAIL',
      value_lookup_hash: lookup,
      version: 7,
      purpose: 'EVENTS',
      verified_at: new Date(),
    };
    const { tx, deps } = make({ replay });
    expect(
      await m.putContactPoint(deps, ctx(), 'EMAIL' as never, input),
    ).toEqual({ kind: 'EMAIL', version: 7, purpose: 'EVENTS', verified: true });
    expect(tx.alumni_contact_points.create).not.toHaveBeenCalled();
    const other = make({
      replay: { ...replay, value_lookup_hash: 'different' },
    });
    await expect(
      m.putContactPoint(other.deps, ctx(), 'EMAIL' as never, input),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('lists only current own contact points scoped to the alumnus, without values', async () => {
    const m = load(SECRET);
    const findMany = jest.fn(async () => [
      { kind: 'EMAIL', version: 2, purpose: 'EVENTS', verified_at: null },
    ]);
    const out = await m.listOwnContactPoints(
      { prisma: { alumni_contact_points: { findMany } } } as never,
      ctx(),
    );
    expect(out).toEqual([
      { kind: 'EMAIL', version: 2, purpose: 'EVENTS', verified: false },
    ]);
    expect((findMany.mock.calls as any)[0][0].where).toEqual({
      tenant_id: 't1',
      organization_id: 'o1',
      alumni_id: 'a1',
      superseded_at: null,
    });
  });
});
