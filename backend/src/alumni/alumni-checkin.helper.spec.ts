import {
  correctCheckIn,
  decideAttendance,
  recordCheckIn,
} from './alumni-checkin.helper';
import { intentDigest } from './alumni-event-model.helper';
import {
  CTX,
  EVENT,
  GUEST,
  INTENT,
  INTENT_2,
  ORG,
  RESERVATION,
  TENANT,
  fakeDeps,
  publishedEvent,
  publishedVersion,
  rejection,
} from './alumni-event-model.spec-fixtures';

function arranged() {
  const deps = fakeDeps();
  deps.db.alumni_events.findFirst.mockResolvedValue(publishedEvent());
  deps.db.alumni_event_versions.findFirst.mockResolvedValue(publishedVersion());
  deps.db.alumni_event_reservations.findFirst.mockResolvedValue({
    id: RESERVATION,
  });
  return deps;
}

const checkIn = {
  intent_id: INTENT,
  event_version: 1,
  reservation_id: RESERVATION,
};
const decision = {
  intent_id: INTENT,
  reservation_id: RESERVATION,
  decision: 'ATTENDED' as const,
  reason: 'seen',
  expected_version: 0,
};

describe('recordCheckIn', () => {
  it('scopes the participant lookup to tenant, organization, event and registered state', async () => {
    const deps = arranged();
    await recordCheckIn(deps, CTX, EVENT, checkIn);
    expect(deps.db.alumni_event_reservations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: RESERVATION,
          tenant_id: TENANT,
          organization_id: ORG,
          event_id: EVENT,
          state: 'registered',
        },
      }),
    );
  });

  it('checks in a reserved guest keyed by the guest id, scoped to the reservation', async () => {
    const deps = arranged();
    deps.db.alumni_event_guests.findFirst.mockResolvedValue({ id: GUEST });
    const view = await recordCheckIn(deps, CTX, EVENT, {
      ...checkIn,
      guest_id: GUEST,
    });
    expect(view.guest_id).toBe(GUEST);
    expect(deps.db.alumni_event_guests.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: GUEST,
          tenant_id: TENANT,
          organization_id: ORG,
          reservation_id: RESERVATION,
          state: 'reserved',
        },
      }),
    );
    expect(
      deps.db.alumni_event_check_ins.create.mock.calls[0][0].data
        .participant_key,
    ).toBe(GUEST);
  });

  it('refuses a guest who is not reserved', async () => {
    const deps = arranged();
    const refused = await rejection(
      recordCheckIn(deps, CTX, EVENT, { ...checkIn, guest_id: GUEST }),
    );
    expect(refused.code).toBe('ALUMNI.CHECKIN.PARTICIPANT_INVALID');
    expect(deps.db.alumni_event_check_ins.create).not.toHaveBeenCalled();
  });

  it('refuses a second check-in while valid evidence exists', async () => {
    const deps = arranged();
    deps.db.alumni_event_check_ins.findMany
      .mockResolvedValueOnce([{ id: 'ev-1', event_version: 1 }])
      .mockResolvedValueOnce([]);
    const refused = await rejection(recordCheckIn(deps, CTX, EVENT, checkIn));
    expect(refused.code).toBe('ALUMNI.CHECKIN.ALREADY_RECORDED');
    expect(refused.body.details).toMatchObject({ check_in_id: 'ev-1' });
  });

  it('allows a fresh check-in after the earlier evidence was voided by a correction', async () => {
    const deps = arranged();
    deps.db.alumni_event_check_ins.findMany
      .mockResolvedValueOnce([{ id: 'ev-1', event_version: 1 }])
      .mockResolvedValueOnce([{ corrects_id: 'ev-1' }]);
    const view = await recordCheckIn(deps, CTX, EVENT, checkIn);
    expect(view.kind).toBe('EVIDENCE');
  });

  it('replays an identical intent without writing and rejects a reused intent with a different body', async () => {
    const deps = arranged();
    const digest = intentDigest('checkin.record', {
      eventId: EVENT,
      body: checkIn,
    });
    const row = { id: 'ci-1', kind: 'EVIDENCE', request_digest: digest };
    deps.db.alumni_event_check_ins.findFirst.mockResolvedValue(row);
    const replay = await recordCheckIn(deps, CTX, EVENT, checkIn);
    expect(replay.check_in_id).toBe('ci-1');
    expect(deps.db.alumni_event_check_ins.create).not.toHaveBeenCalled();
    deps.db.alumni_event_check_ins.findFirst.mockResolvedValue({
      ...row,
      request_digest: 'other',
    });
    expect(
      (await rejection(recordCheckIn(deps, CTX, EVENT, checkIn))).status,
    ).toBe(409);
  });
});

