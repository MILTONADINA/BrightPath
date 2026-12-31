/**
 * INV-TENANCY-099: the platform pricing routes. The real route guard and the
 * real lifecycle authority the price list binds (FR-032) decide, over the
 * grant-store double: a signed roster entry for the route's capability and a
 * LIVE platform-operator grant.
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
import { TenancyLifecycleAuthority } from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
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

export const provePlatformPricing: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, PlatformOperatorGrantGuard);
  if (route.controller === PriceListController)
    requireHandler(
      route,
      PriceListController,
      'list',
      'inForce',
      'draft',
      'approve',
    );
  else requireHandler(route, SchoolOfferController, 'draft', 'approve');
  const capability = route.handler.name === 'approve' ? APPROVE : MANAGE;
  const other = capability === APPROVE ? MANAGE : APPROVE;

  const db = grantStoreFake();
  const grant = seedOperator(db);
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
  });
  const guard = await fromModule(PlatformOperatorGrantGuard, asPrisma(db));
  // An operator with a live grant whom the roster names for the other act only.
  db.profiles.rows.push({
    id: OTHER,
    tenant_id: null,
    status: 'active',
    archived_at: null,
  });
  seedGrant(db, {
    principal_id: OTHER,
    tenant_id: null,
    organization_id: null,
    scope_kind: 'PLATFORM',
    role: 'platform_operator',
  });
  const from = new Date(Date.now() - 60_000).toISOString();
  const to = new Date(Date.now() + 3_600_000).toISOString();
  // The authority reads the real clock, so the roster is dated by it.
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
  const marks = memoryRosterMark();
  const authority = new TenancyLifecycleAuthority(
    new RoleGrantTenancyLifecycleGrants(
      new RoleGrantResolver(asPrisma(db)),
      new AuthoritySourceResolver(
        asPrisma(db),
        undefined,
        undefined,
        undefined,
        { current: () => Promise.resolve(roster) },
        marks,
      ),
    ),
    { hasFreshElevation: () => Promise.resolve(true) },
  );
  const decide = (
    user: { sub: string; actorSub?: string } = { sub: OPERATOR },
  ) =>
    outcome(async () => {
      const req = { user };
      const context = {
        switchToHttp: () => ({ getRequest: () => req }),
      };
      await guard.canActivate(context as never);
      await authority.assert(requestGrantPrincipalId(req), capability);
    });

  const actual: Record<string, string> = {
    positive: await decide(),
    schoolAccount: await decide({ sub: BOUND }),
    impersonated: await decide({ sub: OPERATOR, actorSub: BOUND }),
  };
  actual.otherCapabilityOnly = await decide({ sub: OTHER });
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
