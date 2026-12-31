import type { Prisma } from '@prisma/client';
import {
  APPLICATION_FIELD_ALLOWLIST,
  RECRUITMENT_REFUSAL,
  type Verdict,
} from './recruitment-policy.helper';
import {
  asStringArray,
  intentDigest,
  type RequisitionActor,
} from './recruitment-requisition-model.helper';

export const POLICY_STATUS = {
  DRAFT: 'draft',
  PUBLISHED: 'published',
} as const;

/** Stored policy version (the columns the policy service reads and writes). */
export interface PolicyRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  version_no: number;
  policy_reference: string;
  status: string;
  required_application_fields: Prisma.JsonValue;
  created_by_user_id: string | null;
  approved_by_user_id: string | null;
  approved_at: Date | null;
  created_at: Date;
}

export function policyIntentDigest(
  operation: string,
  policyId: string | null,
  payload: unknown,
): string {
  return intentDigest(operation, policyId, payload);
}

/**
 * Publication refuses a policy with no reference or no declared minimum
 * fields: the school decides these, BrightPath supplies no default (LB-07).
 */
export function policyMissingParts(row: PolicyRow): Verdict {
  const missing: string[] = [];
  if (row.policy_reference.trim().length === 0)
    missing.push('policy_reference');
  const fields = asStringArray(row.required_application_fields);
  if (
    fields.length === 0 ||
    fields.some((field) => !APPLICATION_FIELD_ALLOWLIST.includes(field))
  ) {
    missing.push('required_application_fields');
  }
  return missing.length === 0
    ? { ok: true }
    : {
        ok: false,
        reason: RECRUITMENT_REFUSAL.POLICY_INCOMPLETE,
        detail: missing,
      };
}

/** Tenant- and school-scoped predicate for one policy version; out of scope matches nothing. */
export function scopedPolicyWhere(
  actor: RequisitionActor,
  id?: string,
): Prisma.recruitment_policy_versionsWhereInput {
  return {
    ...(id ? { id } : {}),
    tenant_id: actor.tenantId,
    ...(actor.scope.tenantWide
      ? {}
      : { organization_id: { in: actor.scope.organizationIds } }),
  };
}

export function projectPolicy(row: PolicyRow) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    version_no: row.version_no,
    policy_reference: row.policy_reference,
    status: row.status,
    required_application_fields: asStringArray(row.required_application_fields),
    approved_at: row.approved_at?.toISOString() ?? null,
    approved_by_user_id: row.approved_by_user_id,
    created_by_user_id: row.created_by_user_id,
  };
}
