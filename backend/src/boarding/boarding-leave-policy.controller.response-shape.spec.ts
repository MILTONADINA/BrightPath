import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { configureLeavePolicy } from './boarding-leave-policy-publish.helper';
import { BoardingLeavePolicyController } from './boarding-leave-policy.controller';
import { TENANT_WIDE_BOARDING_SCOPE } from './boarding-organization-scope.helper';
import {
  forEachRowMode,
  schemaPrismaFake,
  shapeUuid,
  SHAPE_ORG,
  SHAPE_TENANT,
  type RowMode,
} from './schema-row-prisma.spec-helper';

/** INV-CONTRACT-023: leave-policy publish returns the version row it publishes. */
async function publishScenario(mode: RowMode): Promise<string[]> {
  const fake = schemaPrismaFake(mode);
  const input = {
    intent_id: shapeUuid('leave-policy-intent'),
    policy_reference: 'LEAVE-2026-01',
  };
  const publish = () =>
    configureLeavePolicy(
      fake.client,
      SHAPE_TENANT,
      SHAPE_ORG,
      shapeUuid('actor'),
      input,
      TENANT_WIDE_BOARDING_SCOPE,
    );
  fake.queue('boarding_leave_policy_versions.findFirst', null, null);
  const first = await publish();
  fake.queue(
    'boarding_leave_policy_versions.findFirst',
    () => fake.created.boarding_leave_policy_versions[0],
  );
  const replay = await publish();
  expect(fake.created.boarding_leave_policy_versions).toHaveLength(1);
  return [first, replay].flatMap((body) =>
    routeResponseMismatches(
      BoardingLeavePolicyController,
      'publishLeavePolicy',
      body,
    ),
  );
}

describe('INV-CONTRACT-023 boarding leave-policy response matches its published DTO', () => {
  it('publishLeavePolicy: first version and replay', async () => {
    expect(await forEachRowMode(publishScenario)).toEqual([]);
  });
});
