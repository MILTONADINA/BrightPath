import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertIntentReplay,
  clampJourneyLimit,
  intentDigest,
  resolveJourneyScope,
  scopeWhere,
} from './asj-context.helper';
import { ASSET_JOURNEY_CAPABILITY_GRANTS } from '../../common/capabilities/asset-stock-journeys.capabilities';
import {
  ACTOR,
  SCHOOL,
  SCOPE,
  TENANT,
  makeFakePrisma,
} from './asj-test-fixtures.spec-helper';

describe('FR-015 scope predicates, durable intents, bounded lists and exact money', () => {
  it('denies every stage while no grant source exists (OWNER-GRANT-001)', async () => {
    expect(Object.keys(ASSET_JOURNEY_CAPABILITY_GRANTS)).toEqual([]);
    const prisma = makeFakePrisma();
    await expect(
      resolveJourneyScope(
        prisma as never,
        ACTOR,
        'asset.receipt.record',
        SCHOOL,
      ),
    ).rejects.toMatchObject({ status: 403 });
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });

  it('builds the explicit tenant and school predicate', () => {
    expect(scopeWhere(SCOPE)).toEqual({
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
  });

  it('bounds every list at 100 with a default of 25', () => {
    expect(clampJourneyLimit(undefined)).toBe(25);
    expect(clampJourneyLimit(1000)).toBe(100);
    expect(clampJourneyLimit(0)).toBe(25);
  });

  it('a stable intent digest ignores key order', () => {
    expect(intentDigest({ a: 1, b: 'x' })).toBe(intentDigest({ b: 'x', a: 1 }));
  });

  it('the same intent with a different request is a conflict, never a second effect', () => {
    expect(assertIntentReplay(null, 'x')).toBe(false);
    expect(assertIntentReplay({ request_digest: 'x' }, 'x')).toBe(true);
    expect(() => assertIntentReplay({ request_digest: 'x' }, 'y')).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_INTENT_CONFLICT }),
    );
  });
});
