import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ActorOrganizationScope,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import type { RequisitionDraft } from './recruitment-policy.helper';
import type { RecruitmentRequisitionContentDto } from './recruitment-requisition.dto';

/** The acting staff user, tenant and school scope; resolved by the controller, never from the body. */
export interface RequisitionActor {
  tenantId: string;
  userId: string;
  scope: ActorOrganizationScope;
  /** Present only when this request's session proved a second factor. */
  secondFactorVerified?: boolean;
  /** Present only on a support session, which holds no grant. */
  impersonated?: boolean;
  /** The session a second factor is read again for after a lock. */
  sessionId?: string;
}

/** Stored requisition version (the columns the service reads and writes). */
export interface RequisitionRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  requisition_key: string;
  version_no: number;
  revision: number;
  status: string;
  purpose: string | null;
  essential_criteria: Prisma.JsonValue;
  location: string | null;
  terms_ref: string | null;
  compensation_min: Prisma.Decimal | null;
  compensation_max: Prisma.Decimal | null;
  currency: string | null;
  reviewer_ids: Prisma.JsonValue;
  conflict_declarations: Prisma.JsonValue;
  outreach_channels: Prisma.JsonValue;
  policy_version_no: number | null;
  published_by_user_id: string | null;
  published_at: Date | null;
}

/** The content fields a requisition version carries (stored shape). */
export type RequisitionContent = Omit<
  RecruitmentRequisitionContentDto,
  | 'essential_criteria'
  | 'reviewer_ids'
  | 'conflict_declarations'
  | 'outreach_channels'
> & {
  essential_criteria?: string[];
  reviewer_ids?: string[];
  conflict_declarations?: string[];
  outreach_channels?: string[];
};

export function asStringArray(value: Prisma.JsonValue): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

/** Stable JSON (sorted keys) so the same request always has the same digest. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/** sha256 of the operation, target and semantic payload bound to an intent. */
export function intentDigest(
  operation: string,
  requisitionId: string | null,
  payload: unknown,
): string {
  return createHash('sha256')
    .update(canonical({ operation, requisitionId, payload }))
    .digest('hex');
}

/** Only the fields the request actually sent (or the stored value when merging). */
export function mergeContent(
  base: RequisitionContent,
  patch: RecruitmentRequisitionContentDto,
): RequisitionContent {
  const merged: RequisitionContent = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) {
      (merged as Record<string, unknown>)[key] = value;
    }
  }
  return merged;
}

export function contentOf(row: RequisitionRow): RequisitionContent {
  return {
    purpose: row.purpose ?? undefined,
    essential_criteria: asStringArray(row.essential_criteria),
    location: row.location ?? undefined,
    terms_ref: row.terms_ref ?? undefined,
    compensation_min: row.compensation_min?.toString(),
    compensation_max: row.compensation_max?.toString(),
    currency: row.currency ?? undefined,
    reviewer_ids: asStringArray(row.reviewer_ids),
    conflict_declarations: asStringArray(row.conflict_declarations),
    outreach_channels: asStringArray(row.outreach_channels),
  };
}

/** Server-side bound check (the database CHECK is the backstop). */
export function assertCompensationOrder(content: RequisitionContent): void {
  const min = content.compensation_min;
  const max = content.compensation_max;
  if (min !== undefined && max !== undefined && Number(min) > Number(max)) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'compensation_min must not exceed compensation_max',
    );
  }
}

export function toDraft(content: RequisitionContent): RequisitionDraft {
  return {
    purpose: content.purpose ?? null,
    essential_criteria: content.essential_criteria ?? null,
    location: content.location ?? null,
    terms_ref: content.terms_ref ?? null,
    compensation_min: content.compensation_min ?? null,
    compensation_max: content.compensation_max ?? null,
    currency: content.currency ?? null,
    reviewer_ids: content.reviewer_ids ?? null,
    conflict_declarations: content.conflict_declarations ?? null,
    outreach_channels: content.outreach_channels ?? null,
  };
}

/** Tenant- and school-scoped predicate for one requisition (non-disclosing: out of scope matches nothing). */
export function scopedRequisitionWhere(
  actor: RequisitionActor,
  id: string,
): Prisma.recruitment_requisitionsWhereInput {
  return {
    id,
    tenant_id: actor.tenantId,
    ...(actor.scope.tenantWide
      ? {}
      : { organization_id: { in: actor.scope.organizationIds } }),
  };
}

export function assertSchoolInScope(
  actor: RequisitionActor,
  organizationId: string,
): void {
  if (!scopeCoversOrganization(actor.scope, organizationId)) {
    throw new DomainException(
      ErrorCode.RECRUITMENT_REQUISITION_SCOPE_MISMATCH,
      'The school is outside the actor scope',
    );
  }
}

export function projectRequisition(row: RequisitionRow) {
  return {
    id: row.id,
    requisition_key: row.requisition_key,
    version_no: row.version_no,
    revision: row.revision,
    status: row.status,
    ...contentOf(row),
    compensation_min: row.compensation_min?.toString() ?? null,
    compensation_max: row.compensation_max?.toString() ?? null,
    published_at: row.published_at?.toISOString() ?? null,
    published_by_user_id: row.published_by_user_id,
  };
}
