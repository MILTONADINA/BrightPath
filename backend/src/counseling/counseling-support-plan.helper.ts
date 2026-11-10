import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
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

/**
 * Withdraws every live share the given professional made on the case (FR-006):
 * used by a case reassignment, so the outgoing assignee's shares end in the same
 * transaction. Returns the number withdrawn; withdrawn rows are never touched again.
 */
export async function withdrawSupportShares(
  db: SupportActionDb,
  tenantId: string,
  caseId: string,
  sharedBy: string,
  at: Date,
): Promise<number> {
  const result = await db.counseling_support_actions.updateMany({
    where: {
      tenant_id: tenantId,
      case_id: caseId,
      shared_by: sharedBy,
      revoked_at: null,
    },
    data: { revoked_at: at },
  });
  return result.count;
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
