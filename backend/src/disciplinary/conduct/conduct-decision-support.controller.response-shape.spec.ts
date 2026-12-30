import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { ConductDecisionSupportController } from './conduct-decision-support.controller';
import { ConductDecisionSupportService } from './conduct-decision-support.service';
import {
  ACTOR,
  conductWorld,
  INCIDENT,
  TENANT,
} from './conduct-shape-db.spec-helper';

/** INV-CONTRACT-023: the decision-support route publishes what `buildDecisionSupportProposal` returns. */
describe('INV-CONTRACT-023 decision-support response matches its published DTO', () => {
  it('propose: an explainable proposal for an incident in the actor school', async () => {
    const db = conductWorld();
    const service = new ConductDecisionSupportService(db.client());
    const proposal = await service.propose(TENANT, ACTOR, INCIDENT, {
      explanation: 'Two earlier allegations of the same type this term',
      source_fields: ['prior_allegation_count', 'incident_type'],
    });
    expect([proposal.decides, proposal.recommendedEffect]).toEqual([
      false,
      null,
    ]);
    expect(
      routeResponseMismatches(
        ConductDecisionSupportController,
        'propose',
        proposal,
      ),
    ).toEqual([]);
  });
});
