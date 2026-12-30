import {
  correctCheckIn,
  decideAttendance,
  recordCheckIn,
} from './alumni-checkin.helper';
import { AlumniEventOperationsController } from './alumni-event-operations.controller';
import { AlumniEventReservationsController } from './alumni-event-reservations.controller';
import {
  CTX,
  EVENT,
  INTENT,
  INTENT_2,
  ORG,
  RESERVATION,
  fakeDeps,
  publishedEvent,
  publishedVersion,
  rejection,
} from './alumni-event-model.spec-fixtures';

describe('FR-009 check-in evidence is separate from registration; attendance is a later decision', () => {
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

  it('the attend-by-registration shortcut route no longer exists', () => {
    const paths = [
      AlumniEventOperationsController,
      AlumniEventReservationsController,
    ].flatMap((ctl) =>
      Object.getOwnPropertyNames(ctl.prototype).map((name) =>
        Reflect.getMetadata(
          'path',
          (ctl.prototype as Record<string, unknown>)[name] as object,
        ),
      ),
    );
    expect(paths).not.toContain('registrations/:id/attend');
  });

  it('records evidence bound to the exact version, participant, operator and server time', async () => {
    const deps = arranged();
    const view = await recordCheckIn(deps, CTX, EVENT, {
      ...checkIn,
      device_ref: 'gate-1',
    });
    expect(view).toMatchObject({
      event_version: 1,
      reservation_id: RESERVATION,
      actor_id: CTX.actorUserId,
      kind: 'EVIDENCE',
    });
    expect(view.occurred_at.toISOString()).toBe('2026-12-01T09:00:00.000Z');
    expect(
      deps.db.alumni_event_attendance_decisions.create,
    ).not.toHaveBeenCalled();
  });

  it('denies a wrong event version and a participant who is not registered', async () => {
    const deps = arranged();
    expect(
      (
        await rejection(
          recordCheckIn(deps, CTX, EVENT, { ...checkIn, event_version: 2 }),
        )
      ).code,
    ).toBe('ALUMNI.CHECKIN.VERSION_MISMATCH');
    deps.db.alumni_event_reservations.findFirst.mockResolvedValue(null);
    expect(
      (await rejection(recordCheckIn(deps, CTX, EVENT, checkIn))).code,
    ).toBe('ALUMNI.CHECKIN.PARTICIPANT_INVALID');
  });

  it('a correction is appended and keeps the original evidence', async () => {
    const deps = fakeDeps();
    deps.db.alumni_event_check_ins.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'evidence-1',
        organization_id: ORG,
        event_id: EVENT,
        event_version: 1,
        reservation_id: RESERVATION,
        guest_id: null,
        participant_key: RESERVATION,
        timezone_calendar_version: 'gregory@iana-tzdata-2025b/Africa/Nairobi',
      })
      .mockResolvedValueOnce(null);
    const view = await correctCheckIn(deps, CTX, 'evidence-1', {
      intent_id: INTENT_2,
      reason: 'Wrong person',
    });
    expect(view).toMatchObject({
      kind: 'CORRECTION',
      corrects_id: 'evidence-1',
    });
    expect(deps.db.alumni_event_check_ins.update).not.toHaveBeenCalled();
    expect(deps.db.alumni_event_reservations.create).not.toHaveBeenCalled();
  });

  it('ATTENDED needs valid evidence; registration alone decides nothing', async () => {
    const deps = arranged();
    const refused = await rejection(
      decideAttendance(deps, CTX, EVENT, {
        intent_id: INTENT,
        reservation_id: RESERVATION,
        decision: 'ATTENDED',
        reason: 'seen',
        expected_version: 0,
      }),
    );
    expect(refused.code).toBe('ALUMNI.ATTENDANCE.REFUSED');
    expect(refused.body.details).toMatchObject({
      reason: 'attendance_evidence_required',
    });
  });
});
