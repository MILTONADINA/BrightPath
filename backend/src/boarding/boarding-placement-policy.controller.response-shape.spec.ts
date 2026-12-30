import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TENANT_WIDE_BOARDING_SCOPE } from './boarding-organization-scope.helper';
import { configurePlacementPolicy } from './boarding-placement-policy.helper';
import { BoardingPlacementPolicyController } from './boarding-placement-policy.controller';
import {
  forEachRowMode,
  schemaPrismaFake,
  shapeUuid,
  SHAPE_ORG,
  SHAPE_TENANT,
  type RowMode,
} from './schema-row-prisma.spec-helper';

/** INV-CONTRACT-023: placement-policy configure returns the version row it records. */
async function configureScenario(mode: RowMode): Promise<string[]> {
  const fake = schemaPrismaFake(mode);
  const input = {
    intent_id: shapeUuid('placement-policy-intent'),
    inclusive_placement_review: true,
    safeguarding_review_required: false,
  };
  const configure = () =>
    configurePlacementPolicy(
      fake.client,
      SHAPE_TENANT,
      SHAPE_ORG,
      shapeUuid('actor'),
      input,
      TENANT_WIDE_BOARDING_SCOPE,
    );
  fake.queue('boarding_placement_policy_versions.findFirst', null, null);
  const first = await configure();
  fake.queue(
    'boarding_placement_policy_versions.findFirst',
    () => fake.created.boarding_placement_policy_versions[0],
  );
  const replay = await configure();
  expect(fake.created.boarding_placement_policy_versions).toHaveLength(1);
  return [first, replay].flatMap((body) =>
    routeResponseMismatches(
      BoardingPlacementPolicyController,
      'configurePolicy',
      body,
    ),
  );
}

describe('INV-CONTRACT-023 boarding placement-policy response matches its published DTO', () => {
  it('configurePolicy: first version and replay', async () => {
    expect(await forEachRowMode(configureScenario)).toEqual([]);
  });
});
