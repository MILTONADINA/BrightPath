/**
 * J148/J149 (feature 86): the school-named attendance rule approver decides.
 * no accepted review on file; ledger BM-402.
 */
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { approverOperation } from '../../approver-grants/approver-families';
import { TertiaryRuleApproverGuard } from '../../attendance/tertiary-rule-approver.guard';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  buildProgressionPolicyWorld,
  policySnapshotFor,
  type PolicyPerson,
} from '../../learner-membership/testing/progression-policy-world';
import { listed } from '../../ux-journeys/grant-rows.spec-helper';
import {
  fromModule,
  outcome,
  requireGuard,
  type Prover,
} from './G3.3.row-kit.spec-helper';

export const proveTertiaryRuleApprover: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, TertiaryRuleApproverGuard);
  const p = buildProgressionPolicyWorld({ grantOnly: true });
  const { prisma, ids } = p.world;
  const holder = p.person();
  const sibling = p.person(ids.tenant, ids.sibling);
  const foreign = p.person(p.otherTenant, p.otherTenantSchool);
  for (const person of [holder, sibling, foreign]) {
    if (!person.schoolId) throw new Error('missing fixture school');
    p.grantRow(person, person.schoolId, {
      operations: [approverOperation('tertiary_attendance_rule')],
    });
  }
  for (const person of [holder, sibling, foreign])
    person.proofUntil = Date.now() + 600_000;
  Object.assign(prisma, {
    access_grants: listed(prisma.rows('access_grants')),
  });
  const guard = await fromModule(TertiaryRuleApproverGuard, prisma);
  const method = route.binding.startsWith('GET ') ? 'GET' : 'POST';
  const ask = (person: PolicyPerson, support = false) =>
    outcome(() => {
      const scope = { organization_id: ids.school };
      const request = {
        method,
        user: {
          sub: person.id,
          tenant_id: person.tenantId,
          ...(support ? { actorSub: sibling.id } : {}),
        },
        body: scope,
        query: scope,
      };
      attachSnapshot(request, policySnapshotFor(person));
      return guard.canActivate(new ExecutionContextHost([request]));
    });
  return {
    actual: {
      holder: await ask(holder),
      label: await ask(p.labelOnly()),
      sibling: await ask(sibling),
      foreign: await ask(foreign),
      support: await ask(holder, true),
      noStepUp: await ask({ ...holder, proofUntil: null }),
    },
    expected: {
      holder: 'ADMIT',
      label: '403',
      sibling: '403',
      foreign: '403',
      support: '403',
      noStepUp: method === 'GET' ? 'ADMIT' : '403 SECURITY.STEP_UP.REQUIRED',
    },
  };
};
