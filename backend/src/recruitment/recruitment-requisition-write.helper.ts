import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  evaluatePublication,
  RECRUITMENT_REFUSAL,
  type RecruitmentRefusal,
  type Verdict,
} from './recruitment-policy.helper';
import {
  assertSchoolInScope,
  contentOf,
  scopedRequisitionWhere,
  toDraft,
  type RequisitionActor,
  type RequisitionContent,
  type RequisitionRow,
} from './recruitment-requisition-model.helper';

export type RecruitmentDb = Pick<
  Prisma.TransactionClient,
  | 'recruitment_requisitions'
  | 'recruitment_policy_versions'
  | 'recruitment_operation_intents'
>;

const REFUSAL_CODES: Partial<Record<RecruitmentRefusal, ErrorCode>> = {
  [RECRUITMENT_REFUSAL.REQUISITION_INCOMPLETE]:
    ErrorCode.RECRUITMENT_REQUISITION_INCOMPLETE,
  [RECRUITMENT_REFUSAL.REQUISITION_STALE]:
    ErrorCode.RECRUITMENT_REQUISITION_STALE_DRAFT,
  [RECRUITMENT_REFUSAL.REQUISITION_SCOPE]:
    ErrorCode.RECRUITMENT_REQUISITION_SCOPE_MISMATCH,
  [RECRUITMENT_REFUSAL.REQUISITION_NOT_PUBLISHED]:
    ErrorCode.RECRUITMENT_REQUISITION_NOT_PUBLISHED,
  [RECRUITMENT_REFUSAL.REQUISITION_NOT_DRAFT]:
    ErrorCode.RECRUITMENT_REQUISITION_NOT_DRAFT,
  [RECRUITMENT_REFUSAL.REQUISITION_NOT_AUTHORIZED]:
    ErrorCode.RECRUITMENT_REQUISITION_NOT_AUTHORIZED,
  [RECRUITMENT_REFUSAL.REQUISITION_ACTOR_CONFLICTED]:
    ErrorCode.RECRUITMENT_REQUISITION_ACTOR_CONFLICTED,
  [RECRUITMENT_REFUSAL.REQUISITION_POLICY_NOT_CONFIGURED]:
    ErrorCode.RECRUITMENT_REQUISITION_POLICY_NOT_CONFIGURED,
};

/** A refused verdict becomes a typed, registered error; nothing is written. */
export function refusalException(verdict: Extract<Verdict, { ok: false }>) {
  const code = REFUSAL_CODES[verdict.reason];
  if (!code) {
    return new DomainException(ErrorCode.OPERATION_NOT_PERMITTED, 'Refused');
  }
  return new DomainException(
    code,
    'Recruitment operation refused',
    verdict.detail ? { missing: verdict.detail } : undefined,
  );
}

/** Latest PUBLISHED school policy version, or null: no default is ever supplied (LB-07). */
export async function approvedPolicyVersion(
  db: RecruitmentDb,
  tenantId: string,
  organizationId: string,
): Promise<number | null> {
  const row = await db.recruitment_policy_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      status: 'published',
    },
    orderBy: { version_no: 'desc' },
    select: { version_no: true },
  });
  return row?.version_no ?? null;
}

/** Tenant- and school-scoped reload; out of scope or missing answers 404 without disclosure. */
export async function reloadScoped(
  db: RecruitmentDb,
  actor: RequisitionActor,
  id: string,
): Promise<RequisitionRow> {
  const row = await db.recruitment_requisitions.findFirst({
    where: scopedRequisitionWhere(actor, id),
  });
  if (!row) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Requisition not found',
    );
  }
  return row;
}

export function contentColumns(content: RequisitionContent) {
  return {
    purpose: content.purpose ?? null,
    essential_criteria: content.essential_criteria ?? [],
    location: content.location ?? null,
    terms_ref: content.terms_ref ?? null,
    compensation_min: content.compensation_min ?? null,
    compensation_max: content.compensation_max ?? null,
    currency: content.currency ?? null,
    reviewer_ids: content.reviewer_ids ?? [],
    conflict_declarations: content.conflict_declarations ?? [],
    outreach_channels: content.outreach_channels ?? [],
  };
}

export async function createDraftRow(
  db: RecruitmentDb,
  actor: RequisitionActor,
  organizationId: string,
  content: RequisitionContent,
  policyVersionNo: number | null,
): Promise<RequisitionRow> {
  assertSchoolInScope(actor, organizationId);
  return db.recruitment_requisitions.create({
    data: {
      tenant_id: actor.tenantId,
      organization_id: organizationId,
      requisition_key: randomUUID(),
      version_no: 1,
      revision: 1,
      status: 'draft',
      ...contentColumns(content),
      policy_version_no: policyVersionNo,
      created_by_user_id: actor.userId,
    },
  });
}

