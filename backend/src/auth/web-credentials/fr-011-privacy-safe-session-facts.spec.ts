import {
  coarseDeviceClass,
  coarseHour,
  SESSION_FACTS_PAGE_LIMIT,
  securityActorListDecision,
  toSessionFacts,
  type SessionSourceRow,
} from './session-facts.helper';

const KEY = Buffer.alloc(32, 7);
const ROW: SessionSourceRow = {
  id: '33333333-3333-4333-8333-333333333333',
  surface: 'DEVICE',
  userAgent: 'Mozilla/5.0 (Linux; Android 13; SM-A045F) Mobile Safari/537.36',
  startedAt: new Date('2026-11-10T09:41:27.123Z'),
  lastActiveAt: new Date('2026-11-10T10:05:59.000Z'),
};

describe('FR-011 session list exposes only privacy-safe metadata and opaque references', () => {
  it('returns device class, coarse hour and an opaque reference only', () => {
    const [fact] = toSessionFacts(KEY, 'u1', [ROW], null);
    expect(Object.keys(fact).sort()).toEqual(
      [
        'current',
        'deviceClass',
        'lastActiveHour',
        'ref',
        'startedHour',
        'surface',
      ].sort(),
    );
    expect(fact.deviceClass).toBe('MOBILE');
    expect(fact.startedHour).toBe('2026-11-10T09:00:00.000Z');
    const serialized = JSON.stringify(fact);
    for (const secret of [ROW.id, 'SM-A045F', 'Android 13', '41:27']) {
      expect(serialized).not.toContain(secret);
    }
  });

  it('the reference differs per principal for the same row', () => {
    const a = toSessionFacts(KEY, 'u1', [ROW], null)[0].ref;
    const b = toSessionFacts(KEY, 'u2', [ROW], null)[0].ref;
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('is bounded to 100 rows', () => {
    const rows = Array.from({ length: 150 }, (_, i) => ({
      ...ROW,
      id: `row-${i}`,
    }));
    expect(toSessionFacts(KEY, 'u1', rows, null)).toHaveLength(
      SESSION_FACTS_PAGE_LIMIT,
    );
  });

  it('coarsens device and time', () => {
    expect(coarseDeviceClass(null)).toBe('UNKNOWN');
    expect(coarseDeviceClass('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe(
      'DESKTOP',
    );
    expect(coarseDeviceClass('Mozilla/5.0 (iPad; CPU OS 17_0)')).toBe('TABLET');
    expect(coarseHour(new Date('invalid'))).toBeNull();
  });

  it('refuses a short reference key', () => {
    expect(() => toSessionFacts(Buffer.alloc(8), 'u1', [ROW], null)).toThrow();
  });

  it('a security actor needs explicit same-tenant scope and a reason', () => {
    const base = {
      actorTenantId: 't1',
      targetTenantId: 't1',
      hasScopeCapability: true,
      reason: 'lost device report',
    };
    expect(securityActorListDecision(base)).toBe('ALLOW');
    expect(
      securityActorListDecision({ ...base, hasScopeCapability: false }),
    ).toBe('DENY_SCOPE');
    expect(securityActorListDecision({ ...base, targetTenantId: 't2' })).toBe(
      'DENY_SCOPE',
    );
    expect(securityActorListDecision({ ...base, actorTenantId: null })).toBe(
      'DENY_SCOPE',
    );
    expect(securityActorListDecision({ ...base, targetTenantId: null })).toBe(
      'DENY_SCOPE',
    );
    expect(securityActorListDecision({ ...base, reason: '   ' })).toBe(
      'DENY_REASON',
    );
    expect(
      securityActorListDecision({ ...base, reason: 'x'.repeat(501) }),
    ).toBe('DENY_REASON');
  });
});
