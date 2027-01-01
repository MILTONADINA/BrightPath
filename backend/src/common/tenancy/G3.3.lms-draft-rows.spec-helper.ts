/** INV-TENANCY-099: the governance draft rows (FR-009.d). Stored grants only;
 * the route's guards run in lms-governance-journey.route.spec.ts. */
import { randomUUID } from 'node:crypto';
import {
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
} from '../../approver-grants/approver-grants.spec-helper';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import * as sessionProof from '../../auth/mfa-session-proof.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { LmsGovernanceController } from '../../lms/governance/lms-governance.controller';
import { LmsGovernanceDraftsController } from '../../lms/governance/drafts/lms-governance-drafts.controller';
import { LmsGovernanceModule } from '../../lms/governance/lms-governance.module';
import { memoryTable, type Row } from '../../lms/lms-lifecycle.spec-helper';
import type { CompiledRoute } from '../testing/app-module-routes.spec-helper';
import {
  answer,
  controllerOf,
  proveLmsRefusal,
  requestOf,
  school,
  type Caller,
} from './G3.3.lms-rows.spec-helper';
import { requireGuard, type Prover } from './G3.3.row-kit.spec-helper';

const STRANGER = '40000000-0000-4000-8000-000000000003';
const FAMILY = 'lms_transfer_limits';

const draftBody = (schoolId: string) => ({
  schoolId,
  intentId: randomUUID(),
  baseVersion: 0,
  state: 'withdrawn' as const,
  reason: 'School review',
  effectiveTo: new Date(Date.now() + 86_400_000).toISOString(),
  entries: [],
});

async function draftCall(
  route: CompiledRoute,
  caller: Caller,
  revoked = false,
  author: Caller = {},
): Promise<string> {
  const data = school();
  const client = data.prisma as unknown as Record<string, unknown>;
  for (const name of [
    'lms_governance_drafts',
    'lms_governance_draft_entries',
    'lms_governance_draft_returns',
    'lms_governance_versions',
  ]) {
    const table = memoryTable([]);
    client[name] = {
      ...table,
      createMany: ({ data: rows }: { data: Row[] }) =>
        Promise.all(rows.map((row) => table.create({ data: row }))),
    };
  }
  const governance = await controllerOf(
    LmsGovernanceModule,
    LmsGovernanceController,
    data.prisma,
  );
  const drafts = await controllerOf(
    LmsGovernanceModule,
    LmsGovernanceDraftsController,
    data.prisma,
  );
  const as = (who: Caller) => requestOf<AuthenticatedRequest>(who);
  const schoolId = caller.school ?? SCHOOL;
  const method = route.handler.name;
  const stored =
    method === 'sendBack' || method === 'publish'
      ? await drafts.draft(as(author), FAMILY, draftBody(SCHOOL))
      : undefined;
  if (revoked) data.approvers.db.access_grants.rows.splice(0);
  const calls: Record<string, () => Promise<unknown>> = {
    publish: () =>
      governance.publish(as(caller), FAMILY, {
        schoolId,
        intentId: randomUUID(),
        baseVersion: 0,
        sourceRef: stored!.id,
        reason: 'School review',
      }),
    list: () => drafts.list(as(caller), FAMILY, { schoolId, view: 'waiting' }),
    draft: () => drafts.draft(as(caller), FAMILY, draftBody(schoolId)),
    sendBack: () =>
      drafts.sendBack(as(caller), FAMILY, stored!.id, {
        schoolId,
        intentId: randomUUID(),
        reason: 'Please revise',
      }),
  };
  const call = calls[method];
  if (!call) throw new Error(`no draft call for ${method}`);
  return answer(call);
}

export const proveLmsDrafts: Prover = async (route) => {
  // The governance reads keep their own expectations.
  if (
    route.controller === LmsGovernanceController &&
    route.handler.name !== 'publish'
  )
    return proveLmsRefusal(route);
  requireGuard(route, SupabaseGuard);
  const factor = jest
    .spyOn(sessionProof, 'loadSessionElevation')
    .mockResolvedValue({} as never);
  try {
    const method = route.handler.name;
    const drafting = method === 'draft';
    const allowed: Caller = drafting ? {} : { person: PERSON };
    const callers: Record<string, Caller> = {
      positive: allowed,
      stranger: { person: STRANGER },
      siblingSchool: { ...allowed, school: SIBLING },
      foreignTenant: { ...allowed, tenant: FOREIGN },
      impersonated: { ...allowed, impersonated: true },
      ...(drafting ? {} : { staffNotNamed: { person: OTHER } }),
    };
    const actual: Record<string, string> = {};
    for (const [name, caller] of Object.entries(callers))
      actual[name] = await draftCall(route, caller);
    actual.afterRevocation = await draftCall(route, allowed, true);
    if (method !== 'draft' && method !== 'list') {
      // The draft is stored without it; the deciding act reads it.
      factor.mockResolvedValue(null);
      actual.noSecondFactor = await draftCall(route, allowed);
      factor.mockReset().mockResolvedValue({} as never);
    }
    // The author is never their own approver.
    if (method === 'sendBack' || method === 'publish')
      actual.author = await draftCall(route, allowed, false, allowed);
    const refused = drafting
      ? '403 LMS.GOVERNED.DRAFTER_NOT_AUTHORISED'
      : '404';
    const acts = method === 'sendBack' || method === 'publish';
    const unnamed = acts ? '403 APPROVER_NOT_NAMED' : '404';
    return {
      actual,
      expected: {
        positive: 'ADMIT',
        stranger: refused,
        siblingSchool: refused,
        foreignTenant: refused,
        impersonated: '403',
        ...(drafting ? {} : { staffNotNamed: unnamed }),
        // With no nominee left, publication is not admitted at all.
        afterRevocation:
          method === 'publish'
            ? '409 RELEASE_OPERATION_NOT_AVAILABLE'
            : acts
              ? '403 APPROVER_NOT_NAMED_YET'
              : refused,
        ...(acts
          ? {
              noSecondFactor: '403 SECURITY.STEP_UP.REQUIRED',
              author:
                method === 'publish'
                  ? '409 GOVERNANCE_SELF_APPROVAL_DENIED'
                  : '403 LMS.GOVERNANCE.OWN_DRAFT',
            }
          : {}),
      },
    };
  } finally {
    factor.mockRestore();
  }
};
