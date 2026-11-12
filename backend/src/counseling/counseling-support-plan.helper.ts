import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { AuditLogParams } from '../audit/audit-log.types';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { counselingAuditFact } from './counseling-audit-fact.helper';
import {
  SafetyActionDto,
  SafetyActionRecordDto,
  ShareSupportActionDto,
  SupportActionDto,
  SupportPlanDto,
  UpsertSupportPlanDto,
} from './dto/support-plan.dto';

export type SupportActionDb = Pick<
  Prisma.TransactionClient,
  'counseling_support_actions'
>;

function digest(parts: unknown[]): string {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

export function planDigest(caseId: string, dto: UpsertSupportPlanDto): string {
  return digest([caseId, dto.goals, dto.base_version ?? null]);
}

export function shareDigest(
  caseId: string,
  dto: ShareSupportActionDto,
): string {
  return digest([
    caseId,
    dto.action,
    dto.recipient_principal_id,
    dto.consent_ref,
  ]);
}

export function safetyDigest(caseId: string, dto: SafetyActionDto): string {
  return digest([caseId, dto.action_code, dto.recipient_principal_id]);
}

/** A recipient who is not a class teacher of the learner cannot receive a share. */
export function recipientNotRelated(): DomainException {
  return new DomainException(
    ErrorCode.COUNSELING_RECIPIENT_NOT_RELATED,
    'The recipient has no current relationship to this learner.',
  );
}

export function supportActionNotFound(): DomainException {
  return new DomainException(
    ErrorCode.COUNSELING_SUPPORT_ACTION_NOT_FOUND,
    'Counseling support action not found.',
  );
}

/** Narrows a withdrawal to named shares in one school (the FR-006 re-check). */
export interface ShareWithdrawalFilter {
  organizationId: string;
  ids: readonly string[];
}

/**
 * Withdraws every live share the given professional made on the case (FR-006):
 * used by a case reassignment, so the outgoing assignee's shares end in the same
 * transaction, and by the assignment re-check, which narrows it to the shares
 * whose recipient lost the relationship. Returns the number withdrawn; withdrawn
 * rows are never touched again. Only counseling_support_actions is reachable:
 * a safety action is never suppressed by a share withdrawal.
 */
export async function withdrawSupportShares(
  db: SupportActionDb,
  tenantId: string,
  caseId: string,
  sharedBy: string,
  at: Date,
  only?: ShareWithdrawalFilter,
): Promise<number> {
  if (only && only.ids.length === 0) return 0;
  const result = await db.counseling_support_actions.updateMany({
    where: {
      tenant_id: tenantId,
      case_id: caseId,
      shared_by: sharedBy,
      revoked_at: null,
      ...(only
        ? { organization_id: only.organizationId, id: { in: [...only.ids] } }
        : {}),
    },
    data: { revoked_at: at },
  });
  return result.count;
}

/**
 * The audit row of a support-action write or denial (FR-008): category
 * support_plan, scope class and purpose. Never the action text or a recipient.
 */
export function supportActionAudit(
  tenantId: string,
  userId: string | null,
  action: AuditLogParams['action'],
  fact: {
    scope: string;
    purpose: string;
    operation?: string;
    withdrawn?: number;
  },
): AuditLogParams {
  return {
    tenantId,
    userId,
    action,
    resourceType: 'CounselingSupportAction',
    changes: counselingAuditFact({
      category: 'support_plan',
      scope: fact.scope,
      purpose: fact.purpose,
      operation: fact.operation,
      extra:
        fact.withdrawn === undefined
          ? undefined
          : { withdrawn: fact.withdrawn },
    }),
  };
}

export function toPlanDto(
  caseId: string,
  version: number,
  goals: string[],
): SupportPlanDto {
  return { case_id: caseId, version, goals };
}

/** The share as its recipient-facing projection: no action text, no case detail. */
export function toShareDto(row: {
  id: string;
  recipient_principal_id: string;
  revoked_at: Date | null;
}): SupportActionDto {
  return {
    id: row.id,
    recipient_principal_id: row.recipient_principal_id,
    state: row.revoked_at ? 'WITHDRAWN' : 'SHARED',
  };
}

export function toSafetyDto(row: {
  id: string;
  action_code: string;
  recipient_principal_id: string;
}): SafetyActionRecordDto {
  return {
    id: row.id,
    action_code: row.action_code,
    recipient_principal_id: row.recipient_principal_id,
    state: 'RECORDED',
  };
}
