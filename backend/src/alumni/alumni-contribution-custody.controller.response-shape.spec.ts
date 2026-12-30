import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { correctInKindAcceptance } from './alumni-contribution-correction.helper';
import { AlumniContributionCustodyController } from './alumni-contribution-custody.controller';
import {
  ALUMNUS,
  CTX,
  CURRENT,
  RELATIONSHIP,
  SCHOOL,
  TENANT,
  contributionWorld as world,
} from './alumni-contribution-shape.spec-helper';
import { shapeAudit } from './alumni-shape.spec-helper';

/** INV-CONTRACT-023: an in-kind correction publishes the view correctInKindAcceptance returns. */
describe('INV-CONTRACT-023 alumni contribution custody responses match their published DTOs', () => {
  it('correct: first write and replay are the correction view', async () => {
    const db = world();
    const family = db.seed('alumni_contribution_families', {
      tenant_id: TENANT,
      alumni_id: ALUMNUS,
      leaf_organization_id: SCHOOL,
      family: 'in_kind',
      state: 'ACCEPTED',
    });
    db.seed('in_kind_acceptance_versions', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      contribution_family_id: family.id,
      version_no: 1,
      valuation_policy_version_id: '88888888-8888-4888-8888-888888888888',
      intent_id: 'accept-intent',
    });
    const deps = {
      prisma: db.prisma,
      audit: shapeAudit(),
      ports: { relationshipFacts: CURRENT },
    };
    const body = {
      intent_id: 'correct-intent',
      relationship_version_id: RELATIONSHIP,
      reason: 'Only part of the delivery arrived',
      custody_outcome: 'partially_received' as const,
    };
    const id = family.id as string;
    const corrected = await correctInKindAcceptance(deps, CTX, id, body);
    const replayed = await correctInKindAcceptance(deps, CTX, id, body);
    expect(corrected.corrects_version).toBe(1);
    expect(replayed).toEqual(corrected);
    for (const value of [corrected, replayed]) {
      expect(
        routeResponseMismatches(
          AlumniContributionCustodyController,
          'correct',
          value,
        ),
      ).toEqual([]);
    }
  });
});
