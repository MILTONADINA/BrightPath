import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { ConductConflictCheckController } from './conduct-conflict-check.controller';
import { ConductConflictCheckService } from './conduct-conflict-check.service';
import {
  ACTOR,
  conductWorld,
  INCIDENT,
  SCHOOL,
  shapeUuid as uuid,
  TENANT,
} from './conduct-shape-db.spec-helper';

/** INV-CONTRACT-023: the conflict check publishes what its service returns. */
describe('INV-CONTRACT-023 conflict-check response matches its published DTO', () => {
  it('first check and its replay', async () => {
    const db = conductWorld();
    db.seed('profiles', {
      id: uuid(1),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      status: 'active',
    });
    const service = new ConductConflictCheckService(db.client());
    const dto = {
      incident_id: INCIDENT,
      person_user_id: uuid(1),
      role: 'investigator' as const,
      conflict_declared: false,
      intent_id: uuid(2),
    };
    const first = await service.record(TENANT, ACTOR, dto);
    const replay = await service.record(TENANT, ACTOR, dto);
    expect(replay).toEqual({ id: first.id, replayed: true });
    expect(
      [first, replay].map((body) =>
        routeResponseMismatches(ConductConflictCheckController, 'record', body),
      ),
    ).toEqual([[], []]);
  });
});
