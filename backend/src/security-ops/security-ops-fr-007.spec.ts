import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import {
  SECURITY_CAPABILITY_KEY,
  SecurityOperationsCapabilityGuard,
  type SecurityCapabilityGrantSource,
} from './security-operations-capability.guard';
import { SecurityOperationsController } from './security-operations.controller';
import { SecurityRoundObservationsController } from './security-round-observations.controller';
import { SecurityIncidentRecordsController } from './security-incident-records.controller';
import { FacilityWorkOrdersController } from './facility-work-orders.controller';
import { SECURITY_CAPABILITY_RECORD } from '../common/capabilities/security-operations.capabilities';

/**
 * FR-007 / US-33.5 / SC-002: four distinct records with separate capabilities.
 * A principal holding only `security.round.record` passes no visitor, incident
 * or work-order route; every new route declares a capability of its own family.
 */
const CONTROLLERS = [
  [SecurityOperationsController, 'visitor'],
  [SecurityRoundObservationsController, 'round'],
  [SecurityIncidentRecordsController, 'incident'],
  [FacilityWorkOrdersController, 'work_order'],
] as const;

function routes(controller: { prototype: object }) {
  return Object.getOwnPropertyNames(controller.prototype)
    .filter((name) => name !== 'constructor')
    .map((name) => ({
      name,
      handler: (controller.prototype as Record<string, unknown>)[
        name
      ] as object,
    }));
}

function contextFor(handler: object): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => Object,
    switchToHttp: () => ({
      getRequest: () => ({ user: { sub: 'guard-1', tenant_id: 'tenant-1' } }),
    }),
  } as unknown as ExecutionContext;
}

const roundOnly: SecurityCapabilityGrantSource = {
  grantedCapabilities: async () => ['security.round.record'],
};

describe('security-ops FR-007 capability separation', () => {
  it.each(CONTROLLERS)(
    'every %p route declares only capabilities of its own family',
    (controller, family) => {
      expect(Array.from(routes(controller)).length).toBeGreaterThan(0);
      for (const { handler } of routes(controller)) {
        const required = Reflect.getMetadata(
          SECURITY_CAPABILITY_KEY,
          handler,
        ) as string[];
        expect(required?.length).toBeGreaterThan(0);
        for (const capability of required) {
          expect(
            SECURITY_CAPABILITY_RECORD[
              capability as keyof typeof SECURITY_CAPABILITY_RECORD
            ],
          ).toBe(family);
        }
      }
    },
  );

  it('a round-only principal is denied every visitor, incident and work-order route', async () => {
    const guard = new SecurityOperationsCapabilityGuard(
      new Reflector(),
      roundOnly,
    );
    expect(Array.from(CONTROLLERS).length).toBeGreaterThan(0);
    for (const [controller, family] of CONTROLLERS) {
      for (const { handler } of routes(controller)) {
        const attempt = guard.canActivate(contextFor(handler));
        if (family === 'round') await expect(attempt).resolves.toBe(true);
        else
          await expect(attempt).rejects.toMatchObject({
            code: 'SECURITY.CAPABILITY.REQUIRED',
          });
      }
    }
  });

  it('denies every gated route when no grant source is bound (OWNER-GRANT-001)', async () => {
    const guard = new SecurityOperationsCapabilityGuard(new Reflector());
    expect(Array.from(CONTROLLERS).length).toBeGreaterThan(0);
    for (const [controller] of CONTROLLERS) {
      for (const { handler } of routes(controller)) {
        await expect(
          guard.canActivate(contextFor(handler)),
        ).rejects.toMatchObject({ code: 'SECURITY.CAPABILITY.REQUIRED' });
      }
    }
  });
});
