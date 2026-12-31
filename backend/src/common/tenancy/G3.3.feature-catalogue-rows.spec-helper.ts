/**
 * INV-TENANCY-099: the feature catalogue routes (feature 36 J111). The real
 * grant guard and the real handler decide: a LIVE platform-operator grant,
 * then the duty of the route from the lifecycle authority, with step-up for
 * the two writes.
 */
import {
  grantStoreFake,
  OPERATOR,
  seedOperator,
} from '../../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import { FeatureCatalogueController } from '../../tenancy-lifecycle/feature-catalogue.controller';
import {
  TenancyLifecycleAuthority,
  TENANCY_LIFECYCLE_GRANTS,
  TENANCY_LIFECYCLE_STEP_UP,
} from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { ErrorCode } from '../errors/error-codes';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import { asPrisma } from '../testing/prisma-double.spec-helper';
import {
  fromModule,
  IMPERSONATED,
  outcome,
  requireGuard,
  requireHandler,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const DRAFT = 'saas.feature_catalog.draft';
const PUBLISH = 'saas.feature_catalog.publish';
const NOT_GRANTED = `403 ${ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED}`;

export const proveFeatureCatalogue: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, PlatformOperatorGrantGuard);
  requireHandler(route, FeatureCatalogueController, 'list', 'draft', 'publish');
  const name = route.handler.name;
  const capability = name === 'publish' ? PUBLISH : DRAFT;

  const db = grantStoreFake();
  const grant = seedOperator(db, { operations: [] });
  const guard = await fromModule(PlatformOperatorGrantGuard, asPrisma(db));
  const held = new Set<string>([capability]);
  let stepped = true;
  const authority = await fromModule(TenancyLifecycleAuthority, {}, [
    {
      provide: TENANCY_LIFECYCLE_GRANTS,
      useValue: {
        isGranted: (_actor: string, asked: string) =>
          Promise.resolve(held.has(asked)),
      },
    },
    {
      provide: TENANCY_LIFECYCLE_STEP_UP,
      useValue: { hasFreshElevation: () => Promise.resolve(stepped) },
    },
  ]);
  const reached = () => Promise.resolve({});
  const controller = new FeatureCatalogueController(authority, {
    list: reached,
    draft: reached,
    publish: reached,
  } as never);
  const decide = (extra: Extra = { user: { sub: OPERATOR } }) => {
    const req = sessionRequest(route, extra) as never;
    return outcome(async () => {
      await guard.canActivate(routeContext(route, req));
      if (name === 'list') await controller.list({}, req);
      else if (name === 'draft') await controller.draft({} as never, req);
      else await controller.publish('draft', {} as never, req);
    });
  };

  const actual: Record<string, string> = {
    positive: await decide(),
    impersonated: await decide(IMPERSONATED),
  };
  stepped = false;
  actual.withoutStepUp = await decide();
  stepped = true;
  held.clear();
  actual.withoutDuty = await decide();
  held.add(capability);
  grant.status = 'REVOKED';
  actual.grantRevoked = await decide();
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      impersonated: '403',
      // The list changes nothing: the grant alone decides it.
      withoutStepUp:
        name === 'list'
          ? 'ADMIT'
          : `403 ${ErrorCode.LIFECYCLE_STEP_UP_REQUIRED}`,
      withoutDuty: name === 'list' ? 'ADMIT' : NOT_GRANTED,
      grantRevoked: '403',
    },
  };
};
