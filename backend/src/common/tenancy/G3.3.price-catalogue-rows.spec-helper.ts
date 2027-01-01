/**
 * INV-TENANCY-099: the price catalogue routes (feature 36 J112 J113 J114). No accepted
 * review on file (ledger BM-402). The real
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
import {
  PriceCatalogueController,
  PriceCatalogueWriteGuard,
} from '../../tenancy-lifecycle/price-catalogue.controller';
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

const DRAFT = 'saas.price_catalog.draft';
const PUBLISH = 'saas.price_catalog.publish';
const NOT_GRANTED = `403 ${ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED}`;

export const provePriceCatalogue: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, PlatformOperatorGrantGuard);
  requireHandler(route, PriceCatalogueController, 'list', 'draft', 'publish');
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
  const controller = new PriceCatalogueController({
    list: reached,
    draft: reached,
    publish: reached,
  } as never);
  const write = new PriceCatalogueWriteGuard(authority, {
    hasFreshElevation: () => Promise.resolve(stepped),
  });
  const decide = (extra: Extra = { user: { sub: OPERATOR } }) => {
    const req = sessionRequest(route, extra) as never;
    return outcome(async () => {
      await guard.canActivate(routeContext(route, req));
      if (name === 'list')
        return void (await controller.list({} as never, req));
      await write.canActivate(routeContext(route, req));
      if (name === 'draft') await controller.draft({} as never, req);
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
          : `403 ${ErrorCode.AUTH_ELEVATION_REQUIRED}`,
      withoutDuty: name === 'list' ? 'ADMIT' : NOT_GRANTED,
      grantRevoked: '403',
    },
  };
};
