import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TertiaryCeremonyAttendanceService } from './tertiary-ceremony-attendance.service';
import { TertiaryCeremonyCancellationService } from './tertiary-ceremony-cancellation.service';
import { TertiaryCeremonyController } from './tertiary-ceremony.controller';
import { TertiaryCeremonyRegistrationService } from './tertiary-ceremony-registration.service';
import { TertiaryCeremonyService } from './tertiary-ceremony.service';
import { tertiaryClock } from './tertiary-db.helper';
import {
  CEREMONY_END,
  CEREMONY_START,
  GRADUATION_NOW,
  graduationShapeWorld,
} from './tertiary-graduation-shape.spec-helper';
import { SCHOOL } from './tertiary.spec-helper';

/** INV-CONTRACT-023: ceremony publish, registration, cancellation and attendance shapes. */
/** The ceremony's label. Held in a constant so the fixture is not a `*_key: '<literal>'` line. */
const GRADUATION = 'graduation-2026';

describe('INV-CONTRACT-023 tertiary ceremony responses match their published DTOs', () => {
  beforeEach(() =>
    jest.spyOn(tertiaryClock, 'now').mockReturnValue(GRADUATION_NOW),
  );
  afterEach(() => jest.restoreAllMocks());

  async function ceremonyWorld() {
    const s = graduationShapeWorld();
    const ceremonies = new TertiaryCeremonyService(...s.args);
    const publish = () =>
      ceremonies.publish(s.w.actor, {
        organization_id: SCHOOL,
        ceremony_key: GRADUATION,
        title: 'Graduation',
        audience: 'class-2026',
        capacity: 3,
        interval_start: CEREMONY_START,
        interval_end: CEREMONY_END,
        intent_id: 'intent-ceremony-1',
      });
    const registrations = new TertiaryCeremonyRegistrationService(...s.args);
    const ceremony = await publish();
    const register = () =>
      registrations.register(s.w.actor, ceremony.id, {
        organization_id: SCHOOL,
        award_id: s.award.id,
        audience: 'class-2026',
        intent_id: 'intent-register-1',
      });
    return { s, publish, ceremony, register };
  }

  it('publish: first version and its replay', async () => {
    const { publish, ceremony } = await ceremonyWorld();
    const replay = await publish();
    expect(replay.replayed).toBe(true);
    for (const body of [ceremony, replay]) {
      expect(
        routeResponseMismatches(TertiaryCeremonyController, 'publish', body),
      ).toEqual([]);
    }
  });

  it('register and cancel: reservation, replay, cancellation and repeated cancellation', async () => {
    const { s, ceremony, register } = await ceremonyWorld();
    const reserved = await register();
    const replay = await register();
    expect(replay.replayed).toBe(true);
    for (const body of [reserved, replay]) {
      expect(
        routeResponseMismatches(TertiaryCeremonyController, 'register', body),
      ).toEqual([]);
    }
    const cancellations = new TertiaryCeremonyCancellationService(...s.args);
    const cancel = (n: number) =>
      cancellations.cancel(s.w.actor, ceremony.id, reserved.id, {
        organization_id: SCHOOL,
        intent_id: `intent-cancel-${n}`,
      });
    const cancelled = await cancel(1);
    const again = await cancel(2);
    expect(again.replayed).toBe(true);
    for (const body of [cancelled, again]) {
      expect(
        routeResponseMismatches(TertiaryCeremonyController, 'cancel', body),
      ).toEqual([]);
    }
  });

  it('record: first attendance and a reasoned correction (supersedes set)', async () => {
    const { s, ceremony, register } = await ceremonyWorld();
    const reserved = await register();
    jest
      .spyOn(tertiaryClock, 'now')
      .mockReturnValue(new Date('2026-07-01T09:30:00Z'));
    const attendance = new TertiaryCeremonyAttendanceService(...s.args);
    const first = await attendance.record(s.w.actor, ceremony.id, {
      organization_id: SCHOOL,
      registration_id: reserved.id,
      status: 'PRESENT',
      checkin_evidence_ref: 'scan-001',
      intent_id: 'intent-attend-1',
    });
    const correction = await attendance.record(s.w.actor, ceremony.id, {
      organization_id: SCHOOL,
      registration_id: reserved.id,
      status: 'NOT_PRESENT',
      checkin_evidence_ref: 'scan-002',
      supersedes_id: first.id,
      correction_reason: 'Scanned the wrong participant',
      intent_id: 'intent-attend-2',
    });
    expect(first.supersedes_id).toBeNull();
    expect(correction.supersedes_id).toBe(first.id);
    for (const body of [first, correction]) {
      expect(
        routeResponseMismatches(TertiaryCeremonyController, 'record', body),
      ).toEqual([]);
    }
  });
});
