import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { ConductCaseFactController } from './conduct-case-fact.controller';
import { ConductCaseFactService } from './conduct-case-fact.service';
import {
  ACTOR,
  conductWorld,
  INCIDENT,
  shapeUuid as uuid,
  TENANT,
} from './conduct-shape-db.spec-helper';

/** INV-CONTRACT-023: case-fact routes publish what their service returns. */
describe('INV-CONTRACT-023 case-fact responses match their published DTOs', () => {
  it('record, replay, a second version and the list', async () => {
    const service = new ConductCaseFactService(conductWorld().client());
    const fact = (n: number) => ({
      intent_id: uuid(n),
      fact_kind: 'protective_measure' as const,
      reason_code: 'safety_interim',
    });
    const first = await service.recordFact(TENANT, ACTOR, INCIDENT, fact(1));
    const replay = await service.recordFact(TENANT, ACTOR, INCIDENT, fact(1));
    const second = await service.recordFact(TENANT, ACTOR, INCIDENT, fact(2));
    const list = await service.listFacts(
      TENANT,
      ACTOR,
      INCIDENT,
      'protective_measure',
      50,
    );
    expect(second.fact_version).toBe(2);
    expect(Array.isArray(list)).toBe(true);
    expect(list).toHaveLength(2);
    expect([
      ...[first, replay, second].map((body) =>
        routeResponseMismatches(ConductCaseFactController, 'recordFact', body),
      ),
      ...list.map((item) =>
        routeResponseMismatches(ConductCaseFactController, 'listFacts', item),
      ),
    ]).toEqual([[], [], [], [], []]);
  });
});
