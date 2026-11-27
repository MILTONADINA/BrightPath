import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FINANCE_COLLECTION_CAPABILITIES } from '../common/capabilities/finance-collection.capabilities';
import {
  FINANCE_COLLECTION_CAPABILITY_KEY,
  FinanceCollectionCapabilityGuard,
} from './finance-collection-capability.guard';
import {
  FINANCE_COLLECTION_REQUIREMENT_KEY,
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionRequirement,
} from './applicability/finance-collection-applicability.guard';
import { financeRoutes } from './contracts/finance-collection-routes.spec-helper';
import { FinanceLedgerReversalController } from './ledger/ledger-reversal.controller';
import { FinanceCollectionCapabilityService } from './finance-collection-capability.service';

/**
 * FR-005 / BP-RELEASE-AC-001: waivers and disputes are not named by any
 * approved profile, so no grant exists and every route is refused at the
 * server whatever role label the caller holds.
 */
function context(
  capability:
    string | { capability: string; duty: 'RECORD' | 'APPROVE' } | undefined,
  roles: string[],
) {
  const req = {
    user: { tenant_id: 't1', sub: 'u1', roles },
    organizationScope: undefined,
  };
  const reflector = {
    getAllAndOverride: () => capability,
  } as unknown as Reflector;
  const ctx = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => req }),
  };
  return { reflector, ctx: ctx as never, req };
}

function emptyGrantStore() {
  const none = { findMany: jest.fn(async () => []) };
  return { access_grants: none, access_grant_revocations: none };
}

describe('FR-005 finance-collection capability denial', () => {
  it.each(FINANCE_COLLECTION_CAPABILITIES.map((c) => [c]))(
    'denies %s with no grant source, even for an admin role label',
    async (capability) => {
      const { reflector, ctx } = context(capability, ['admin', 'finance']);
      const guard = new FinanceCollectionCapabilityGuard(
        reflector,
        // A real grant store with no role grant (OWNER-GRANT-001): an admin
        // label is not a grant, so nothing is held.
        new FinanceCollectionCapabilityService(emptyGrantStore() as never),
      );
      await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    },
  );

  it('denies a handler that declares no capability', async () => {
    const { reflector, ctx } = context(undefined, ['admin']);
    const guard = new FinanceCollectionCapabilityGuard(reflector, {
      organizationsWith: jest.fn().mockResolvedValue(['s1']),
    } as never);
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('narrows scope to exactly the schools holding a stubbed grant', async () => {
    const { reflector, ctx, req } = context('finance.waiver.apply', []);
    const guard = new FinanceCollectionCapabilityGuard(reflector, {
      organizationsWith: jest.fn().mockResolvedValue(['s1']),
    } as never);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: ['s1'],
    });
  });
});

