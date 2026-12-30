import {
  ACTIVE_RESERVATION_STATES,
  accommodationProjection,
  attendanceVerdict,
  audienceEligible,
  feeClearanceFrom,
  forbiddenEventKeys,
  guestVerdict,
  isTransitionAllowed,
  placementFor,
  policyValuesComplete,
  publicationVerdict,
  registrationWindow,
  replayVerdict,
} from './graph-alumni-event-model-policy-helper';

const ORG = 'org-a';
const valid = {
  localStart: '2026-12-12T18:00',
  localEnd: '2026-12-12T21:00',
  timezone: 'Africa/Nairobi',
  ruleVersion: '2025b',
  locationValidated: true,
  policyVersionId: 'policy-1',
  providerSessionRef: null,
};

describe('graph-alumni-event-model policy', () => {
  it('BP-BLUEPRINT-0700-AC-001 Ambiguous local time or unvalidated location blocks publication', () => {
    const refused = publicationVerdict({
      ...valid,
      localStart: '2026-12-12',
      locationValidated: false,
    });
    expect(refused).toEqual({
      ok: false,
      missing: ['interval_contract', 'location_contract'],
      intervalCode: 'local_time_date_only',
    });
    const published = publicationVerdict(valid);
    expect(published.ok).toBe(true);
    if (published.ok) {
      // Africa/Nairobi is UTC+3 with no clock changes.
      expect(published.startUtc.toISOString()).toBe('2026-12-12T15:00:00.000Z');
      expect(published.timezoneCalendarVersion).toBe(
        'gregory@iana-tzdata-2025b/Africa/Nairobi',
      );
    }
  });

  it('BP-BLUEPRINT-0701-AC-001 Client audience and meeting URL grant nothing', () => {
    expect(
      forbiddenEventKeys({ audience: 'all', meeting_url: 'x', title: 't' }),
    ).toEqual(['audience', 'meeting_url']);
    expect(audienceEligible(null, ORG)).toBe(false);
    expect(
      audienceEligible(
        {
          alumnusOrganizationId: ORG,
          graduationYear: 2015,
          eventConsent: null,
        },
        ORG,
      ),
    ).toBe(false);
    expect(
      audienceEligible(
        {
          alumnusOrganizationId: 'org-b',
          graduationYear: 2015,
          eventConsent: true,
        },
        ORG,
      ),
    ).toBe(false);
    expect(
      audienceEligible(
        {
          alumnusOrganizationId: ORG,
          graduationYear: 2015,
          eventConsent: true,
        },
        ORG,
      ),
    ).toBe(true);
    expect(
      publicationVerdict({ ...valid, providerSessionRef: 'session-1' }),
    ).toMatchObject({
      ok: false,
      missing: ['provider_session_contract'],
    });
  });

  it('BP-BLUEPRINT-0702-AC-001 Capacity and window need policy and fees need a separate obligation', () => {
    expect(
      publicationVerdict({ ...valid, policyVersionId: null }),
    ).toMatchObject({
      ok: false,
      missing: ['policy_contract'],
    });
    expect(policyValuesComplete({})).toEqual(
      expect.arrayContaining([
        'capacity',
        'window_start',
        'window_end',
        'waitlist',
        'hold_minutes',
      ]),
    );
    expect(
      policyValuesComplete({
        capacity: 10,
        windowStart: new Date('2026-12-01T00:00:00Z'),
        windowEnd: new Date('2026-12-10T00:00:00Z'),
        waitlistEnabled: false,
        holdMinutes: 0,
      }),
    ).toEqual([]);
    expect(forbiddenEventKeys({ paid: true, capacity: 5 })).toEqual([
      'paid',
      'capacity',
    ]);
  });

  it('BP-BLUEPRINT-0703-AC-001 Racing registrations produce one idempotent versioned reservation', () => {
    expect(replayVerdict({ request_digest: 'd1' }, 'd1')).toBe('replay');
    expect(replayVerdict({ request_digest: 'd1' }, 'd2')).toBe('conflict');
    expect(replayVerdict(null, 'd1')).toBe('new');
    // Capacity 1: the first takes the place, the racer is refused (no waitlist by default).
    expect(
      placementFor({
        capacity: 1,
        consumedUnits: 0,
        requestedUnits: 1,
        waitlistEnabled: false,
      }),
    ).toBe('registered');
    expect(
      placementFor({
        capacity: 1,
        consumedUnits: 1,
        requestedUnits: 1,
        waitlistEnabled: false,
      }),
    ).toBe('refused');
    expect(
      placementFor({
        capacity: 1,
        consumedUnits: 1,
        requestedUnits: 1,
        waitlistEnabled: true,
      }),
    ).toBe('waitlisted');
    expect(isTransitionAllowed(null, 'requested')).toBe(true);
    expect(isTransitionAllowed('requested', 'registered')).toBe(true);
    expect(isTransitionAllowed('expired', 'registered')).toBe(false);
  });

  it('BP-BLUEPRINT-0704-AC-001 Registration implies no check-in or attendance', () => {
    const base = { eventEnded: true, expectedVersion: 0, currentVersion: 0 };
    expect(
      attendanceVerdict({
        ...base,
        decision: 'ATTENDED',
        hasValidEvidence: false,
      }),
    ).toEqual({
      ok: false,
      code: 'attendance_evidence_required',
    });
    expect(
      attendanceVerdict({
        ...base,
        decision: 'NO_SHOW',
        hasValidEvidence: true,
      }),
    ).toEqual({
      ok: false,
      code: 'attendance_evidence_contradicts',
    });
    expect(
      attendanceVerdict({
        ...base,
        eventEnded: false,
        decision: 'NO_SHOW',
        hasValidEvidence: false,
      }),
    ).toEqual({ ok: false, code: 'attendance_event_not_ended' });
    expect(
      attendanceVerdict({
        ...base,
        decision: 'ATTENDED',
        hasValidEvidence: true,
      }),
    ).toEqual({ ok: true });
    expect(
      attendanceVerdict({
        ...base,
        currentVersion: 1,
        decision: 'ATTENDED',
        hasValidEvidence: true,
      }),
    ).toEqual({ ok: false, code: 'attendance_version_stale' });
  });

  it('BP-BLUEPRINT-0705-AC-001 Guest capacity and safeguarding are per participant', () => {
    const guest = {
      display_name: 'G',
      adult_attested: true,
      consent_ref: 'c-1',
    };
    expect(guestVerdict([guest], null)).toEqual({
      ok: false,
      code: 'guest_policy_undecided',
    });
    expect(
      guestVerdict([{ ...guest, adult_attested: false }], { version: 'v1' }),
    ).toEqual({
      ok: false,
      code: 'guest_minor_refused',
    });
    expect(guestVerdict([guest], { version: 'v1' })).toEqual({ ok: true });
    // One alumnus + two guests = three units: refused with two places left.
    expect(
      placementFor({
        capacity: 3,
        consumedUnits: 1,
        requestedUnits: 3,
        waitlistEnabled: false,
      }),
    ).toBe('refused');
    expect(forbiddenEventKeys({ guest_count: 3 })).toEqual(['guest_count']);
  });

  it('BP-BLUEPRINT-0706-AC-001 Fee clearance and accommodations use their own authorities', () => {
    expect(feeClearanceFrom(null)).toBe('UNKNOWN');
    expect(feeClearanceFrom({ cleared: true })).toBe('CLEARED');
    expect(feeClearanceFrom({ cleared: false })).toBe('NOT_CLEARED');
    const view = accommodationProjection({
      id: 'a-1',
      reservation_id: 'r-1',
      operational_adjustment: 'Step-free access needed',
      restricted_basis_id: 'basis-1',
    });
    expect(view).toEqual({
      id: 'a-1',
      reservation_id: 'r-1',
      operational_adjustment: 'Step-free access needed',
    });
    expect(JSON.stringify(view)).not.toContain('basis');
  });

  it('BP-BLUEPRINT-0707-AC-001 Cancel and re-register keeps history without duplicates', () => {
    expect(isTransitionAllowed('registered', 'cancelled')).toBe(true);
    // A cancelled row is terminal: it is never reactivated in place.
    expect(isTransitionAllowed('cancelled', 'registered')).toBe(false);
    expect(isTransitionAllowed('cancelled', 'requested')).toBe(false);
    expect(ACTIVE_RESERVATION_STATES).not.toContain('cancelled');
    expect(
      registrationWindow(new Date('2026-12-01T00:00:00Z'), {
        windowStart: new Date('2026-11-01T00:00:00Z'),
        windowEnd: new Date('2026-12-01T00:00:00Z'),
      }),
    ).toBe('closed');
  });
});
