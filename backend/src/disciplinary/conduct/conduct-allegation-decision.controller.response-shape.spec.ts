import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { ConductAllegationDecisionController } from './conduct-allegation-decision.controller';
import { ConductAllegationDecisionService } from './conduct-allegation-decision.service';
import { ConductPolicyVersionService } from './conduct-policy-version.service';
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

/** INV-CONTRACT-023: the allegation decision publishes what its service returns. */
const HEARING = uuid(1);
const ALLEGATION = uuid(2);

describe('INV-CONTRACT-023 allegation decision response matches its published DTO', () => {
  it('first decision and its replay', async () => {
    const db = conductWorld();
    db.seed('disciplinary_hearings', {
      id: HEARING,
      tenant_id: TENANT,
      incident_id: INCIDENT,
      is_final: false,
    });
    db.seed('conduct_allegations', {
      id: ALLEGATION,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      behavior_incident_id: INCIDENT,
    });
    seedConductPolicy(db);
    seedClearConflictCheck(db, ACTOR, 'decision_maker');
    const prisma = db.client();
    const service = new ConductAllegationDecisionService(
      prisma,
      new ConductPolicyVersionService(prisma),
    );
    const dto = {
      intent_id: uuid(3),
      allegation_id: ALLEGATION,
      decision: 'substantiated' as const,
      reasons: 'Two witnesses agree',
      proof_standard_met: true,
    };
    const first = await service.record(TENANT, ACTOR, HEARING, dto);
    const replay = await service.record(TENANT, ACTOR, HEARING, dto);
    expect(replay).toEqual({ id: first.id, replayed: true });
    expect(
      [first, replay].map((body) =>
        routeResponseMismatches(
          ConductAllegationDecisionController,
          'recordAllegationDecision',
          body,
        ),
      ),
    ).toEqual([[], []]);
  });
});
