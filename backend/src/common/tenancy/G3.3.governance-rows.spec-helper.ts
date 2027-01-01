/**
 * INV-TENANCY-099: the LMS school reviews (J143, J144, J190). The REAL guard
 * over a grant store that applies the where it is sent, and the session's own
 * live second factor; no user_roles row exists.
 */
import { HttpException } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import {
  grantWorld,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { LmsGovernanceController } from '../../lms/governance/lms-governance.controller';
import { GOVERNANCE_FAMILIES } from '../../lms/governance/lms-governance.dto';
import { LmsGovernanceGuard } from '../../lms/governance/lms-governance.guard';
import { sessionAssurance } from '../testing/idempotency-key-store.spec-helper';
import {
  requireGuard,
  requireHandler,
  SESSION_ID,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const INTENT = '40000000-0000-4000-8000-000000000001';
const REFUSED = '403';

export const proveLmsGovernance: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, LmsGovernanceGuard);
  requireHandler(
    route,
    LmsGovernanceController,
    'sources',
    'history',
    'publish',
  );
  const writes = route.handler.name === 'publish';
  const actual: Record<string, string> = {};
  const expected: Record<string, string> = {};
  for (const family of Object.values(GOVERNANCE_FAMILIES)) {
    const decide = async (
      w: GrantWorld,
      schoolId = SCHOOL,
      user: Record<string, string> = {},
      proven = true,
    ) => {
      const session = sessionAssurance();
      if (proven) session.stepUp();
      const db = Object.assign(Object.create(w.db as object) as object, {
        $queryRaw: () => session.read(),
      });
      const req = {
        user: {
          sub: PERSON,
          tenant_id: TENANT,
          sessionId: SESSION_ID,
          ...user,
        },
        params: { family },
        method: writes ? 'POST' : 'GET',
        headers: writes ? { 'idempotency-key': INTENT } : {},
        body: writes ? { schoolId, intentId: INTENT } : undefined,
        query: writes ? {} : { schoolId },
      };
      try {
        await new LmsGovernanceGuard(db as never).canActivate(
          new ExecutionContextHost(
            [req],
            LmsGovernanceController,
            route.handler,
          ),
        );
        return 'ADMIT';
      } catch (error) {
        if (error instanceof HttpException) return String(error.getStatus());
        throw error;
      }
    };
    const capability = `lms.governance.${family}.manage`;
    const held = grantWorld();
    const grant = held.named(capability);
    const foreign = grantWorld();
    foreign.named(capability, { tenant_id: OTHER_TENANT });
    const put = (name: string, got: string, want: string) => {
      actual[`${family}.${name}`] = got;
      expected[`${family}.${name}`] = want;
    };
    put('positive', await decide(held), 'ADMIT');
    put('noNamedGrant', await decide(grantWorld()), REFUSED);
    put('foreignTenant', await decide(foreign), REFUSED);
    put('siblingSchool', await decide(held, SIBLING), REFUSED);
    put(
      'impersonated',
      await decide(held, SCHOOL, { actorSub: OTHER_TENANT }),
      REFUSED,
    );
    put('noSecondFactor', await decide(held, SCHOOL, {}, false), REFUSED);
    held.revoke(grant);
    put('afterRevocation', await decide(held), REFUSED);
  }
  return { actual, expected };
};
