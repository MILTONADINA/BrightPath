/**
 * INV-TENANCY-099: the platform pricing routes. The real route guard and the
 * real price list authority decide, over the grant-store double: a LIVE
 * platform-operator grant that itself holds the route's capability.
 */
import {
  grantStoreFake,
  OPERATOR,
  seedGrant,
  seedOperator,
} from '../../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PlanFeatureCatalogController } from '../../platform/plan-feature-catalog.controller';
import { PlanFeatureCatalogService } from '../../platform/plan-feature-catalog.service';
import { PlanEntitlementController } from '../../platform/plan-entitlement.controller';
import { PlanEntitlementService } from '../../platform/plan-entitlement.service';
import { EntitlementOperationMapController } from '../../platform/entitlement-operation-map.controller';
import { EntitlementOperationMapService } from '../../platform/entitlement-operation-map.service';
import type { PlanCatalogueAuthority } from '../../platform/plan-catalogue-authority';
import { rosteredAuthority } from '../../platform/plan-catalogue-authority.spec-helper';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import { OperatorGrantPriceListAuthority } from '../../platform-pricing/price-list-authority';
import { PriceListController } from '../../platform-pricing/price-list.controller';
import { SchoolOfferController } from '../../platform-pricing/school-offer.controller';
import { requestGrantPrincipalId } from '../request-identity';
import { asPrisma } from '../testing/prisma-double.spec-helper';
import { ErrorCode } from '../errors/error-codes';
import {
  fromModule,
  outcome,
  requireGuard,
  requireHandler,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const MANAGE = 'saas.catalog.manage';
const APPROVE = 'saas.catalog.approve';
/** A school account holding the same live PLATFORM grant. */
const BOUND = '3b000000-0000-4000-8000-00000000003b';

function servePlanRoute(
  route: Parameters<Prover>[0],
  authority: PlanCatalogueAuthority,
  req: object,
): Promise<unknown> {
  const row = { id: 'draft', version: 1, drafted_by: 'another-operator' };
  const prisma = {
    $queryRaw: () => Promise.resolve([row]),
    $transaction: () => Promise.resolve(row),
    entitlement_operation_maps: { findMany: () => Promise.resolve([]) },
  };
  const maps = route.controller === EntitlementOperationMapController;
  const features = route.controller === PlanFeatureCatalogController;
  const controller = features
    ? new PlanFeatureCatalogController(
        new PlanFeatureCatalogService(prisma as never, authority),
      )
    : maps
      ? new EntitlementOperationMapController(
          new EntitlementOperationMapService(prisma as never, authority),
        )
      : new PlanEntitlementController(
          new PlanEntitlementService(prisma as never, authority),
        );
  const handler = route.handler as (...args: unknown[]) => Promise<unknown>;
  const id = maps ? 1 : row.id;
  const args: Record<string, unknown[]> = {
    list: [req, {}],
    choices: [req, { kind: maps ? 'operation' : 'plan_tiers' }],
    read: [req, id],
    draft: [req, maps ? { entries: [] } : {}],
    publish: [req, id, {}],
  };
  return handler.apply(controller, args[route.handler.name]);
}

export const provePlatformPricing: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, PlatformOperatorGrantGuard);
  const plans =
    route.controller === PlanEntitlementController ||
    route.controller === EntitlementOperationMapController ||
    route.controller === PlanFeatureCatalogController;
  if (plans) {
    const handlers =
      route.controller === PlanFeatureCatalogController
        ? ['list', 'draft', 'publish']
        : ['list', 'choices', 'read', 'draft', 'publish'];
    requireHandler(
      route,
      route.controller as typeof PlanEntitlementController,
      ...(handlers as ['list']),
    );
  } else if (route.controller === PriceListController)
    requireHandler(
      route,
      PriceListController,
      'list',
      'inForce',
      'draft',
      'approve',
    );
  else requireHandler(route, SchoolOfferController, 'draft', 'approve');
  const capability = ['approve', 'publish'].includes(route.handler.name)
    ? APPROVE
    : MANAGE;
  const other = capability === APPROVE ? MANAGE : APPROVE;

  const db = grantStoreFake();
  const grant = seedOperator(db, { operations: [capability] });
  db.profiles.rows.push({
    id: BOUND,
    tenant_id: 'a-tenant',
    status: 'active',
    archived_at: null,
  });
  seedGrant(db, {
    principal_id: BOUND,
    tenant_id: null,
    organization_id: null,
    scope_kind: 'PLATFORM',
    role: 'platform_operator',
    operations: [capability],
  });
  const guard = await fromModule(PlatformOperatorGrantGuard, asPrisma(db));
  const authority = new OperatorGrantPriceListAuthority(asPrisma(db));
  // The plan duties are decided by the signed roster and the live grant.
  const planAuthority = (named: string) =>
    rosteredAuthority(
      () => asPrisma(db),
      () => [OPERATOR],
      () => [named],
    );
  let rosterNames = capability;
  const decide = (
    user: { sub: string; actorSub?: string } = { sub: OPERATOR },
  ) =>
    outcome(async () => {
      const req = { user };
      const context = {
        switchToHttp: () => ({ getRequest: () => req }),
      };
      await guard.canActivate(context as never);
      // The plan routes run their real handler and service, which name the
      // capability themselves; only the database reads and writes are doubles.
      if (plans) await servePlanRoute(route, planAuthority(rosterNames), req);
      else await authority.assert(requestGrantPrincipalId(req), capability);
    });

  const actual: Record<string, string> = {
    positive: await decide(),
    schoolAccount: await decide({ sub: BOUND }),
    impersonated: await decide({ sub: OPERATOR, actorSub: BOUND }),
  };
  // A plan duty is what the signed roster names; a price list one is what the
  // live grant itself holds.
  if (plans) rosterNames = other;
  else grant.operations = [other];
  actual.otherCapabilityOnly = await decide();
  rosterNames = capability;
  grant.operations = [capability];
  actual.beforeRevocation = await decide();
  grant.status = 'REVOKED';
  actual.afterRevocation = await decide();
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      schoolAccount: '403',
      impersonated: '403',
      otherCapabilityOnly: `403 ${ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED}`,
      beforeRevocation: 'ADMIT',
      afterRevocation: '403',
    },
  };
};
