import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { ConductAllegationReadController } from './conduct-allegation-read.controller';
import { ConductAllegationReadService } from './conduct-allegation-read.service';
import { CONDUCT_PARTITIONS } from './conduct-disclosure.policy';
import {
  ACTOR,
  conductWorld,
  INCIDENT,
  SCHOOL,
  shapeUuid as uuid,
  STUDENT,
  TENANT,
} from './conduct-shape-db.spec-helper';

/** INV-CONTRACT-023: the allegation read publishes what its service returns. */
const ALLEGATION = uuid(1);

describe('INV-CONTRACT-023 allegation read response matches its published DTO', () => {
  it('no grant (minimum view) and every partition granted', async () => {
    const db = conductWorld();
    db.seed('conduct_allegations', {
      id: ALLEGATION,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      student_id: STUDENT,
      behavior_incident_id: INCIDENT,
      learner_status: 'allegation',
      narrative: 'Pushed a peer',
      reporter_user_id: uuid(2),
    });
    const service = new ConductAllegationReadService(db.client());
    const minimum = await service.readAllegation(TENANT, ACTOR, ALLEGATION);
    for (const partition of CONDUCT_PARTITIONS) {
      db.seed('conduct_purpose_grants', {
        tenant_id: TENANT,
        principal_id: ACTOR,
        organization_id: SCHOOL,
        partition,
        expires_at: null,
      });
    }
    const full = await service.readAllegation(TENANT, ACTOR, ALLEGATION);
    expect(minimum.granted_partitions).toEqual([]);
    expect(full.view).toHaveProperty('safeguardingNote', null);
    expect(
      [minimum, full].map((body) =>
        routeResponseMismatches(
          ConductAllegationReadController,
          'readAllegation',
          body,
        ),
      ),
    ).toEqual([[], []]);
  });
});
