/**
 * INV-TENANCY-099: the feature 91 portal reads. The REAL read guard over a
 * grant store that applies the where it is sent; no user_roles row exists.
 */
import { HttpException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import {
  grantWorld,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  TENANT,
  type GrantWorld,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  TvetCompetencyReadGuard,
  type TvetCompetencyReadRequest,
} from '../../tvet/competency/tvet-competency-read.guard';
import { TvetCompetencyReadsController } from '../../tvet/tvet-competency-reads.controller';
import {
  requireGuard,
  requireHandler,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const CAPABILITY_OF: Record<string, string> = {
  ruleVersion: 'tvet.competency.rule_version.read',
  attempts: 'tvet.competency.attempt.read',
  awardDecisions: 'tvet.competency.award.decision.read',
};
const REFUSED = '403';

export const proveTvetCompetencyRead: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, TvetCompetencyReadGuard);
  requireHandler(
    route,
    TvetCompetencyReadsController,
    'ruleVersion',
    'attempts',
    'awardDecisions',
  );
  const capability = CAPABILITY_OF[route.handler.name];
  const guardOver = (w: GrantWorld) =>
    new TvetCompetencyReadGuard(new Reflector(), w.db as never);
  const decide = async (
    w: GrantWorld,
    guard = guardOver(w),
    user: Record<string, string> = {},
  ) => {
    const req: TvetCompetencyReadRequest = {
      user: { sub: PERSON, tenant_id: TENANT, ...user },
    };
    try {
      await guard.canActivate(
        new ExecutionContextHost(
          [req],
          TvetCompetencyReadsController,
          route.handler,
        ),
      );
      return `ADMIT:${req.organizationScope?.organizationIds.join(',')}`;
    } catch (error) {
      if (error instanceof HttpException) return String(error.getStatus());
      throw error;
    }
  };
  const held = () => {
    const w = grantWorld();
    return { w, grant: w.named(capability) };
  };
  const foreign = grantWorld();
  foreign.named(capability, { tenant_id: OTHER_TENANT });
  const revoked = held();
  const guard = guardOver(revoked.w);
  const actual: Record<string, string> = {
    positive: await decide(held().w),
    noNamedGrant: await decide(grantWorld()),
    foreignTenant: await decide(foreign),
    impersonated: await decide(held().w, undefined, {
      actorSub: OTHER_TENANT,
    }),
    beforeRevocation: await decide(revoked.w, guard),
  };
  revoked.w.revoke(revoked.grant);
  actual.afterRevocation = await decide(revoked.w, guard);
  return {
    actual,
    expected: {
      positive: `ADMIT:${SCHOOL}`,
      noNamedGrant: REFUSED,
      foreignTenant: REFUSED,
      impersonated: REFUSED,
      beforeRevocation: `ADMIT:${SCHOOL}`,
      afterRevocation: REFUSED,
    },
  };
};
