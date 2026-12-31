import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  FINANCE_COLLECTION_CAPABILITY_KEY,
  FinanceCollectionCapabilityGuard,
} from './finance-collection-capability.guard';
import { FinanceFeePolicyController } from '../finance/finance-fee-policy.controller';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const SCHOOL_A = '33333333-3333-4333-8333-333333333333';
const SCHOOL_B = '44444444-4444-4444-8444-444444444444';

type Held = Record<string, string[]>;

function capabilityService(held: Held) {
  return {
    organizationsWith: jest.fn(
      async (_t: string, _a: string, id: string) => held[id] ?? [],
    ),
    organizationsWithApproval: jest.fn(async () => []),
  };
}

function ctx(req: {
  user: { sub: string; tenant_id: string };
  organizationScope?: unknown;
}) {
  return {
    getHandler: () => FinanceFeePolicyController.prototype.listFeePolicies,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => req }),
  } as never as ExecutionContext;
}

function guardFor(declared: unknown, held: Held) {
  const reflector = { getAllAndOverride: () => declared } as never as Reflector;
  return new FinanceCollectionCapabilityGuard(
    reflector,
    capabilityService(held) as never,
  );
}

const ANY_OF = { anyOf: ['finance.fee.draft', 'finance.fee.publish'] };

describe('BP-FEE-POLICY-PUBLISH-001 O-19-1: the approver may read the draft it publishes, never edit it', () => {
  it('refuses an unavailable grant reader explicitly', async () => {
    const guard = new FinanceCollectionCapabilityGuard(
      { getAllAndOverride: () => ANY_OF } as never,
      undefined as never,
    );
    await expect(
      guard.canActivate(ctx({ user: { sub: ACTOR, tenant_id: TENANT } })),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('a publish-only holder (the approver) is admitted to a draft read, scoped to its publish schools', async () => {
    const req = { user: { sub: ACTOR, tenant_id: TENANT } } as {
      user: { sub: string; tenant_id: string };
      organizationScope?: unknown;
    };
    await expect(
      guardFor(ANY_OF, { 'finance.fee.publish': [SCHOOL_B] }).canActivate(
        ctx(req),
      ),
    ).resolves.toBe(true);
    expect(req.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [SCHOOL_B],
    });
  });

  it('the read scope is the union of the schools where either capability is held, without duplicates', async () => {
    const req = { user: { sub: ACTOR, tenant_id: TENANT } } as {
      user: { sub: string; tenant_id: string };
      organizationScope?: unknown;
    };
    await guardFor(ANY_OF, {
      'finance.fee.draft': [SCHOOL_A],
      'finance.fee.publish': [SCHOOL_A, SCHOOL_B],
    }).canActivate(ctx(req));
    expect(req.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [SCHOOL_A, SCHOOL_B],
    });
  });

  it('a caller holding neither capability is refused', async () => {
    await expect(
      guardFor(ANY_OF, { 'finance.invoice.issue': [SCHOOL_A] }).canActivate(
        ctx({ user: { sub: ACTOR, tenant_id: TENANT } }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('an empty any-of list admits nothing', async () => {
    await expect(
      guardFor({ anyOf: [] }, { 'finance.fee.draft': [SCHOOL_A] }).canActivate(
        ctx({ user: { sub: ACTOR, tenant_id: TENANT } }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('only the two draft reads admit the publish capability; create, edit and publish keep their single capability', () => {
    const reflector = new Reflector();
    const declared = (name: keyof FinanceFeePolicyController) =>
      reflector.get(
        FINANCE_COLLECTION_CAPABILITY_KEY,
        FinanceFeePolicyController.prototype[name],
      );
    const proto = FinanceFeePolicyController.prototype;
    const handlers = Object.getOwnPropertyNames(proto).filter(
      (n) => n !== 'constructor',
    );
    const anyOfHandlers = handlers.filter((n) => {
      const d = declared(n as keyof FinanceFeePolicyController);
      return typeof d === 'object' && d !== null && 'anyOf' in d;
    });
    expect(anyOfHandlers).toHaveLength(2);
    for (const n of anyOfHandlers)
      expect(declared(n as keyof FinanceFeePolicyController)).toEqual(ANY_OF);
    const single = handlers
      .filter((n) => !anyOfHandlers.includes(n))
      .map((n) => declared(n as keyof FinanceFeePolicyController));
    expect(single.filter((d) => d === 'finance.fee.draft')).toHaveLength(2);
    expect(single.filter((d) => d === 'finance.fee.publish')).toHaveLength(1);
  });
});
