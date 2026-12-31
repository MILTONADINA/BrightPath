import type { Prisma, research_policy_events } from '@prisma/client';
import { isUUID } from 'class-validator';
import { assertScopeCoversOrganization } from '../../common/organization-scope.helper';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import type { UniversityAuthorizationContext } from '../university-authorization-context.helper';
import type { PolicyCommand } from './policy-command.helper';
import {
  policyRefusal,
  policyValues,
  type PolicyValues,
} from './policy-values.helper';

export function assertPolicyScope(
  context: UniversityAuthorizationContext,
  organizationId: string,
) {
  if (
    ![context.tenantId, context.userId, organizationId].every((id) =>
      isUUID(id),
    )
  )
    policyRefusal('RESEARCH.POLICY.INVALID', 'Authenticated scope is required');
  assertScopeCoversOrganization(
    context.organizationScope,
    organizationId,
    'that institution',
  );
}

export function policyTransitionPayload(
  actorId: string,
  command: PolicyCommand,
  head: research_policy_events | null,
  draft: research_policy_events | null,
): PolicyValues {
  if ((head?.id ?? null) !== command.expectedHeadId)
    policyRefusal(
      'RESEARCH.POLICY.VERSION_CONFLICT',
      'Publication head changed; review the new version',
    );
  // A publication whose date is still ahead may be superseded from now on
  // (FR-029). A withdrawal, or a decision after one, keeps the head's date.
  const afterHead =
    head !== null &&
    (command.transition === 'withdraw' || head.transition !== 'publish');
  if (
    command.validFrom < new Date() ||
    (afterHead && command.validFrom < head.valid_from)
  )
    policyRefusal(
      'RESEARCH.POLICY.WINDOW_CONFLICT',
      'A new decision cannot apply retroactively',
    );
  if (command.transition === 'draft')
    return policyValues(command.family, command.values);
  if (command.transition === 'withdraw') {
    if (!head || head.transition !== 'publish')
      policyRefusal(
        'RESEARCH.POLICY.NOT_AVAILABLE',
        'No publication is available to withdraw',
      );
    if (head.actor_id === actorId)
      policyRefusal(
        'RESEARCH.POLICY.SELF_APPROVAL',
        'An independent approver must withdraw the publication',
      );
    return policyValues(command.family, head);
  }
  if (!draft || draft.previous_id !== command.expectedHeadId)
    policyRefusal(
      'RESEARCH.POLICY.DRAFT_REQUIRED',
      'An exact current draft is required',
    );
  if (draft.actor_id === actorId)
    policyRefusal(
      'RESEARCH.POLICY.SELF_APPROVAL',
      'The draft author cannot approve their own policy',
    );
  if (
    draft.valid_from.getTime() !== command.validFrom.getTime() ||
    draft.valid_to?.getTime() !== command.validTo?.getTime()
  )
    policyRefusal(
      'RESEARCH.POLICY.WINDOW_CONFLICT',
      'Publication must retain the reviewed draft window',
    );
  return policyValues(command.family, draft);
}

export async function writePolicyAudit(
  tx: Prisma.TransactionClient,
  row: research_policy_events,
) {
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: row.tenant_id,
      school_id: row.organization_id,
      user_id: row.actor_id,
      action: `research.policy.${row.transition}`,
      resource_type: 'research_policy_event',
      resource_id: row.id,
      changes: {
        family: row.family,
        revision: row.revision,
        previous_id: row.previous_id,
      },
      status: 'success',
    },
  });
}
