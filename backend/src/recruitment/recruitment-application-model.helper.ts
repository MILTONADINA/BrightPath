import { createHash } from 'crypto';
import type { Prisma } from '@prisma/client';
import {
  APPLICATION_FIELD_ALLOWLIST,
  PROTECTED_FIELD_KEYS,
} from './recruitment-policy.helper';
import {
  intentDigest,
  type RequisitionActor,
} from './recruitment-requisition-model.helper';

export const APPLICATION_STATUS = {
  SUBMITTED: 'submitted',
  CORRECTED: 'corrected',
  WITHDRAWN: 'withdrawn',
} as const;

/**
 * FR-011 / SC-002: the fields a reviewer packet may show. Only allowlisted keys
 * pass, and a protected or proxy key is dropped even if one were ever stored.
 */
export function permittedPacketFields(
  fields: Prisma.JsonValue,
): Record<string, unknown> {
  if (fields === null || typeof fields !== 'object' || Array.isArray(fields)) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(fields).filter(
      ([key]) =>
        APPLICATION_FIELD_ALLOWLIST.includes(key) &&
        !PROTECTED_FIELD_KEYS.includes(key),
    ),
  );
}

/** Stored application (the columns the submission service reads and writes). */
export interface ApplicationRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  requisition_id: string;
  requisition_revision: number;
  version: number;
  fields: Prisma.JsonValue;
  contact_hash: string | null;
  duplicate_review_flag: boolean;
  status: string;
  submitted_at: Date;
  submitted_by_user_id: string;
  withdrawn_at?: Date | null;
}

export const APPLICATION_OPERATION = 'application.submit';

/**
 * One-way digest of the contact address, used only to flag a possible duplicate
 * for a human. It never merges applicants (FR-012).
 */
export function applicationContactHash(
  fields: Record<string, unknown>,
): string | null {
  const email = fields.contact_email;
  if (typeof email !== 'string' || email.trim() === '') return null;
  return createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
}

/** The intent digest for a submission: operation, target requisition and the exact fields. */
export function applicationIntentDigest(
  requisitionId: string,
  fields: Record<string, unknown>,
): string {
  return intentDigest(APPLICATION_OPERATION, requisitionId, { fields });
}

/** Tenant- and school-scoped predicate for one application; out of scope matches nothing. */
export function scopedApplicationWhere(
  actor: RequisitionActor,
  id: string,
): Prisma.recruitment_applicationsWhereInput {
  return {
    id,
    tenant_id: actor.tenantId,
    ...(actor.scope.tenantWide
      ? {}
      : { organization_id: { in: actor.scope.organizationIds } }),
  };
}

export function projectApplication(row: ApplicationRow) {
  return {
    id: row.id,
    requisition_id: row.requisition_id,
    requisition_revision: row.requisition_revision,
    version: row.version,
    fields: row.fields,
    duplicate_review_flag: row.duplicate_review_flag,
    status: row.status,
    submitted_at: row.submitted_at.toISOString(),
    withdrawn_at: row.withdrawn_at?.toISOString() ?? null,
  };
}
