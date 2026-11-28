import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { ConductInvestigationController } from './conduct-investigation.controller';
import { ConductInvestigationService } from './conduct-investigation.service';
import {
  ACTOR,
  conductWorld,
  INCIDENT,
  SCHOOL,
  seedClearConflictCheck,
  seedConductPolicy,
  shapeUuid as uuid,
  TENANT,
} from './conduct-shape-db.spec-helper';

/** INV-CONTRACT-023: the investigator assignment publishes what its service returns. */
const INVESTIGATOR = uuid(1);

describe('INV-CONTRACT-023 investigation response matches its published DTO', () => {
  it('first assignment and its replay', async () => {
    const db = conductWorld();
    db.seed('profiles', {
      id: INVESTIGATOR,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      status: 'active',
    });
    db.seed('conduct_allegations', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      behavior_incident_id: INCIDENT,
      triage_status: 'screened',
    });
    seedConductPolicy(db);
    seedClearConflictCheck(db, INVESTIGATOR, 'investigator');
    const service = new ConductInvestigationService(db.client());
    const dto = { intent_id: uuid(2), investigator_user_id: INVESTIGATOR };
    const first = await service.assign(TENANT, ACTOR, INCIDENT, dto);
    const replay = await service.assign(TENANT, ACTOR, INCIDENT, dto);
    expect(replay).toEqual({ id: first.id, replayed: true });
    expect(
      [first, replay].map((body) =>
        routeResponseMismatches(ConductInvestigationController, 'assign', body),
      ),
    ).toEqual([[], []]);
  });
});
