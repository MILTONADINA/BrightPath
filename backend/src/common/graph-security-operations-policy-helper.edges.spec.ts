import {
  capabilityPermitsRecord,
  evaluateIncidentEvidenceAccess,
  isAllowlistedSecurityOfflineOperation,
  isRetentionExpired,
  parseVisitorEntryProcedure,
  parseWorkOrderEvidenceKinds,
  workOrderSiteSafety,
} from './graph-security-operations-policy-helper';

describe('offline allowlist and capability families', () => {
  it('the native outbox may replay only the two declared operations', () => {
    expect(
      isAllowlistedSecurityOfflineOperation(
        'security_round_observation.record',
      ),
    ).toBe(true);
    expect(
      isAllowlistedSecurityOfflineOperation('security_incident.record'),
    ).toBe(true);
    for (const bad of [
      'security_incident.delete',
      'security_*',
      '',
      null,
      undefined,
      5,
      {},
      ['security_incident.record'],
    ]) {
      expect(isAllowlistedSecurityOfflineOperation(bad)).toBe(false);
    }
  });
  it('an inherited key or unknown capability never opens a record kind', () => {
    expect(
      capabilityPermitsRecord(
        ['constructor', '__proto__', 'toString', '*', 'security.admin'],
        'incident' as never,
      ),
    ).toBe(false);
    expect(capabilityPermitsRecord([], 'incident' as never)).toBe(false);
  });
});

describe('parseVisitorEntryProcedure (malformed configuration is unconfigured, never a default)', () => {
  const row = (o: Record<string, unknown> = {}) => ({
    version: 2,
    required_fields: ['phone', 'phone', 'email'],
    retention_class: 'visitor_30d',
    day_boundary_minutes: 0,
    ...o,
  });
  it('parses a valid row, de-duplicating required fields', () => {
    expect(parseVisitorEntryProcedure(row())).toEqual({
      version: 2,
      requiredFields: ['phone', 'email'],
      retentionClass: 'visitor_30d',
      dayBoundaryMinutes: 0,
    });
    expect(
      parseVisitorEntryProcedure(
        row({ required_fields: [], day_boundary_minutes: 1439 }),
      )?.dayBoundaryMinutes,
    ).toBe(1439);
  });
  it.each<[string, Record<string, unknown> | null]>([
    ['no row', null],
    ['fields not a list', row({ required_fields: 'phone' })],
    [
      'an unpermitted field',
      row({ required_fields: ['phone', 'national_id'] }),
    ],
    ['a non-string field', row({ required_fields: [5] })],
    ['blank retention', row({ retention_class: '  ' })],
    ['non-string retention', row({ retention_class: 7 })],
    ['boundary below 0', row({ day_boundary_minutes: -1 })],
    ['boundary at 1440', row({ day_boundary_minutes: 1440 })],
    ['fractional boundary', row({ day_boundary_minutes: 1.5 })],
    ['string boundary', row({ day_boundary_minutes: '0' })],
    ['missing version', row({ version: undefined })],
    ['fractional version', row({ version: 1.5 })],
    ['string version', row({ version: '2' })],
  ])('is unconfigured for %s', (_n, r) => {
    expect(parseVisitorEntryProcedure(r as never)).toBeNull();
  });
});

describe('isRetentionExpired', () => {
  const NOW = new Date('2026-06-01T00:00:00Z');
  it('a legal hold or an unset expiry never expires; expiry is inclusive of the instant', () => {
    expect(
      isRetentionExpired(NOW, new Date('2026-05-01T00:00:00Z'), true),
    ).toBe(false);
    expect(isRetentionExpired(NOW, null, false)).toBe(false);
    expect(isRetentionExpired(NOW, NOW, false)).toBe(true);
    expect(
      isRetentionExpired(NOW, new Date('2026-06-02T00:00:00Z'), false),
    ).toBe(false);
  });
});

