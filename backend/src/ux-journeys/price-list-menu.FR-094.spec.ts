/**
 * Feature 36 FR-032 / feature 30 FR-094: the price list menu entry is answered
 * only to an operator the signed roster names for one of its two duties, and
 * who holds a live stored grant. It is presentation: the routes decide.
 */
import { platformScopeOperations } from './platform-operator-operations.helper';
import type {
  OperatorScreenAdmission,
  OperatorScreenCapability,
} from './operator-screen-admission';
import { stagingOperatorPublication } from './staging-operator-publication.helper';
import {
  grantStoreFake,
  OPERATOR,
  seedOperator,
} from '../auth/role-grants/role-grants.spec-helper';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';

const ENTRY = 'platform.pricing.version.list';

const named = (...duties: string[]): OperatorScreenAdmission => ({
  wouldAdmit: (_person: string, capability: OperatorScreenCapability) =>
    Promise.resolve(duties.includes(capability)),
});

async function answered(screens?: OperatorScreenAdmission) {
  const db = grantStoreFake();
  seedOperator(db);
  return platformScopeOperations(
    asPrisma(db),
    { principalId: OPERATOR, published: new Set([ENTRY]) },
    screens,
  );
}

describe('FR-094 price list menu entry', () => {
  it.each(['saas.catalog.manage', 'saas.catalog.approve'])(
    'is answered to an operator rostered for %s',
    async (duty) => {
      expect([...(await answered(named(duty)))]).toEqual([ENTRY]);
    },
  );

  it('is not answered to an operator the roster does not name for it', async () => {
    expect((await answered(named('ops.signal_inventory.draft'))).size).toBe(0);
    expect((await answered()).size).toBe(0);
  });

  it('is published by a staging stack and by no release runtime', async () => {
    const ids = async () =>
      (await stagingOperatorPublication({})).map((row) => row.operationId);
    expect(await ids()).toContain(ENTRY);
    const production = jest.replaceProperty(
      process.env,
      'NODE_ENV',
      'production',
    );
    try {
      expect(await ids()).not.toContain(ENTRY);
    } finally {
      production.restore();
    }
  });
});
