/**
 * INV-TENANCY-099: the placement record reads and decision (feature 92 FR-020),
 * driven through the route's own guard: a stored draft grant or the school's
 * named approver, with the second factor, at the acting school only.
 * Review file: no accepted review on file, ledger BM-402.
 * supervisor ruling 2026-12-23, owner confirms before main
 */
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import {
  grantWorld,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';
import { tvetProducerApprovers } from '../../tvet/competency/tvet-producer-approvers.binding';
import { TvetPlacementRecordGuard } from '../../tvet/tvet-placement-record.guard';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  outcome,
  requireGuard,
  same,
  SESSION_ID,
  type Prover,
} from './G3.3.row-kit.spec-helper';

interface Attempt {
  school?: string;
  tenant?: string;
  impersonated?: boolean;
  factor?: boolean;
  revoked?: boolean;
  unnamed?: boolean;
}

export const provePlacementRecord: Prover = async (route) => {
  requireGuard(route, TvetPlacementRecordGuard);
  const deciding = route.binding.startsWith('POST ');
  const capability = deciding
    ? 'school.named_approver.placement_records'
    : 'placement.record.draft';

  const decide = (attempt: Attempt = {}) => {
    const world = grantWorld();
    const factor = attempt.factor ?? true;
    const stored = world.db.$queryRaw as (sql: unknown) => Promise<unknown>;
    const clock = { epoch_ms: Date.now(), isolation: 'read committed' };
    const proof = {
      factor_id: factor ? 'f' : null,
      elevated_at: factor ? new Date() : null,
      principal_epoch: factor ? 0 : null,
      has_verified_factor: true,
    };
    // Only the clock and the session proof are stood in; duty rules and the
    // rest are answered by the grant world.
    world.db.$queryRaw = (sql: { text?: string; strings?: string[] }) => {
      const text = sql?.text ?? sql?.strings?.join(' ') ?? '';
      if (text.includes('clock_timestamp()') && text.includes('epoch_ms'))
        return Promise.resolve([clock]);
      if (text.includes('auth_mfa_elevations')) return Promise.resolve([proof]);
      // SEC-059: the provider session of the request is live.
      if (text.includes('auth.sessions'))
        return Promise.resolve([{ not_after: null }]);
      return stored(sql);
    };
    // The person is staff of the school: one live role grant, no duty of it.
    world.grant({ role: 'teacher', operations: [] });
    const held = attempt.unnamed ? undefined : world.named(capability);
    if (attempt.revoked && held)
      world.rows('access_grant_revocations').push({
        tenant_id: held.tenant_id,
        organization_id: held.organization_id,
        grant_id: held.id,
      });
    const asked = { organization_id: attempt.school ?? SCHOOL };
    const req = {
      method: route.binding.split(' ')[0],
      user: {
        sub: PERSON,
        tenant_id: attempt.tenant ?? TENANT,
        sessionId: SESSION_ID,
        ...(attempt.impersonated ? { actorSub: 'support-1' } : {}),
      },
      headers: {},
      params: {},
      query: deciding ? {} : asked,
      body: deciding ? asked : {},
    } as { organizationScope?: { organizationIds: string[] } };
    const prisma = world.db as unknown as PrismaService;
    const guard = new TvetPlacementRecordGuard(
      prisma,
      tvetProducerApprovers(new NamedApproverService(prisma, req as never)),
    );
    return outcome(
      () => guard.canActivate(routeContext(route, req)),
      () => `ADMIT:${req.organizationScope?.organizationIds.join(',')}`,
    );
  };

  const cases: Record<string, Attempt> = {
    positive: {},
    siblingSchool: { school: SIBLING },
    foreignTenant: { tenant: OTHER_TENANT },
    impersonated: { impersonated: true },
    noSecondFactor: { factor: false },
    noGrant: { unnamed: true },
    afterRevocation: { revoked: true },
  };
  const actual: Record<string, string> = {};
  for (const [label, attempt] of Object.entries(cases))
    actual[label] = await decide(attempt);
  return {
    actual,
    expected: {
      positive: `ADMIT:${SCHOOL}`,
      siblingSchool: '404',
      foreignTenant: '403',
      impersonated: '403',
      noSecondFactor: '403 SECURITY.STEP_UP.REQUIRED',
      ...same(['noGrant', 'afterRevocation'], '403'),
    },
  };
};
