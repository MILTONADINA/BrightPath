/**
 * INV-TENANCY-099: the platform cancellation-policy routes. The real route
 * guard and the real commercial-policy authority decide, over the grant-store
 * double and a signed operator roster: a roster entry for the step's capability
 * (manage drafts, approve publishes, either one reads) and a LIVE stored
 * platform grant. Stand-in: the step-up answers yes.
 */
import {
  grantStoreFake,
  OPERATOR,
  seedGrant,
  seedOperator,
} from '../../auth/role-grants/role-grants.spec-helper';
import { AuthoritySourceResolver } from '../../auth/role-grants/authority-source.resolver';
import { RoleGrantTenancyLifecycleGrants } from '../../auth/role-grants/role-grant-module-adapters';
import { RoleGrantResolver } from '../../auth/role-grants/role-grant.resolver';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RosterCommercialPolicyAuthority } from '../../commercial-policies/commercial-policy-authority';
import { liveRoster } from '../../commercial-policies/commercial-policy-roster.spec-helper';
import { CommercialPolicyController } from '../../commercial-policies/commercial-policy.controller';
import type { CommercialPolicyStep } from '../../commercial-policies/commercial-policy.port';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import { TenancyLifecycleAuthority } from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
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

export const proveCommercialPolicy: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, PlatformOperatorGrantGuard);
  requireHandler(
    route,
    CommercialPolicyController,
    'tenants',
    'list',
    'draft',
    'publish',
  );
  const name = route.handler.name;
  const step: CommercialPolicyStep =
    name === 'draft' || name === 'publish' ? name : 'read';
  const needed = step === 'publish' ? APPROVE : MANAGE;
  const other = needed === APPROVE ? MANAGE : APPROVE;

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
  const roster = liveRoster();
  const naming = (capability: string) =>
    roster.install({ [OPERATOR]: [capability], [BOUND]: [capability] });
  await naming(needed);
  const guard = await fromModule(PlatformOperatorGrantGuard, asPrisma(db));
  const prisma = asPrisma(db);
  const authority = new RosterCommercialPolicyAuthority(
    new TenancyLifecycleAuthority(
      new RoleGrantTenancyLifecycleGrants(
        new RoleGrantResolver(prisma),
        new AuthoritySourceResolver(
          prisma,
          undefined,
          undefined,
          undefined,
          roster.source,
          roster.mark,
        ),
      ),
      { hasFreshElevation: () => Promise.resolve(true) },
    ),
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
      await authority.assert(requestGrantPrincipalId(req), step);
    });

  const actual: Record<string, string> = {
    positive: await decide(),
    schoolAccount: await decide({ sub: BOUND }),
    impersonated: await decide({ sub: OPERATOR, actorSub: BOUND }),
  };
  await naming(other);
  actual.otherCapabilityOnly = await decide();
  await naming(needed);
  actual.beforeRevocation = await decide();
  grant.status = 'REVOKED';
  actual.afterRevocation = await decide();
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      schoolAccount: '403',
      impersonated: '403',
      // Either capability reads; drafting and publishing each need their own.
      otherCapabilityOnly:
        step === 'read'
          ? 'ADMIT'
          : `403 ${ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED}`,
      beforeRevocation: 'ADMIT',
      afterRevocation: '403',
    },
  };
};