describe('correctCheckIn', () => {
  const original = {
    id: 'ev-1',
    organization_id: ORG,
    event_id: EVENT,
    event_version: 1,
    reservation_id: RESERVATION,
    guest_id: null,
    participant_key: RESERVATION,
    timezone_calendar_version: 'gregory@iana-tzdata-2025b/Africa/Nairobi',
  };

  it('looks the original up inside tenant and scoped organizations; unknown is not found', async () => {
    const deps = fakeDeps();
    const missing = await rejection(
      correctCheckIn(deps, CTX, 'ev-1', { intent_id: INTENT_2, reason: 'x' }),
    );
    expect(missing.status).toBe(404);
    expect(deps.db.alumni_event_check_ins.findFirst).toHaveBeenLastCalledWith({
      where: {
        id: 'ev-1',
        tenant_id: TENANT,
        organization_id: { in: [ORG] },
        kind: 'EVIDENCE',
      },
    });
  });

  it('refuses to correct evidence twice', async () => {
    const deps = fakeDeps();
    deps.db.alumni_event_check_ins.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(original)
      .mockResolvedValueOnce({ id: 'corr-1' });
    const refused = await rejection(
      correctCheckIn(deps, CTX, 'ev-1', { intent_id: INTENT_2, reason: 'x' }),
    );
    expect(refused.code).toBe('ALUMNI.CHECKIN.ALREADY_CORRECTED');
    expect(deps.db.alumni_event_check_ins.create).not.toHaveBeenCalled();
  });

  it('replays an identical correction and rejects a conflicting one', async () => {
    const deps = fakeDeps();
    const body = { intent_id: INTENT_2, reason: 'x' };
    const digest = intentDigest('checkin.correct', { checkInId: 'ev-1', body });
    deps.db.alumni_event_check_ins.findFirst.mockResolvedValue({
      id: 'corr-1',
      kind: 'CORRECTION',
      request_digest: digest,
    });
    expect((await correctCheckIn(deps, CTX, 'ev-1', body)).check_in_id).toBe(
      'corr-1',
    );
    deps.db.alumni_event_check_ins.findFirst.mockResolvedValue({
      id: 'corr-1',
      request_digest: 'other',
    });
    expect(
      (await rejection(correctCheckIn(deps, CTX, 'ev-1', body))).status,
    ).toBe(409);
  });
});

describe('decideAttendance', () => {
  const evidenceRows = (deps: ReturnType<typeof fakeDeps>) =>
    deps.db.alumni_event_check_ins.findMany
      .mockResolvedValueOnce([{ id: 'ev-1', event_version: 1 }])
      .mockResolvedValueOnce([]);

  it('records ATTENDED citing the valid evidence and bumps the version', async () => {
    const deps = arranged();
    evidenceRows(deps);
    const row = await decideAttendance(deps, CTX, EVENT, decision);
    expect(row).toMatchObject({
      evidence_check_in_id: 'ev-1',
      version: 1,
      decided_by: CTX.actorUserId,
    });
  });

  it('refuses a cited evidence id that is not valid for the participant', async () => {
    const deps = arranged();
    evidenceRows(deps);
    const refused = await rejection(
      decideAttendance(deps, CTX, EVENT, {
        ...decision,
        evidence_check_in_id: 'nope',
      }),
    );
    expect(refused.code).toBe('ALUMNI.ATTENDANCE.REFUSED');
    expect(
      deps.db.alumni_event_attendance_decisions.create,
    ).not.toHaveBeenCalled();
  });

  it('refuses a stale expected version with the stale code', async () => {
    const deps = arranged();
    deps.db.alumni_event_attendance_decisions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version: 3 });
    const refused = await rejection(
      decideAttendance(deps, CTX, EVENT, decision),
    );
    expect(refused.code).toBe('ALUMNI.ATTENDANCE.VERSION_STALE');
  });

  it('NO_SHOW needs an ended event and no contradicting evidence; stores no evidence link', async () => {
    const early = arranged();
    const noShow = { ...decision, decision: 'NO_SHOW' as const };
    expect(
      (await rejection(decideAttendance(early, CTX, EVENT, noShow))).body
        .details,
    ).toMatchObject({
      reason: 'attendance_event_not_ended',
    });
    const ended = fakeDeps(
      undefined,
      {},
      [ORG],
      new Date('2027-01-01T00:00:00.000Z'),
    );
    ended.db.alumni_events.findFirst.mockResolvedValue(publishedEvent());
    ended.db.alumni_event_versions.findFirst.mockResolvedValue(
      publishedVersion(),
    );
    ended.db.alumni_event_reservations.findFirst.mockResolvedValue({
      id: RESERVATION,
    });
    const row = await decideAttendance(ended, CTX, EVENT, noShow);
    expect(row.evidence_check_in_id).toBeNull();
  });

  it('replays an identical decision and rejects a reused intent with another body', async () => {
    const deps = arranged();
    const digest = intentDigest('attendance.decide', {
      eventId: EVENT,
      body: decision,
    });
    deps.db.alumni_event_attendance_decisions.findFirst.mockResolvedValue({
      id: 'd-1',
      request_digest: digest,
    });
    expect(await decideAttendance(deps, CTX, EVENT, decision)).toMatchObject({
      id: 'd-1',
    });
    expect(
      deps.db.alumni_event_attendance_decisions.create,
    ).not.toHaveBeenCalled();
    deps.db.alumni_event_attendance_decisions.findFirst.mockResolvedValue({
      id: 'd-1',
      request_digest: 'other',
    });
    expect(
      (await rejection(decideAttendance(deps, CTX, EVENT, decision))).status,
    ).toBe(409);
  });
});
