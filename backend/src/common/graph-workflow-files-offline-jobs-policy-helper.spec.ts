import {
  allocateFairShare,
  decideDueFires,
  decideGate,
  isLeaseHeld,
  isPurgeable,
  isStarved,
  isValidIanaTimezone,
  logicalFiresBetween,
  reclaimVerdict,
  resolveLocalFire,
  versionEffectiveAt,
  wallTimeInstants,
} from './graph-workflow-files-offline-jobs-policy-helper';

const NOW = new Date('2026-11-10T12:00:00.000Z');

describe('Graph workflow-files-offline-jobs policy helper', () => {
  it('BP-BLUEPRINT-0485-AC-001 gives one durable CAS lease owner per operation and recovers expired claims without a process-local queue', () => {
    const live = {
      status: 'processing',
      lease_token: 'b',
      lease_expires_at: new Date(NOW.getTime() + 60_000),
    };
    // Worker B holds the live lease; slow worker A's token no longer matches.
    expect(isLeaseHeld(live, 'b', NOW)).toBe(true);
    expect(isLeaseHeld(live, 'a', NOW)).toBe(false);
    // An expired lease is held by nobody, not even its original holder.
    const expired = { ...live, lease_expires_at: new Date(NOW.getTime() - 1) };
    expect(isLeaseHeld(expired, 'b', NOW)).toBe(false);
    // A completed job has no lease to act under.
    expect(isLeaseHeld({ ...live, status: 'completed' }, 'b', NOW)).toBe(false);

    // Reclaim counts the lost attempt and fails when exhausted.
    expect(
      reclaimVerdict({
        attempts: 0,
        max_attempts: 3,
        status: 'processing',
        schedule_disabled: false,
      }),
    ).toEqual({ verdict: 'requeue', attemptsAfter: 1 });
    expect(
      reclaimVerdict({
        attempts: 2,
        max_attempts: 3,
        status: 'processing',
        schedule_disabled: false,
      }),
    ).toEqual({ verdict: 'fail', attemptsAfter: 3 });
    // A job past its pre-send marker is reconciled, never re-run.
    expect(
      reclaimVerdict({
        attempts: 0,
        max_attempts: 3,
        status: 'dispatching',
        schedule_disabled: false,
      }).verdict,
    ).toBe('reconcile');
    // A disabled schedule's in-flight job is not re-queued.
    expect(
      reclaimVerdict({
        attempts: 0,
        max_attempts: 3,
        status: 'processing',
        schedule_disabled: true,
      }).verdict,
    ).toBe('cancel');
  });

  it('BP-BLUEPRINT-0486-AC-001 honours versioned timezone misfire fairness and disable policy without duplicate or starved effects', () => {
    const zone = 'America/New_York';
    // Fall back 2026-11-01: 01:30 occurs twice; the declared rule picks ONE instant.
    expect(
      wallTimeInstants({ y: 2026, mo: 11, d: 1, h: 1, mi: 30 }, zone),
    ).toHaveLength(2);
    const first = resolveLocalFire(
      { y: 2026, mo: 11, d: 1, h: 1, mi: 30 },
      zone,
      'skip',
      'first',
    );
    expect(first).toEqual({
      kind: 'fire',
      at: new Date('2026-11-01T05:30:00.000Z'),
    });
    // Spring forward 2026-03-08: 02:30 does not exist.
    expect(
      resolveLocalFire(
        { y: 2026, mo: 3, d: 8, h: 2, mi: 30 },
        zone,
        'skip',
        'first',
      ),
    ).toEqual({ kind: 'skip', reason: 'nonexistent_local_time' });
    const shifted = resolveLocalFire(
      { y: 2026, mo: 3, d: 8, h: 2, mi: 30 },
      zone,
      'shift_forward',
      'first',
    );
    expect(shifted).toEqual({
      kind: 'fire',
      at: new Date('2026-03-08T07:30:00.000Z'),
    });

    // Logical fire keys across the fall-back day are unique.
    const fires = logicalFiresBetween(
      {
        timezone: zone,
        local_times: ['01:30'],
        weekdays: [],
        gap_rule: 'skip',
        repeated_hour_rule: 'first',
      },
      new Date('2026-10-31T00:00:00Z'),
      new Date('2026-11-02T23:59:00Z'),
    );
    const keys = fires.map((f) => f.local_key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain('2026-11-01T01:30');

    // Misfire: skip-and-record by default; catch_up_one runs the latest once.
    const late = fires.slice(0, 2);
    const now = new Date('2026-11-03T00:00:00Z');
    const skipped = decideDueFires({
      fires: late,
      now,
      misfire_rule: 'skip_and_record',
      misfire_grace_seconds: 60,
      overlap_rule: 'forbid',
      run_in_flight: false,
      enabled: true,
    });
    expect(skipped.every((d) => d.verdict.action === 'skip')).toBe(true);
    const caught = decideDueFires({
      fires: late,
      now,
      misfire_rule: 'catch_up_one',
      misfire_grace_seconds: 60,
      overlap_rule: 'forbid',
      run_in_flight: false,
      enabled: true,
    });
    expect(caught.filter((d) => d.verdict.action === 'run')).toHaveLength(1);
    // Disabled: no new run starts.
    const disabled = decideDueFires({
      fires: late,
      now,
      misfire_rule: 'catch_up_one',
      misfire_grace_seconds: 60,
      overlap_rule: 'allow',
      run_in_flight: false,
      enabled: false,
    });
    expect(disabled.some((d) => d.verdict.action === 'run')).toBe(false);

    // Fair share: a large backlog consumes at most its share; the other tenant still runs.
    const backlog = [
      ...Array.from({ length: 10 }, (_, i) => ({
        id: `a${i}`,
        tenant_id: 'A',
      })),
      { id: 'b0', tenant_id: 'B' },
    ];
    const picked = allocateFairShare(backlog, 4, 50);
    expect(picked.filter((p) => p.tenant_id === 'A')).toHaveLength(2);
    expect(picked.map((p) => p.id)).toContain('b0');
    expect(isStarved(new Date(NOW.getTime() - 601_000), 600, NOW)).toBe(true);

    // Version effective at an instant: a later version never rewrites a past run.
    const versions = [
      { version: 3, effective_at: new Date('2026-01-01T00:00:00Z') },
      { version: 4, effective_at: new Date('2026-11-05T00:00:00Z') },
    ];
    expect(
      versionEffectiveAt(versions, new Date('2026-11-01T00:00:00Z'))?.version,
    ).toBe(3);
    expect(versionEffectiveAt(versions, NOW)?.version).toBe(4);
  });

  it('FR-004 closes the first failing gate with a deterministic reason class', () => {
    const open = {
      profileAdmitted: true,
      authorityCurrent: true,
      entitlementOpen: true,
      providerAdmitted: true,
    };
    expect(decideGate(open)).toEqual({ open: true });
    expect(decideGate({ ...open, authorityCurrent: false })).toEqual({
      open: false,
      gate: 'authorization',
      reasonClass: 'authority_revoked',
    });
    expect(
      decideGate({ ...open, entitlementOpen: false, providerAdmitted: false }),
    ).toMatchObject({ gate: 'entitlement' });
  });

  it('FR-012 purges only terminal, reconciled rows past their versioned retention', () => {
    const rule = { completed_retention_days: 30, terminal_retention_days: 90 };
    const old = new Date(NOW.getTime() - 100 * 86_400_000);
    expect(
      isPurgeable(
        { status: 'completed', effect_state: null, updated_at: old },
        rule,
        NOW,
      ),
    ).toBe(true);
    expect(
      isPurgeable(
        { status: 'pending', effect_state: null, updated_at: old },
        rule,
        NOW,
      ),
    ).toBe(false);
    expect(
      isPurgeable(
        { status: 'processing', effect_state: null, updated_at: old },
        rule,
        NOW,
      ),
    ).toBe(false);
    expect(
      isPurgeable(
        { status: 'failed', effect_state: 'indeterminate', updated_at: old },
        rule,
        NOW,
      ),
    ).toBe(false);
    const recent = new Date(NOW.getTime() - 40 * 86_400_000);
    expect(
      isPurgeable(
        { status: 'failed', effect_state: null, updated_at: recent },
        rule,
        NOW,
      ),
    ).toBe(false);
  });

  it('FR-007 accepts only IANA timezones', () => {
    expect(isValidIanaTimezone('Africa/Nairobi')).toBe(true);
    expect(isValidIanaTimezone('Mars/Olympus')).toBe(false);
    expect(isValidIanaTimezone('')).toBe(false);
  });
});