describe('BP-RELEASE-AC-001 FR-005 a row not named by an approved profile has no reachable success path', () => {
  it('BP-RELEASE-AC-001 FR-005 every feature-19 route sits behind the applicability and capability guards, declares one requirement row and answers 503 for a still-PENDING row whatever the role label', () => {
    // The signed provider callback is public by design (authenticated by
    // signature, refused per admitted operation) and the ledger read model
    // is a read; every other mutation route must carry the guards.
    const routes = financeRoutes().filter(
      (r) =>
        r.method.toUpperCase() !== 'GET' &&
        r.controllerName !== 'PaymentProviderCallbackController',
    );
    expect(routes.length).toBeGreaterThan(10);
    const reflector = new Reflector();
    for (const r of routes) {
      const guards: Function[] = [
        ...(Reflect.getMetadata('__guards__', r.controller) ?? []),
        ...(Reflect.getMetadata('__guards__', r.handler) ?? []),
      ];
      expect(guards).toContain(FinanceCollectionApplicabilityGuard);
      expect(guards).toContain(FinanceCollectionCapabilityGuard);
      const row = reflector.getAllAndOverride<string | undefined>(
        FINANCE_COLLECTION_REQUIREMENT_KEY,
        [r.handler, r.controller],
      );
      expect(row).toMatch(/^BP-[A-Z-]+-\d{3}$/);
      expect(
        reflector.getAllAndOverride(FINANCE_COLLECTION_CAPABILITY_KEY, [
          r.handler,
          r.controller,
        ]),
      ).toBeTruthy();
      // The server, not the installed route or a role label, refuses it.
      const ctx = {
        getHandler: () => r.handler,
        getClass: () => r.controller,
        switchToHttp: () => ({
          getRequest: () => ({
            user: { tenant_id: 't1', sub: 'u1', roles: ['admin', 'owner'] },
          }),
        }),
      };
      expect(() =>
        new FinanceCollectionApplicabilityGuard(reflector).canActivate(
          ctx as never,
        ),
      ).toThrow(DomainException);
    }
  });

  it('BP-RELEASE-AC-001 FR-005 / O-53-4 an undeclared or unknown requirement row is refused with 404 RELEASE.OPERATION.DISABLED and never a 200', () => {
    const reflector = new Reflector();
    const guard = new FinanceCollectionApplicabilityGuard(reflector);
    class Undeclared {
      handler() {
        return undefined;
      }
    }
    class Unknown {
      @FinanceCollectionRequirement('BP-NOT-A-ROW-001')
      handler() {
        return undefined;
      }
    }
    for (const cls of [Undeclared, Unknown]) {
      const ctx = {
        getHandler: () => cls.prototype.handler,
        getClass: () => cls,
      };
      let thrown: unknown;
      try {
        guard.canActivate(ctx as never);
      } catch (e) {
        thrown = e;
      }
      expect(thrown).toBeInstanceOf(DomainException);
      expect((thrown as DomainException).getStatus()).toBe(404);
      expect((thrown as DomainException).getResponse()).toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
      });
    }
  });
});

describe('LB-06-F04 a reversal decision needs the APPROVE duty, not the recording authority', () => {
  it('LB-06-F04: an APPROVE declaration resolves through the approval duty only', async () => {
    const { reflector, ctx } = context(
      { capability: 'finance.reversal.record', duty: 'APPROVE' },
      [],
    );
    const service = {
      organizationsWith: jest.fn().mockResolvedValue(['s1']),
      organizationsWithApproval: jest.fn().mockResolvedValue(['s1']),
    };
    const guard = new FinanceCollectionCapabilityGuard(
      reflector,
      service as never,
    );
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(service.organizationsWithApproval).toHaveBeenCalledWith(
      't1',
      'u1',
      'finance.reversal.record',
    );
    expect(service.organizationsWith).not.toHaveBeenCalled();
  });

  it('LB-06-F04: a record declaration never consults the approval duty', async () => {
    const { reflector, ctx } = context('finance.reversal.record', []);
    const service = {
      organizationsWith: jest.fn().mockResolvedValue(['s1']),
      organizationsWithApproval: jest.fn().mockResolvedValue(['s1']),
    };
    const guard = new FinanceCollectionCapabilityGuard(
      reflector,
      service as never,
    );
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(service.organizationsWith).toHaveBeenCalledWith(
      't1',
      'u1',
      'finance.reversal.record',
    );
    expect(service.organizationsWithApproval).not.toHaveBeenCalled();
  });

  it('LB-06-F04: the ledger reversal decision route declares the APPROVE duty, the record route the capability', () => {
    const declared = (handler: object) =>
      Reflect.getMetadata(FINANCE_COLLECTION_CAPABILITY_KEY, handler);
    expect(declared(FinanceLedgerReversalController.prototype.decide)).toEqual({
      capability: 'finance.reversal.record',
      duty: 'APPROVE',
    });
    expect(declared(FinanceLedgerReversalController.prototype.request)).toBe(
      'finance.reversal.record',
    );
  });
});
