import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertIntentReplay,
  clampJourneyLimit,
  intentDigest,
  resolveJourneyScope,
  scopeWhere,
} from './asj-context.helper';
jest.mock('../../auth/role-grants/school-capability-holding.helper', () => ({
  ...jest.requireActual(
    '../../auth/role-grants/school-capability-holding.helper',
  ),
  holdsCapability: jest.fn(),
}));
import { holdsCapability } from '../../auth/role-grants/school-capability-holding.helper';
import {
  ACTOR,
  SCHOOL,
  SCOPE,
  TENANT,
  makeFakePrisma,
} from './asj-test-fixtures.spec-helper';

describe('FR-015 scope predicates, durable intents, bounded lists and exact money', () => {
  it('denies a stage to a caller with no stored grant of it', async () => {
    (holdsCapability as jest.Mock).mockResolvedValue(false);
    const prisma = makeFakePrisma();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    await expect(
      resolveJourneyScope(
        prisma as never,
        ACTOR,
        'asset.receipt.record',
        SCHOOL,
      ),
    ).rejects.toMatchObject({ status: 404 });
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
