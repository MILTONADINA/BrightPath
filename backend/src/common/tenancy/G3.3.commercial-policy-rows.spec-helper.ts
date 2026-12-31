/**
 * INV-TENANCY-099: the platform cancellation-policy routes. The real route
 * guard and the real commercial-policy authority decide, over the grant-store
 * double: a LIVE platform-operator grant that itself holds the step's
 * capability (manage drafts, approve publishes, either one reads).
 */
import {
  grantStoreFake,
  OPERATOR,
  seedGrant,
  seedOperator,
} from '../../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { OperatorGrantCommercialPolicyAuthority } from '../../commercial-policies/commercial-policy-authority';
import { CommercialPolicyController } from '../../commercial-policies/commercial-policy.controller';
import type { CommercialPolicyStep } from '../../commercial-policies/commercial-policy.port';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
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
  const grant = seedOperator(db, { operations: [needed] });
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
    operations: [needed],
  });
  const guard = await fromModule(PlatformOperatorGrantGuard, asPrisma(db));
  const authority = new OperatorGrantCommercialPolicyAuthority(asPrisma(db));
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
  grant.operations = [other];
  actual.otherCapabilityOnly = await decide();
  grant.operations = [needed];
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
        step === 'read' ? 'ADMIT' : `403 ${ErrorCode.CAPABILITY_REQUIRED}`,
      beforeRevocation: 'ADMIT',
      afterRevocation: '403',
    },
  };
};
