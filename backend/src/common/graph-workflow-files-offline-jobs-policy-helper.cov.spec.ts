import {
  allocateFairShare,
  decideDueFires,
  decideGate,
  isPurgeable,
  isStarved,
  type LogicalFire,
} from './graph-workflow-files-offline-jobs-policy-helper';

describe('offline job gate order', () => {
  it('names the profile gate before later gates', () => {
    expect(
      decideGate({
        profileAdmitted: false,
        authorityCurrent: false,
        entitlementOpen: true,
        providerAdmitted: true,
      }),
    ).toEqual({
      open: false,
      gate: 'profile',
      reasonClass: 'operation_not_admitted',
    });
  });

  it('names a lapsed entitlement after authority is current', () => {
    expect(
      decideGate({
        profileAdmitted: true,
        authorityCurrent: true,
        entitlementOpen: false,
        providerAdmitted: true,
      }),
    ).toEqual({
      open: false,
      gate: 'entitlement',
      reasonClass: 'entitlement_lapsed',
    });
  });
});

describe('offline job policy remaining branches', () => {
  const NOW = new Date('2026-06-10T12:00:00Z');

  it('closes the provider gate last when every earlier gate is open', () => {
    expect(
      decideGate({
        profileAdmitted: true,
        authorityCurrent: true,
        entitlementOpen: true,
        providerAdmitted: false,
      }),
    ).toEqual({
      open: false,
      gate: 'provider',
      reasonClass: 'provider_not_admitted',
    });
  });

  it('stops selecting once the work bound is reached', () => {
    const candidates = ['a', 'b', 'c', 'd'].map((id) => ({
      id,
      tenant_id: null,
    }));
    expect(allocateFairShare(candidates, 2, 100).map((c) => c.id)).toEqual([
      'a',
      'b',
    ]);
  });

  it('is not starved when nothing waits and starved past the bound', () => {
    expect(isStarved(null, 60, NOW)).toBe(false);
    expect(isStarved(new Date('2026-06-10T11:58:00Z'), 60, NOW)).toBe(true);
    expect(isStarved(new Date('2026-06-10T11:59:30Z'), 60, NOW)).toBe(false);
  });

  it('never purges a terminal job that has no update time', () => {
    expect(
      isPurgeable(
        { status: 'completed', effect_state: null, updated_at: null },
        { completed_retention_days: 1, terminal_retention_days: 1 },
        NOW,
      ),
    ).toBe(false);
  });

  it('skips a nonexistent local time and an overlapping fire', () => {
    const fires: LogicalFire[] = [
      {
        local_key: '2026-06-10T02:30',
        nominal_at: new Date('2026-06-10T10:00:00Z'),
        resolution: { kind: 'skip', reason: 'nonexistent_local_time' },
      },
      {
        local_key: '2026-06-10T11:30',
        nominal_at: new Date('2026-06-10T11:59:00Z'),
        resolution: { kind: 'fire', at: new Date('2026-06-10T11:59:00Z') },
      },
    ];
    const verdicts = decideDueFires({
      fires,
      now: NOW,
      misfire_rule: 'skip_and_record',
      misfire_grace_seconds: 600,
      overlap_rule: 'forbid',
      run_in_flight: true,
      enabled: true,
    }).map((d) => d.verdict);
    expect(verdicts).toEqual([
      { action: 'skip', reason: 'nonexistent_local_time' },
      { action: 'skip', reason: 'overlap' },
    ]);
  });
});
