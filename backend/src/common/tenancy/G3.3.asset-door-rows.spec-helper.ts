/**
 * INV-TENANCY-099: the feature 58 journey doors. The compiled route's own
 * admission guard over the real grant reader; the services' tenant and school
 * predicates are proved by the journey specs.
 */
import { ASSET_JOURNEY_DOORS } from '../../assets/journeys/asj-doors';
import {
  AssetJourneyAdmissionGuard,
  ASSET_JOURNEY_OPERATION_KEY,
} from '../../assets/journeys/asj-admission.guard';
import * as factor from '../../assets/journeys/asj-second-factor';
import {
  grantWorld,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  OTHER_TENANT,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import {
  routeContext,
  type CompiledRoute,
} from '../testing/app-module-routes.spec-helper';
import { fromModule, outcome, requireGuard } from './G3.3.row-kit.spec-helper';

export async function proveAssetDoor(route: CompiledRoute) {
  requireGuard(route, AssetJourneyAdmissionGuard);
  const operation = Reflect.getMetadata(
    ASSET_JOURNEY_OPERATION_KEY,
    route.handler,
  ) as string;
  const door = ASSET_JOURNEY_DOORS[operation];
  if (!door) throw new Error(`${route.binding}: no door for ${operation}`);
  const spy = jest.spyOn(factor, 'sessionSecondFactor').mockReturnValue(true);
  const world = grantWorld();
  const guard = await fromModule(AssetJourneyAdmissionGuard, world.db);
  const decide = (school: string, user: Record<string, unknown> = {}) =>
    outcome(() =>
      guard.canActivate(
        routeContext(route, {
          method: route.binding.split(' ')[0],
          user: { sub: PERSON, tenant_id: TENANT, ...user },
          headers: {},
          params: {},
          query: { organizationId: school },
          body: { organizationId: school },
        }),
      ),
    );
  try {
    // The recipient door asks for no grant: the handler checks the record.
    const granted = door === 'RECIPIENT' ? undefined : world.named(door);
    const actual: Record<string, string> = {
      positive: await decide(SCHOOL),
      siblingSchool: await decide(SIBLING),
      foreignTenant: await decide(SCHOOL, { tenant_id: OTHER_TENANT }),
      impersonated: await decide(SCHOOL, {
        actorSub: SIBLING,
        impersonationSessionId: 'imp-1',
      }),
    };
    if (granted) world.revoke(granted);
    actual.afterRevocation = await decide(SCHOOL);
    const open = door === 'RECIPIENT';
    const denied = open ? 'ADMIT' : '404';
    return {
      actual,
      expected: {
        positive: 'ADMIT',
        siblingSchool: denied,
        foreignTenant: denied,
        impersonated: '403',
        afterRevocation: denied,
      },
    };
  } finally {
    spy.mockRestore();
  }
}
