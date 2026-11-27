// INV-VERIFY-024-TOPOLOGY: Verifies every prototype route binding is excluded from the OpenAPI route registration.
import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { readFileSync } from 'fs';
import { join } from 'path';
import { DomainException } from '../../common/errors/domain.exception';
import { ReleaseOperationGuard } from './release-operation.guard';
import { CATALOGUE_OPERATION_KEY } from './release-operation.decorator';
import { feature93Metrics } from './release-operation-metrics.helper';
import {
  PROTOTYPE_ROUTE_INVENTORY,
  uninventoriedPrototypes,
} from './release-route-inventory';
import { EntitlementsSubscriptionController } from '../../entitlements/entitlements-subscription.controller';

function contextFor(
  handler: (...args: unknown[]) => unknown,
): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => EntitlementsSubscriptionController,
    switchToHttp: () => ({
      getRequest: () => ({ user: { tenant_id: 't-1' } }),
    }),
  } as unknown as ExecutionContext;
}

/** US-93.2, FR-003: prototype controls stay unavailable at the server. */
describe('US-93.2 / FR-003 prototype controls are unavailable', () => {
  const guard = new ReleaseOperationGuard(new Reflector());
  const proto =
    EntitlementsSubscriptionController.prototype as unknown as Record<
      string,
      (...a: unknown[]) => unknown
    >;

  it('US-93.2 prototype handler is denied with RELEASE.OPERATION.DISABLED', () => {
    const before = feature93Metrics.release_operation_denied_total;
    let thrown: unknown;
    try {
      guard.canActivate(contextFor(proto.subscribeToPlan));
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(DomainException);
    expect((thrown as DomainException).getStatus()).toBe(404);
    expect((thrown as DomainException).code).toBe('RELEASE.OPERATION.DISABLED');
    expect(feature93Metrics.release_operation_denied_total).toBe(before + 1);
  });

  it('US-93.2 the prototype handlers carry their catalogue binding', () => {
    expect(
      Reflect.getMetadata(CATALOGUE_OPERATION_KEY, proto.subscribeToPlan),
    ).toBe('saas.subscription.create');
    expect(
      Reflect.getMetadata(CATALOGUE_OPERATION_KEY, proto.cancelSubscription),
    ).toBe('saas.subscription.cancel_legacy');
  });

  it('FR-003 an unbound handler under the guard is denied too', () => {
    expect(() => guard.canActivate(contextFor(() => undefined))).toThrow(
      DomainException,
    );
  });

  it('FR-003 every prototype binding is in the route inventory and hidden from OpenAPI', () => {
    expect(uninventoriedPrototypes()).toEqual([]);
    const src = readFileSync(
      join(
        __dirname,
        '../../entitlements/entitlements-subscription.controller.ts',
      ),
      'utf8',
    );
    expect(src.match(/@ApiExcludeEndpoint\(\)/g)?.length).toBe(
      PROTOTYPE_ROUTE_INVENTORY.length,
    );
  });

  it('FR-004 the guard reads no environment switch', () => {
    const src = readFileSync(
      join(__dirname, 'release-operation.guard.ts'),
      'utf8',
    );
    expect(src).not.toMatch(/process\.env/);
  });
});
