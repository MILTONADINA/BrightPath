import {
  attachSnapshot,
  buildAuthorizationSnapshot,
  readSnapshot,
} from './authorization-snapshot.helper';

function sources(
  over: Partial<
    Record<'user' | 'tenant' | 'grants' | 'revoked', jest.Mock>
  > = {},
) {
  return {
    user:
      over.user ??
      jest.fn().mockResolvedValue({ active: true, tenantId: 't-1' }),
    tenant:
      over.tenant ??
      jest.fn().mockResolvedValue({ active: true, subscriptionActive: true }),
    grants: over.grants ?? jest.fn().mockResolvedValue(['a.read', 'b.write']),
    revoked: over.revoked ?? jest.fn().mockResolvedValue(false),
  };
}
const session = {
  subjectId: 'u-1',
  assurance: 'aal2' as const,
  leafSchoolId: 'sch-1',
};

describe('buildAuthorizationSnapshot', () => {
  it('reads grants scoped to tenant and leaf school and exposes a read-only capability set', async () => {
    const s = sources();
    const snap = await buildAuthorizationSnapshot(
      s,
      session,
      new Date('2026-01-01T00:00:00Z'),
    );
    expect(s.grants).toHaveBeenCalledWith('u-1', 't-1', 'sch-1');
    expect(snap).toMatchObject({
      tenantId: 't-1',
      userActive: true,
      tenantActive: true,
      subscriptionActive: true,
      takenAt: '2026-01-01T00:00:00.000Z',
    });
    const caps = snap.capabilities;
    expect(caps.has('a.read')).toBe(true);
    expect(caps.has('c')).toBe(false);
    expect(caps.size).toBe(2);
    expect([...caps]).toEqual(['a.read', 'b.write']);
    expect([...caps.keys()]).toEqual(['a.read', 'b.write']);
    expect([...caps.values()]).toEqual(['a.read', 'b.write']);
    expect([...caps.entries()]).toEqual([
      ['a.read', 'a.read'],
      ['b.write', 'b.write'],
    ]);
    const seen: unknown[] = [];
    caps.forEach((v, k, set) => seen.push([v, k, set === caps]));
    expect(seen).toEqual([
      ['a.read', 'a.read', true],
      ['b.write', 'b.write', true],
    ]);
    expect(Object.isFrozen(snap)).toBe(true);
    expect(Object.isFrozen(caps)).toBe(true);
  });

  it('grants nothing to an unknown user, an inactive user or an inactive tenant', async () => {
    const none = sources({ user: jest.fn().mockResolvedValue(null) });
    const a = await buildAuthorizationSnapshot(none, session);
    expect(none.tenant).not.toHaveBeenCalled();
    expect(none.grants).not.toHaveBeenCalled();
    expect(a).toMatchObject({
      tenantId: null,
      userActive: false,
      tenantActive: false,
      subscriptionActive: false,
    });
    expect(a.capabilities.size).toBe(0);

    const inactiveUser = sources({
      user: jest.fn().mockResolvedValue({ active: false, tenantId: 't-1' }),
    });
    expect(
      (await buildAuthorizationSnapshot(inactiveUser, session)).capabilities
        .size,
    ).toBe(0);
    expect(inactiveUser.grants).not.toHaveBeenCalled();

    const deadTenant = sources({
      tenant: jest.fn().mockResolvedValue(null),
      revoked: jest.fn().mockResolvedValue(true),
    });
    const c = await buildAuthorizationSnapshot(deadTenant, session);
    expect(deadTenant.grants).not.toHaveBeenCalled();
    expect(c).toMatchObject({ revoked: true, tenantActive: false });
  });
});

describe('attachSnapshot / readSnapshot', () => {
  it('attaches once, reads back, and refuses a second snapshot', async () => {
    const req = {};
    expect(readSnapshot(req)).toBeUndefined();
    const snap = await buildAuthorizationSnapshot(sources(), session);
    attachSnapshot(req, snap);
    expect(readSnapshot(req)).toBe(snap);
    expect(() => attachSnapshot(req, snap)).toThrow('already taken');
  });
});
