import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { ConductIntakeController } from './conduct-intake.controller';
import { ConductIntakeService } from './conduct-intake.service';
import {
  ACTOR,
  conductWorld,
  shapeUuid as uuid,
  STUDENT,
  TENANT,
} from './conduct-shape-db.spec-helper';

/** INV-CONTRACT-023: the intake route publishes what its service returns. */
const intake = (n: number, immediate_danger: boolean) => ({
  intent_id: uuid(n),
  student_id: STUDENT,
  incident_type: 'fighting',
  severity: 'major',
  narrative: 'Learner pushed a peer during the break.',
  occurred_at: '2026-11-09T13:15:00+02:00',
  reported_at: '2026-11-09T15:00:00Z',
  school_time_zone: 'Africa/Nairobi',
  vocabulary_version: 'vocab-2026.1',
  policy_version: 'conduct-policy-7',
  reporter_contact_permitted: true,
  immediate_danger,
});

describe('INV-CONTRACT-023 conduct intake response matches its published DTO', () => {
  it('routine and emergency intake, first write and replay', async () => {
    const db = conductWorld();
    const service = new ConductIntakeService(db.client());
    const routine = await service.recordAllegation(
      TENANT,
      ACTOR,
      intake(1, false),
    );
    const replay = await service.recordAllegation(
      TENANT,
      ACTOR,
      intake(1, false),
    );
    const urgent = await service.recordAllegation(
      TENANT,
      ACTOR,
      intake(2, true),
    );
    expect(replay.replayed).toBe(true);
    expect(urgent.manual_response_required).toBe(true);
    expect(
      [routine, replay, urgent].map((body) =>
        routeResponseMismatches(
          ConductIntakeController,
          'recordAllegation',
          body,
        ),
      ),
    ).toEqual([[], [], []]);
  });
});
