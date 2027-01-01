/**
 * INV-TENANCY-099: the platform pricing routes. The real route guard decides
 * with, for the price list and school offer routes, the lifecycle authority the
 * module binds (FR-032: a signed roster entry for the capability and a LIVE
 * platform-operator grant) and, for the plan entitlement routes, their own
 * stored-grant authority, both over the grant-store double.
 */
import {
  grantStoreFake,
  OPERATOR,
  seedGrant,
  seedOperator,
} from '../../auth/role-grants/role-grants.spec-helper';
import {
  memoryRosterMark,
  rosterFixture,
} from '../../auth/role-grants/authority-source.spec-helper';
import { AuthoritySourceResolver } from '../../auth/role-grants/authority-source.resolver';
import { RoleGrantTenancyLifecycleGrants } from '../../auth/role-grants/role-grant-module-adapters';
import { RoleGrantResolver } from '../../auth/role-grants/role-grant.resolver';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PlanEntitlementController } from '../../platform/plan-entitlement.controller';
import { PlanEntitlementService } from '../../platform/plan-entitlement.service';
import { TenancyLifecycleAuthority } from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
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
const OTHER = '3c000000-0000-4000-8000-00000000003c';

function servePlanRoute(
  route: Parameters<Prover>[0],
  authority: OperatorGrantPriceListAuthority,
  req: object,
): Promise<unknown> {
  const row = { id: 'draft', drafted_by: 'another-operator' };
  const prisma = {
    $queryRaw: () => Promise.resolve([row]),
    $transaction: () => Promise.resolve(row),
  };
  const controller = new PlanEntitlementController(
    new PlanEntitlementService(prisma as never, authority),
  );
  const handler = route.handler as (...args: unknown[]) => Promise<unknown>;
  const args: Record<string, unknown[]> = {
    list: [req, {}],
    choices: [req, { kind: 'plan_tiers' }],
    read: [req, row.id],
    draft: [req, {}],
    publish: [req, row.id, {}],
  };
  return handler.apply(controller, args[route.handler.name]);
}

/** The price list's authority over a signed test roster, dated by the clock. */
function rosteredAuthority(
  db: ReturnType<typeof grantStoreFake>,
  capability: string,
  other: string,
): TenancyLifecycleAuthority {
  const from = new Date(Date.now() - 60_000).toISOString();
  const to = new Date(Date.now() + 3_600_000).toISOString();
  const roster = rosterFixture({
    issuedAt: new Date(from),
    expiresAt: new Date(to),
    rawEntries: [
      [OPERATOR, capability],
      [BOUND, capability],
      [OTHER, other],
    ].map(([person_id, named]) => ({
      person_id,
      capabilities: [named],
      effective_from: from,
      expires_at: to,
      revoked: false,
    })),
  }).current();
  return new TenancyLifecycleAuthority(
    new RoleGrantTenancyLifecycleGrants(
      new RoleGrantResolver(asPrisma(db)),
      new AuthoritySourceResolver(
        asPrisma(db),
        undefined,
        undefined,
        undefined,
        { current: () => Promise.resolve(roster) },
        memoryRosterMark(),
      ),
    ),
    { hasFreshElevation: () => Promise.resolve(true) },
  );
}

export const provePlatformPricing: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, PlatformOperatorGrantGuard);
  const plans = route.controller === PlanEntitlementController;
  if (plans)
    requireHandler(
      route,
      PlanEntitlementController,
      'list',
      'choices',
      'read',
      'draft',
      'publish',
    );
  else if (route.controller === PriceListController)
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
  // The plan entitlement routes read the capability off the stored grant.
  const stored = plans ? { operations: [capability] } : {};
  const grant = seedOperator(db, stored);
  const platformGrant = (principal: string) =>
    seedGrant(db, {
      principal_id: principal,
      tenant_id: null,
      organization_id: null,
      scope_kind: 'PLATFORM',
      role: 'platform_operator',
      ...stored,
    });
  const profile = (id: string, tenant: string | null) =>
    db.profiles.rows.push({
      id,
      tenant_id: tenant,
      status: 'active',
      archived_at: null,
    });
  profile(BOUND, 'a-tenant');
  platformGrant(BOUND);
  // An operator with a live grant whom the roster names for the other act only.
  profile(OTHER, null);
  platformGrant(OTHER);
  const guard = await fromModule(PlatformOperatorGrantGuard, asPrisma(db));
  const plan = new OperatorGrantPriceListAuthority(asPrisma(db));
  const lifecycle = rosteredAuthority(db, capability, other);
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
      if (plans) await servePlanRoute(route, plan, req);
      else await lifecycle.assert(requestGrantPrincipalId(req), capability);
    });

  const actual: Record<string, string> = {
    positive: await decide(),
    schoolAccount: await decide({ sub: BOUND }),
    impersonated: await decide({ sub: OPERATOR, actorSub: BOUND }),
  };
  if (plans) {
    grant.operations = [other];
    actual.otherCapabilityOnly = await decide();
    grant.operations = [capability];
  } else actual.otherCapabilityOnly = await decide({ sub: OTHER });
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
