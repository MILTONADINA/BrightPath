import { readFileSync } from 'fs';
import { join } from 'path';
import { Prisma } from '@prisma/client';
import {
  ACTIVE_RESERVATION_STATES,
  RESERVATION_STATES,
  audienceEligible,
  isTransitionAllowed,
  policyValuesComplete,
} from '../common/graph-alumni-event-model-policy-helper';
import {
  correctCheckIn,
  decideAttendance,
  recordCheckIn,
} from './alumni-checkin.helper';
import { updateAlumniEvent } from './alumni-event-version.helper';
import { intentDigest } from './alumni-event-model.helper';
import { createRegistrationPolicy } from './alumni-event-setup.helper';
import {
  createAlumniEvent,
  publishAlumniEventVersion,
} from './alumni-event-version.helper';
import { eventOperationsView } from './alumni-event-projection.helper';
import {
  cancelGuest,
  cancelReservation,
  requestReservation,
} from './alumni-reservation-transition.helper';
import {
  ALUMNUS,
  CTX,
  EVENT,
  GUEST,
  INTENT,
  INTENT_2,
  LOCATION,
  ORG,
  OTHER_ORG,
  RESERVATION,
  TENANT,
  arrangeReservable,
  fakeDeps,
  openPolicy,
  publishedEvent,
  publishedVersion,
  rejection,
} from './alumni-event-model.spec-fixtures';
import type { AlumniEventCreateDto } from './dto/alumni-event-model.dto';

const consent = { eventConsent: async () => true };
const guestPolicy = {
  ...consent,
  guestIdentityPolicy: async () => ({ version: 'v1' }),
};

/** The Prisma model block, read from the in-mount schema (no database). */
function modelBlock(name: string): string {
  const schema = readFileSync(
    join(__dirname, '../../prisma/schema.prisma'),
    'utf8',
  );
  const match = schema.match(new RegExp(`model ${name} \\{[\\s\\S]*?\\n\\}`));
  if (!match) throw new Error(`model ${name} missing`);
  return match[0];
}

function arrangeDraft(
  deps: ReturnType<typeof fakeDeps>,
  version: Record<string, unknown> = {},
) {
  deps.db.alumni_events.findFirst.mockResolvedValue(
    publishedEvent({ model_state: 'DRAFT', published_version: null }),
  );
  deps.db.alumni_event_versions.findFirst.mockResolvedValue(
    publishedVersion({
      state: 'DRAFT',
      start_utc: null,
      end_utc: null,
      publish_intent_id: null,
      ...version,
    }),
  );
  deps.db.alumni_event_locations.findFirst.mockResolvedValue({
    validated_at: new Date(),
  });
}