describe('evaluateIncidentEvidenceAccess (current actor, same school, before retention expiry)', () => {
  const NOW = new Date('2026-06-01T12:00:00Z');
  const actor = (o: Record<string, unknown> = {}) => ({
    principalId: 'p1',
    role: 'investigator',
    effectiveFrom: new Date('2026-05-01T00:00:00Z'),
    effectiveTo: null,
    ...o,
  });
  const input = (o: Record<string, unknown> = {}) =>
    ({
      now: NOW,
      principalId: 'p1',
      actors: [actor()],
      principalInIncidentSchool: true,
      retentionExpiresAt: null,
      legalHold: false,
      ...o,
    }) as Parameters<typeof evaluateIncidentEvidenceAccess>[0];

  it('allows a current actor still in the incident school, returning their role', () => {
    expect(evaluateIncidentEvidenceAccess(input())).toEqual({
      allowed: true,
      role: 'investigator',
    });
  });
  it('retention expiry denies first, unless a legal hold applies', () => {
    const expired = new Date('2026-05-31T00:00:00Z');
    expect(
      evaluateIncidentEvidenceAccess(
        input({ retentionExpiresAt: expired, actors: [] }),
      ),
    ).toEqual({
      allowed: false,
      reason: 'retention_expired',
    });
    expect(
      evaluateIncidentEvidenceAccess(
        input({ retentionExpiresAt: expired, legalHold: true }),
      ),
    ).toEqual({
      allowed: true,
      role: 'investigator',
    });
  });
  it('another principal is not an actor', () => {
    expect(
      evaluateIncidentEvidenceAccess(input({ principalId: 'p2' })),
    ).toEqual({ allowed: false, reason: 'not_actor' });
  });
  it('an actor row that has not started or has ended grants nothing, but any current row suffices', () => {
    const future = actor({ effectiveFrom: new Date('2026-07-01T00:00:00Z') });
    const ended = actor({ effectiveTo: new Date('2026-05-15T00:00:00Z') });
    const endsNow = actor({ effectiveTo: NOW });
    for (const a of [future, ended, endsNow]) {
      expect(evaluateIncidentEvidenceAccess(input({ actors: [a] }))).toEqual({
        allowed: false,
        reason: 'actor_ended',
      });
    }
    expect(
      evaluateIncidentEvidenceAccess(
        input({ actors: [ended, actor({ role: 'reviewer' })] }),
      ),
    ).toEqual({
      allowed: true,
      role: 'reviewer',
    });
  });
  it('an actor who has left the incident school is denied even when current', () => {
    expect(
      evaluateIncidentEvidenceAccess(
        input({ principalInIncidentSchool: false }),
      ),
    ).toEqual({
      allowed: false,
      reason: 'left_school',
    });
  });
});

describe('work order evidence kinds and site safety', () => {
  it('evidence kinds parse fail-closed and de-duplicate', () => {
    expect(parseWorkOrderEvidenceKinds(['photo', 'sign_off', 'photo'])).toEqual(
      ['photo', 'sign_off'],
    );
    for (const bad of [
      null,
      undefined,
      'photo',
      {},
      [],
      ['Photo'],
      ['1photo'],
      ['photo', 5],
      ['a'.repeat(41)],
      ['photo kind'],
    ]) {
      expect(parseWorkOrderEvidenceKinds(bad)).toBeNull();
    }
    expect(parseWorkOrderEvidenceKinds(['a'.repeat(40)])).toEqual([
      'a'.repeat(40),
    ]);
  });
  it('closure never implies site safe: only a recorded decision changes the display', () => {
    expect(workOrderSiteSafety(null)).toBe('not_decided');
    expect(workOrderSiteSafety({ decision: 'site_safe' })).toBe('decided_safe');
    expect(workOrderSiteSafety({ decision: 'not_safe' })).toBe(
      'decided_not_safe',
    );
    expect(workOrderSiteSafety({ decision: 'closed' })).toBe('not_decided');
    expect(workOrderSiteSafety({ decision: '' })).toBe('not_decided');
  });
});