/** Compare-and-set draft edit: a stale revision or a non-draft status is refused. */
export async function editDraftRow(
  db: RecruitmentDb,
  actor: RequisitionActor,
  row: RequisitionRow,
  expectedRevision: number,
  content: RequisitionContent,
  policyVersionNo: number | null,
): Promise<RequisitionRow> {
  if (row.status !== 'draft') {
    throw refusalException({
      ok: false,
      reason: RECRUITMENT_REFUSAL.REQUISITION_NOT_DRAFT,
    });
  }
  const moved = await db.recruitment_requisitions.updateMany({
    where: {
      id: row.id,
      tenant_id: actor.tenantId,
      organization_id: row.organization_id,
      status: 'draft',
      revision: expectedRevision,
    },
    data: {
      ...contentColumns(content),
      revision: expectedRevision + 1,
      policy_version_no: policyVersionNo,
      updated_at: new Date(),
    },
  });
  if (moved.count !== 1) {
    throw refusalException({
      ok: false,
      reason: RECRUITMENT_REFUSAL.REQUISITION_STALE,
    });
  }
  return reloadScoped(db, actor, row.id);
}

/**
 * FR-008/FR-009: the publication verdict for one draft revision. Built from
 * facts the caller loaded in the same transaction; a missing approved policy
 * is refused before any comparison.
 */
export function publicationVerdict(
  actor: RequisitionActor,
  target: {
    tenant_id: string;
    organization_id: string;
    revision: number;
    policy_version_no: number | null;
  },
  content: RequisitionContent,
  reviewedRevision: number,
  approvedPolicy: number | null,
): Verdict {
  if (approvedPolicy === null) {
    return {
      ok: false,
      reason: RECRUITMENT_REFUSAL.REQUISITION_POLICY_NOT_CONFIGURED,
    };
  }
  return evaluatePublication({
    draft: toDraft(content),
    requisitionTenantId: target.tenant_id,
    requisitionOrganizationId: target.organization_id,
    actorTenantId: actor.tenantId,
    actorOrganizationId: target.organization_id,
    // The publish route is gated by the staff role guard before this point.
    actorHasPublishCapability: true,
    actorConflicted: (content.conflict_declarations ?? []).includes(
      actor.userId,
    ),
    reviewedVersion: reviewedRevision,
    currentVersion: target.revision,
    approvedPolicyVersion: approvedPolicy,
    currentPolicyVersion: target.policy_version_no ?? 0,
  });
}

/**
 * FR-008/FR-009 gate: a publish is allowed only for a draft whose verdict is
 * complete, current, authorized and under a configured policy. Returns the
 * approved policy version the publication records.
 */
export function requirePublishable(
  actor: RequisitionActor,
  current: RequisitionRow,
  reviewedRevision: number,
  approvedPolicy: number | null,
): number {
  if (current.status !== 'draft') {
    throw refusalException({
      ok: false,
      reason: RECRUITMENT_REFUSAL.REQUISITION_NOT_DRAFT,
    });
  }
  const verdict = publicationVerdict(
    actor,
    current,
    contentOf(current),
    reviewedRevision,
    approvedPolicy,
  );
  if (!verdict.ok || approvedPolicy === null) {
    throw refusalException(
      verdict.ok
        ? {
            ok: false,
            reason: RECRUITMENT_REFUSAL.REQUISITION_POLICY_NOT_CONFIGURED,
          }
        : verdict,
    );
  }
  return approvedPolicy;
}

/** Compare-and-set draft -> published; only the exact reviewed revision can publish. */
export async function markPublished(
  db: RecruitmentDb,
  actor: RequisitionActor,
  row: RequisitionRow,
  reviewedRevision: number,
  policyVersionNo: number,
): Promise<RequisitionRow> {
  const moved = await db.recruitment_requisitions.updateMany({
    where: {
      id: row.id,
      tenant_id: actor.tenantId,
      organization_id: row.organization_id,
      status: 'draft',
      revision: reviewedRevision,
    },
    data: {
      status: 'published',
      published_by_user_id: actor.userId,
      published_at: new Date(),
      policy_version_no: policyVersionNo,
      updated_at: new Date(),
    },
  });
  if (moved.count !== 1) {
    throw refusalException({
      ok: false,
      reason: RECRUITMENT_REFUSAL.REQUISITION_STALE,
    });
  }
  return reloadScoped(db, actor, row.id);
}

/** Durable intent: a replay returns the requisition the intent wrote; a different digest is a conflict. */
export async function findIntentReplay(
  db: RecruitmentDb,
  tenantId: string,
  intentId: string,
  operation: string,
  digest: string,
  actorUserId: string,
): Promise<string | null> {
  const row = await db.recruitment_operation_intents.findFirst({
    where: { tenant_id: tenantId, intent_id: intentId },
    select: {
      operation: true,
      digest: true,
      requisition_id: true,
      actor_user_id: true,
    },
  });
  if (!row) return null;
  if (
    row.operation !== operation ||
    row.digest !== digest ||
    row.actor_user_id !== actorUserId
  ) {
    throw new DomainException(
      ErrorCode.RECRUITMENT_INTENT_CONFLICT,
      'This intent was already used for a different request',
    );
  }
  return row.requisition_id;
}

/** Records the intent with the digest the replay lookup computed from the request (not from the written row). */
export async function recordIntent(
  db: RecruitmentDb,
  actor: RequisitionActor,
  intent: { intentId: string; operation: string; digest: string },
  row: RequisitionRow,
): Promise<void> {
  await db.recruitment_operation_intents.create({
    data: {
      tenant_id: actor.tenantId,
      organization_id: row.organization_id,
      intent_id: intent.intentId,
      operation: intent.operation,
      digest: intent.digest,
      requisition_id: row.id,
      actor_user_id: actor.userId,
    },
  });
}