describe('BP-BLUEPRINT-0700-001 FR-001 versioned event with school-local interval and derived UTC', () => {
  it('BP-BLUEPRINT-0700-001 FR-001 publication stores the UTC instants derived from the local interval and zone', async () => {
    const deps = fakeDeps();
    arrangeDraft(deps);
    await publishAlumniEventVersion(deps, CTX, EVENT, 1, INTENT);
    const data = deps.db.alumni_event_versions.update.mock.calls[0][0].data;
    expect(data.start_utc.toISOString()).toBe('2026-12-12T15:00:00.000Z');
    expect(data.end_utc.toISOString()).toBe('2026-12-12T18:00:00.000Z');
    expect(data.timezone_calendar_version).toMatch(/Africa\/Nairobi/);
    expect(
      deps.db.alumni_event_versions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      event_id: EVENT,
      version: 1,
    });
  });

  it('BP-BLUEPRINT-0700-001 FR-001 a clock-change gap is not publishable and nothing is written', async () => {
    const deps = fakeDeps();
    arrangeDraft(deps, {
      timezone: 'America/New_York',
      local_start: '2026-03-08T02:30',
      local_end: '2026-03-08T04:00',
    });
    const refused = await rejection(
      publishAlumniEventVersion(deps, CTX, EVENT, 1, INTENT),
    );
    expect(refused.status).toBe(422);
    expect(refused.body.details).toMatchObject({
      missing: ['interval_contract'],
      interval_code: 'local_time_dst_gap',
    });
    expect(deps.db.alumni_event_versions.update).not.toHaveBeenCalled();
    expect(deps.db.alumni_events.updateMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0700-001 FR-001 a new version never overwrites the published one in place', async () => {
    const deps = fakeDeps();
    deps.db.alumni_events.findFirst.mockResolvedValue(publishedEvent());
    deps.db.alumni_event_versions.findFirstOrThrow.mockResolvedValue(
      publishedVersion({
        title: 'Old',
        event_type: 'REUNION',
        location_ref_id: null,
        policy_version_id: null,
        fee_obligation_ref: null,
      }),
    );
    deps.db.tenants.findUnique.mockResolvedValue({
      timezone: 'Africa/Nairobi',
    });
    await updateAlumniEvent(deps, CTX, EVENT, {
      intent_id: INTENT_2,
      expected_version: 1,
      title: 'Renamed',
    } as never);
    expect(deps.db.alumni_event_versions.create).toHaveBeenCalledTimes(1);
    expect(
      deps.db.alumni_event_versions.create.mock.calls[0][0].data,
    ).toMatchObject({ tenant_id: TENANT, version: 2, state: 'DRAFT' });
    expect(deps.db.alumni_event_versions.update).not.toHaveBeenCalled();
    expect(deps.db.alumni_event_versions.updateMany).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0700-001 FR-002 location is a validated reference, never free text', () => {
  it('BP-BLUEPRINT-0700-001 FR-002 publication requires a validated SCHOOL_VENUE reference inside the leaf', async () => {
    const deps = fakeDeps();
    arrangeDraft(deps);
    deps.db.alumni_event_locations.findFirst.mockResolvedValue(null);
    const refused = await rejection(
      publishAlumniEventVersion(deps, CTX, EVENT, 1, INTENT),
    );
    expect(refused.body.details).toMatchObject({
      missing: ['location_contract'],
    });
    expect(
      deps.db.alumni_event_locations.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      id: LOCATION,
      tenant_id: TENANT,
      organization_id: ORG,
      kind: 'SCHOOL_VENUE',
    });
    expect(deps.db.alumni_event_versions.update).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0700-001 FR-002 a location reference outside the leaf school is refused at creation', async () => {
    const deps = fakeDeps();
    const body = {
      intent_id: INTENT,
      organization_id: ORG,
      title: 'T',
      event_type: 'reunion',
      local_start: '2026-12-12T18:00',
      location_ref_id: LOCATION,
    };
    const refused = await rejection(
      createAlumniEvent(deps, CTX, body as AlumniEventCreateDto),
    );
    expect(refused.code).toBe('ALUMNI.EVENT.LOCATION_UNVALIDATED');
    expect(
      deps.db.alumni_event_locations.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      id: LOCATION,
      tenant_id: TENANT,
      organization_id: ORG,
    });
    expect(deps.db.alumni_events.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0700-001 FR-002 the version model has no free-text location column', () => {
    expect(modelBlock('alumni_event_versions')).not.toMatch(/^\s+location\s/m);
    expect(modelBlock('alumni_event_versions')).toMatch(/\blocation_ref_id\b/);
  });
});

describe('BP-BLUEPRINT-0701-001 FR-003 audience derived on the server', () => {
  it('BP-BLUEPRINT-0701-001 FR-003 eligibility needs the event leaf, a graduation fact and recorded consent', () => {
    const facts = {
      alumnusOrganizationId: ORG,
      graduationYear: 2015,
      eventConsent: true,
    };
    expect(audienceEligible(facts, ORG)).toBe(true);
    expect(
      audienceEligible({ ...facts, alumnusOrganizationId: OTHER_ORG }, ORG),
    ).toBe(false);
    expect(audienceEligible({ ...facts, graduationYear: null }, ORG)).toBe(
      false,
    );
    expect(audienceEligible({ ...facts, eventConsent: false }, ORG)).toBe(
      false,
    );
    expect(audienceEligible({ ...facts, eventConsent: null }, ORG)).toBe(false);
    expect(audienceEligible(null, ORG)).toBe(false);
  });

  it('BP-BLUEPRINT-0701-001 FR-003 an alumnus who declined consent cannot reserve', async () => {
    const deps = fakeDeps(undefined, { eventConsent: async () => false });
    arrangeReservable(deps);
    const refused = await rejection(
      requestReservation(deps, CTX, EVENT, {
        intent_id: INTENT,
        alumni_id: ALUMNUS,
      }),
    );
    expect(refused.code).toBe('ALUMNI.AUDIENCE.NOT_ELIGIBLE');
    expect(deps.db.alumni_event_reservations.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0701-001 FR-003 an alumnus of another leaf school is invisible (404) and consent is not consulted', async () => {
    const eventConsent = jest.fn().mockResolvedValue(true);
    const deps = fakeDeps(undefined, { eventConsent });
    arrangeReservable(deps);
    deps.db.alumni.findFirst.mockResolvedValue(null);
    const refused = await rejection(
      requestReservation(deps, CTX, EVENT, {
        intent_id: INTENT,
        alumni_id: ALUMNUS,
      }),
    );
    expect(refused.status).toBe(404);
    expect(eventConsent).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0701-001 FR-004 provider session is a separate reference', () => {
  it('BP-BLUEPRINT-0701-001 FR-004 the event version model carries no URL or password column', () => {
    const block = modelBlock('alumni_event_versions');
    expect(block).not.toMatch(/url|password|passcode|join_link/i);
    expect(block).toMatch(/\bprovider_session_ref\b/);
  });

  it('BP-BLUEPRINT-0701-001 FR-004 a provider reference is refused at creation and nothing is stored', async () => {
    const deps = fakeDeps();
    const body = {
      intent_id: INTENT,
      organization_id: ORG,
      title: 'T',
      event_type: 'webinar',
      local_start: '2026-12-12T18:00',
      provider_session_ref: INTENT_2,
    };
    const refused = await rejection(
      createAlumniEvent(deps, CTX, body as AlumniEventCreateDto),
    );
    expect(refused.code).toBe('ALUMNI.EVENT.PROVIDER_SESSION_DISABLED');
    expect(deps.db.alumni_events.create).not.toHaveBeenCalled();
    expect(deps.db.alumni_event_versions.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0701-001 FR-004 publication of a version holding a provider reference is refused', async () => {
    const deps = fakeDeps();
    arrangeDraft(deps, { provider_session_ref: INTENT_2 });
    const refused = await rejection(
      publishAlumniEventVersion(deps, CTX, EVENT, 1, INTENT),
    );
    expect(refused.body.details).toMatchObject({
      missing: ['provider_session_contract'],
    });
    expect(deps.db.alumni_event_versions.update).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0702-001 FR-005 capacity and window from a versioned policy', () => {
  const complete = {
    capacity: 10,
    windowStart: new Date('2026-11-01'),
    windowEnd: new Date('2026-12-01'),
    waitlistEnabled: false,
    holdMinutes: 0,
  };

  it('BP-BLUEPRINT-0702-001 FR-005 every missing policy value is named and none is defaulted', () => {
    expect(policyValuesComplete(complete)).toEqual([]);
    expect(policyValuesComplete({})).toEqual(
      expect.arrayContaining([
        'capacity',
        'window_start',
        'window_end',
        'waitlist',
        'hold_minutes',
      ]),
    );
    expect(policyValuesComplete({ ...complete, capacity: 0 })).toEqual([
      'capacity',
    ]);
    expect(
      policyValuesComplete({ ...complete, windowEnd: complete.windowStart }),
    ).toEqual(['window_order']);
  });

  it('BP-BLUEPRINT-0702-001 FR-005 a policy with zero capacity is refused before any write', async () => {
    const deps = fakeDeps();
    const refused = await rejection(
      createRegistrationPolicy(deps, CTX, {
        intent_id: INTENT,
        organization_id: ORG,
        capacity: 0,
        window_start: '2026-11-01T00:00:00Z',
        window_end: '2026-12-10T00:00:00Z',
        waitlist_enabled: false,
        hold_minutes: 0,
      }),
    );
    expect(refused.code).toBe('ALUMNI.EVENT.POLICY_VALUES_INVALID');
    expect(
      deps.db.alumni_event_registration_policies.create,
    ).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0702-001 FR-005 publication without a policy version is refused naming policy_contract', async () => {
    const deps = fakeDeps();
    arrangeDraft(deps, { policy_version_id: null });
    const refused = await rejection(
      publishAlumniEventVersion(deps, CTX, EVENT, 1, INTENT),
    );
    expect(refused.body.details).toMatchObject({
      missing: ['policy_contract'],
    });
  });

  it('BP-BLUEPRINT-0702-001 FR-005 a full event waitlists the next participant only when the policy enables it', async () => {
    const waitlisting = fakeDeps(undefined, consent);
    arrangeReservable(
      waitlisting,
      openPolicy({ capacity: 1, waitlist_enabled: true }),
    );
    waitlisting.db.alumni_event_reservations.count.mockResolvedValue(1);
    const receipt = await requestReservation(waitlisting, CTX, EVENT, {
      intent_id: INTENT,
      alumni_id: ALUMNUS,
    });
    expect(receipt.state).toBe('waitlisted');
    const strict = fakeDeps(undefined, consent);
    arrangeReservable(
      strict,
      openPolicy({ capacity: 1, waitlist_enabled: false }),
    );
    strict.db.alumni_event_reservations.count.mockResolvedValue(1);
    expect(
      (
        await rejection(
          requestReservation(strict, CTX, EVENT, {
            intent_id: INTENT,
            alumni_id: ALUMNUS,
          }),
        )
      ).code,
    ).toBe('ALUMNI.EVENT.CAPACITY_EXCEEDED');
  });
});

describe('BP-BLUEPRINT-0702-001 FR-006 fees are a finance obligation, never an event flag', () => {
  it('BP-BLUEPRINT-0702-001 FR-006 event, version and reservation models carry no payment column', () => {
    for (const name of [
      'alumni_events',
      'alumni_event_versions',
      'alumni_event_reservations',
    ]) {
      expect(modelBlock(name)).not.toMatch(
        /^\s+(paid|is_paid|payment\w*|amount\w*|fee_status)\s/m,
      );
    }
    expect(modelBlock('alumni_event_versions')).toMatch(
      /\bfee_obligation_ref\b/,
    );
  });

  it('BP-BLUEPRINT-0702-001 FR-006 cancelling a reservation never reads or writes the finance authority', async () => {
    const feeObligation = jest.fn();
    const participantFeeClearance = jest.fn();
    const deps = fakeDeps(undefined, {
      feeObligation,
      participantFeeClearance,
    });
    deps.db.alumni_event_reservations.findFirst.mockResolvedValue({
      id: RESERVATION,
      organization_id: ORG,
      event_id: EVENT,
      event_version: 1,
      state: 'registered',
      timezone_calendar_version: 'gregory@iana-tzdata-2025b/Africa/Nairobi',
    });
    await cancelReservation(deps, CTX, RESERVATION, INTENT);
    expect(feeObligation).not.toHaveBeenCalled();
    expect(participantFeeClearance).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0703-001 FR-007 versioned reservation lifecycle', () => {
  it('BP-BLUEPRINT-0703-001 FR-007 the seven lifecycle states exist and cancelled/expired are terminal', () => {
    expect([...RESERVATION_STATES]).toEqual([
      'requested',
      'capacity_held',
      'registered',
      'waitlisted',
      'cancelled',
      'expired',
      'corrected',
    ]);
    expect(isTransitionAllowed(null, 'requested')).toBe(true);
    expect(isTransitionAllowed(null, 'registered')).toBe(false);
    expect(isTransitionAllowed('registered', 'cancelled')).toBe(true);
    for (const next of RESERVATION_STATES) {
      expect(isTransitionAllowed('cancelled', next)).toBe(false);
      expect(isTransitionAllowed('expired', next)).toBe(false);
    }
  });

  it('BP-BLUEPRINT-0703-001 FR-007 a waitlisted request appends requested then waitlisted with the event version', async () => {
    const deps = fakeDeps(undefined, consent);
    arrangeReservable(
      deps,
      openPolicy({ capacity: 1, waitlist_enabled: true }),
    );
    deps.db.alumni_event_reservations.count.mockResolvedValue(1);
    const receipt = await requestReservation(deps, CTX, EVENT, {
      intent_id: INTENT,
      alumni_id: ALUMNUS,
    });
    expect(receipt).toMatchObject({ state: 'waitlisted', event_version: 1 });
    const rows =
      deps.db.alumni_event_reservation_transitions.createMany.mock.calls[0][0]
        .data;
    expect(rows.map((r: { to_state: string }) => r.to_state)).toEqual([
      'requested',
      'waitlisted',
    ]);
    expect(
      rows.every(
        (r: { intent_id: string; tenant_id: string }) =>
          r.intent_id === INTENT && r.tenant_id === TENANT,
      ),
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0703-001 FR-007 a racing duplicate loses on the unique index and receives the winner receipt', async () => {
    const deps = fakeDeps(undefined, consent);
    arrangeReservable(deps);
    deps.db.alumni_event_reservations.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    const winner = {
      id: RESERVATION,
      receipt_id: 'receipt-win',
      state: 'registered',
      event_id: EVENT,
      event_version: 1,
      received_at_utc: new Date(),
      received_local: 'x',
      timezone_calendar_version: 'v',
      source: 'operator',
      intent_id: INTENT,
    };
    // The racer's first replay probe finds nothing; after the unique violation the winner is visible.
    deps.db.alumni_event_reservations.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockImplementationOnce(async () => ({
        ...winner,
        request_digest: await digestOf(),
      }));
    const digestOf = async () => {
      return intentDigest('reservation.request', {
        eventId: EVENT,
        body: { intent_id: INTENT, alumni_id: ALUMNUS },
      });
    };
    const receipt = await requestReservation(deps, CTX, EVENT, {
      intent_id: INTENT,
      alumni_id: ALUMNUS,
    });
    expect(receipt.receipt_id).toBe('receipt-win');
    expect(receipt.reservation_id).toBe(RESERVATION);
  });
});

describe('BP-BLUEPRINT-0707-001 FR-008 cancel then re-register preserves history', () => {
  it('BP-BLUEPRINT-0707-001 FR-008 the active-duplicate check spans event versions and ignores cancelled rows', async () => {
    const deps = fakeDeps(undefined, consent);
    arrangeReservable(deps);
    await requestReservation(deps, CTX, EVENT, {
      intent_id: INTENT,
      alumni_id: ALUMNUS,
    });
    const where = deps.db.alumni_event_reservations.findFirst.mock.calls
      .map((c) => c[0].where)
      .find((w) => w.alumni_id === ALUMNUS);
    expect(where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      event_id: EVENT,
      alumni_id: ALUMNUS,
    });
    expect(where).not.toHaveProperty('event_version');
    expect(where.state.in).toEqual([...ACTIVE_RESERVATION_STATES]);
    expect(where.state.in).not.toContain('cancelled');
  });

  it('BP-BLUEPRINT-0707-001 FR-008 cancel then re-register yields two rows of history, the first untouched', async () => {
    const deps = fakeDeps(undefined, consent);
    arrangeReservable(deps);
    deps.db.alumni_event_reservations.findFirst.mockImplementation(
      async ({ where }: { where: { id?: string } }) =>
        where.id === RESERVATION
          ? {
              id: RESERVATION,
              organization_id: ORG,
              event_id: EVENT,
              event_version: 1,
              state: 'registered',
              timezone_calendar_version:
                'gregory@iana-tzdata-2025b/Africa/Nairobi',
            }
          : null,
    );
    await cancelReservation(deps, CTX, RESERVATION, INTENT);
    const again = await requestReservation(deps, CTX, EVENT, {
      intent_id: INTENT_2,
      alumni_id: ALUMNUS,
    });
    expect(again.state).toBe('registered');
    expect(again.reservation_id).not.toBe(RESERVATION);
    const touched = deps.db.alumni_event_reservations.updateMany.mock.calls.map(
      (c) => c[0].where.id,
    );
    expect(touched).toEqual([RESERVATION]);
    expect(
      deps.db.alumni_event_reservations.updateMany.mock.calls[0][0].data,
    ).toMatchObject({ state: 'cancelled' });
    expect(deps.db.alumni_event_reservations.create).toHaveBeenCalledTimes(1);
    expect(
      deps.db.alumni_event_reservation_transitions.create.mock.calls[0][0].data,
    ).toMatchObject({ to_state: 'cancelled' });
  });

  it('BP-BLUEPRINT-0707-001 FR-008 a lost response replayed after cancel returns the committed transition without a second write', async () => {
    const deps = fakeDeps();
    deps.db.alumni_event_reservations.findFirst.mockResolvedValue({
      id: RESERVATION,
      organization_id: ORG,
      event_id: EVENT,
      event_version: 1,
      state: 'cancelled',
      timezone_calendar_version: 'v',
    });
    deps.db.alumni_event_reservation_transitions.findFirst.mockResolvedValue({
      id: 'transition-1',
      reservation_id: RESERVATION,
      from_state: 'registered',
      to_state: 'cancelled',
      intent_id: INTENT,
      request_digest: intentDigest('reservation.cancel', {
        reservationId: RESERVATION,
        intentId: INTENT,
      }),
    });
    const view = await cancelReservation(deps, CTX, RESERVATION, INTENT);
    expect(JSON.stringify(view)).toContain('transition-1');
    expect(
      deps.db.alumni_event_reservation_transitions.create,
    ).not.toHaveBeenCalled();
    expect(deps.db.alumni_event_reservations.updateMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0707-001 FR-008 the unique-index loser with no replayable winner gets DUPLICATE_ACTIVE', async () => {
    const deps = fakeDeps(undefined, consent);
    arrangeReservable(deps);
    deps.db.alumni_event_reservations.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    const refused = await rejection(
      requestReservation(deps, CTX, EVENT, {
        intent_id: INTENT_2,
        alumni_id: ALUMNUS,
      }),
    );
    expect(refused.status).toBe(409);
    expect(refused.code).toBe('ALUMNI.RESERVATION.DUPLICATE_ACTIVE');
  });
});

describe('BP-BLUEPRINT-0704-001 FR-009 check-in evidence separate from attendance', () => {
  const checkIn = {
    intent_id: INTENT,
    event_version: 1,
    reservation_id: RESERVATION,
  };
  function arranged() {
    const deps = fakeDeps();
    deps.db.alumni_events.findFirst.mockResolvedValue(publishedEvent());
    deps.db.alumni_event_versions.findFirst.mockResolvedValue(
      publishedVersion(),
    );
    deps.db.alumni_event_reservations.findFirst.mockResolvedValue({
      id: RESERVATION,
    });
    return deps;
  }

  it('BP-BLUEPRINT-0704-001 FR-009 the participant lookup is predicated on tenant, leaf, event and registered state', async () => {
    const deps = arranged();
    await recordCheckIn(deps, CTX, EVENT, checkIn);
    expect(
      deps.db.alumni_event_reservations.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      id: RESERVATION,
      tenant_id: TENANT,
      organization_id: ORG,
      event_id: EVENT,
      state: 'registered',
    });
    expect(
      deps.db.alumni_event_check_ins.create.mock.calls[0][0].data,
    ).toMatchObject({
      event_version: 1,
      tenant_id: TENANT,
      organization_id: ORG,
    });
  });

  it('BP-BLUEPRINT-0704-001 FR-009 the check-in and reservation models hold no attendance value', () => {
    expect(modelBlock('alumni_event_check_ins')).not.toMatch(
      /attendance_status/,
    );
    expect(modelBlock('alumni_event_reservations')).not.toMatch(
      /^\s+attendance\w*\s+(String|Int|Boolean)/m,
    );
    expect(modelBlock('alumni_event_attendance_decisions')).toMatch(
      /\bevent_version\b|\bversion\b/,
    );
  });

  it('BP-BLUEPRINT-0704-001 FR-009 attendance is a separate versioned decision citing evidence; a stale version is refused', async () => {
    const deps = arranged();
    deps.db.alumni_event_check_ins.findMany.mockResolvedValue([
      { id: 'evidence-1' },
    ]);
    const decision = {
      intent_id: INTENT,
      reservation_id: RESERVATION,
      decision: 'ATTENDED' as const,
      reason: 'seen',
    };
    await decideAttendance(deps, CTX, EVENT, {
      ...decision,
      expected_version: 0,
    });
    expect(
      deps.db.alumni_event_attendance_decisions.create.mock.calls[0][0].data,
    ).toMatchObject({
      decision: 'ATTENDED',
      version: 1,
      evidence_check_in_id: 'evidence-1',
      decided_by: CTX.actorUserId,
      tenant_id: TENANT,
      organization_id: ORG,
    });
    const stale = arranged();
    stale.db.alumni_event_check_ins.findMany.mockResolvedValue([
      { id: 'evidence-1' },
    ]);
    stale.db.alumni_event_attendance_decisions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version: 3 });
    const refused = await rejection(
      decideAttendance(stale, CTX, EVENT, {
        ...decision,
        intent_id: INTENT_2,
        expected_version: 0,
      }),
    );
    expect(refused.body.details).toMatchObject({
      reason: 'attendance_version_stale',
    });
    expect(
      stale.db.alumni_event_attendance_decisions.create,
    ).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0704-001 FR-009 a correction of unknown evidence is a 404 and creates no registration', async () => {
    const deps = fakeDeps();
    const refused = await rejection(
      correctCheckIn(deps, CTX, 'missing', {
        intent_id: INTENT_2,
        reason: 'x',
      }),
    );
    expect(refused.status).toBe(404);
    expect(deps.db.alumni_event_reservations.create).not.toHaveBeenCalled();
    expect(deps.db.alumni_event_check_ins.update).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0705-001 FR-010 guests are individual reservations', () => {
  const guest = {
    display_name: 'Guest One',
    adult_attested: true,
    consent_ref: INTENT,
  };

  it('BP-BLUEPRINT-0705-001 FR-010 capacity is counted from participant and guest rows, not a guest count', async () => {
    // capacity 3: one existing participant + one existing reserved guest = 2 units held.
    const deps = fakeDeps(undefined, guestPolicy);
    arrangeReservable(deps, openPolicy({ capacity: 3 }));
    deps.db.alumni_event_reservations.count.mockResolvedValue(1);
    deps.db.alumni_event_guests.count.mockResolvedValue(1);
    const refused = await rejection(
      requestReservation(deps, CTX, EVENT, {
        intent_id: INTENT,
        alumni_id: ALUMNUS,
        guests: [guest],
      }),
    );
    expect(refused.code).toBe('ALUMNI.EVENT.CAPACITY_EXCEEDED');
    expect(
      deps.db.alumni_event_guests.count.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      event_id: EVENT,
      state: 'reserved',
    });
    // Without the held guest the same request fits.
    const fits = fakeDeps(undefined, guestPolicy);
    arrangeReservable(fits, openPolicy({ capacity: 3 }));
    fits.db.alumni_event_reservations.count.mockResolvedValue(1);
    const receipt = await requestReservation(fits, CTX, EVENT, {
      intent_id: INTENT,
      alumni_id: ALUMNUS,
      guests: [guest],
    });
    expect(receipt.state).toBe('registered');
    expect(receipt.guest_ids).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0705-001 FR-010 each guest row stores evidence references and a tenant/leaf scope', async () => {
    const deps = fakeDeps(undefined, guestPolicy);
    arrangeReservable(deps, openPolicy({ capacity: 5 }));
    await requestReservation(deps, CTX, EVENT, {
      intent_id: INTENT,
      alumni_id: ALUMNUS,
      guests: [guest, guest],
    });
    for (const call of deps.db.alumni_event_guests.create.mock.calls) {
      expect(call[0].data).toMatchObject({
        tenant_id: TENANT,
        organization_id: ORG,
        state: 'reserved',
      });
    }
    expect(deps.db.alumni_event_guests.create).toHaveBeenCalledTimes(2);
  });

  it('BP-BLUEPRINT-0705-001 FR-010 cancelling one guest scopes by tenant and leaf and leaves the sibling guest reserved', async () => {
    const deps = fakeDeps();
    deps.db.alumni_event_reservations.findFirst.mockResolvedValue({
      id: RESERVATION,
      organization_id: ORG,
      event_version: 1,
      timezone_calendar_version: 'gregory@iana-tzdata-2025b/Africa/Nairobi',
    });
    deps.db.alumni_event_guests.findFirst.mockResolvedValue({
      id: GUEST,
      state: 'reserved',
    });
    await cancelGuest(deps, CTX, RESERVATION, GUEST, INTENT);
    expect(
      deps.db.alumni_event_guests.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      id: GUEST,
      tenant_id: TENANT,
      reservation_id: RESERVATION,
    });
    expect(deps.db.alumni_event_guests.updateMany).toHaveBeenCalledTimes(1);
    const cancel = deps.db.alumni_event_guests.updateMany.mock.calls[0][0];
    expect(cancel.data).toMatchObject({ state: 'cancelled' });
    expect(cancel.where).toMatchObject({ id: GUEST, tenant_id: TENANT });
    expect(cancel.where).not.toEqual({
      reservation_id: RESERVATION,
      tenant_id: TENANT,
    });
  });
});

describe('BP-BLUEPRINT-0706-001 FR-011 finance clearance and minimum accommodation exposure', () => {
  function arranged(grants?: string[]) {
    const deps = fakeDeps(undefined, undefined, grants);
    deps.db.alumni_events.findFirst.mockResolvedValue(publishedEvent());
    deps.db.alumni_event_versions.findFirst.mockResolvedValue({
      fee_obligation_ref: INTENT,
      policy_version_id: null,
    });
    deps.db.alumni_event_reservations.findMany.mockResolvedValue([
      {
        id: RESERVATION,
        alumni_id: ALUMNUS,
        state: 'registered',
        event_version: 1,
        alumni_event_guests: [],
        alumni_event_accommodations: [
          {
            id: 'a1',
            reservation_id: RESERVATION,
            operational_adjustment: 'Step-free access needed',
            restricted_basis_ref: 'secret-basis',
          },
        ],
      },
    ]);
    return deps;
  }

  it('BP-BLUEPRINT-0706-001 FR-011 clearance follows the finance answer (CLEARED then NOT_CLEARED) and is never copied', async () => {
    let cleared = true;
    const deps = arranged();
    (
      deps.ports as { participantFeeClearance: unknown }
    ).participantFeeClearance = async () => ({ cleared });
    expect(
      (await eventOperationsView(deps, CTX, EVENT, {})).items[0].fee_clearance,
    ).toBe('CLEARED');
    cleared = false;
    expect(
      (await eventOperationsView(deps, CTX, EVENT, {})).items[0].fee_clearance,
    ).toBe('NOT_CLEARED');
    expect(deps.db.alumni_events.update).not.toHaveBeenCalled();
    expect(deps.db.alumni_event_reservations.updateMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0706-001 FR-011 ordinary staff see the operational adjustment and never the restricted basis', async () => {
    const deps = arranged();
    const view = await eventOperationsView(deps, CTX, EVENT, {});
    const json = JSON.stringify(view);
    expect(json).toContain('Step-free access needed');
    expect(json).not.toContain('secret-basis');
    expect(json).not.toContain('restricted_basis_ref');
  });

  it('BP-BLUEPRINT-0706-001 FR-011 the operator projection query is scoped to tenant and leaf', async () => {
    const deps = arranged();
    await eventOperationsView(deps, CTX, EVENT, {});
    expect(
      deps.db.alumni_event_reservations.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      event_id: EVENT,
    });
  });
});
