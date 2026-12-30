import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import type { WorkflowTransitionEntry } from './workflow-contract.types';
import { PUBLISHED_WORKFLOW_CONTRACT } from './workflow-contract.registry';

/**
 * Durable TransitionRecord writer (feature 94, FR-004 / FR-005 / FR-007).
 *
 * The record is written inside the caller's Prisma transaction so the aggregate
 * write and its transition fact commit or roll back together. tenant_id and
 * organization_id always come from the server-derived scope (Prisma bypasses
 * RLS); the transition id, aggregate type and contract version come from the
 * bound contract entry, never from a request.
 */

export type WorkflowTransitionAuditEvent =
  | 'workflow.transition.committed'
  | 'workflow.transition.conflicted'
  | 'workflow.transition.refused';

/** The event a committed transition is searchable under in audit_logs. */
export const WORKFLOW_TRANSITION_COMMITTED_EVENT =
  'workflow.transition.committed' satisfies WorkflowTransitionAuditEvent;

export interface CommittedTransitionAuditNames {
  readonly action: typeof WORKFLOW_TRANSITION_COMMITTED_EVENT;
  readonly resourceType: string;
}

/**
 * The searchable audit_logs names of a committed transition (INV-TRUTH-036).
 * The action is the bound entry's registered audit_event and the resource type
 * is its aggregate_id: the contract is the only vocabulary, so a writer never
 * spells a second one that audit search and its journey cannot find. An entry
 * that registers any other event for a commit is refused before any write.
 */
export function committedTransitionAuditNames(
  entry: Pick<WorkflowTransitionEntry, 'audit_event' | 'aggregate_id'>,
): CommittedTransitionAuditNames {
  if (
    entry.audit_event !== WORKFLOW_TRANSITION_COMMITTED_EVENT ||
    !entry.aggregate_id
  ) {
    // A server-side contract error, not a client input: fail closed.
    throw new Error('workflow.transition_audit_names_unregistered');
  }
  return {
    action: WORKFLOW_TRANSITION_COMMITTED_EVENT,
    resourceType: entry.aggregate_id,
  };
}

const auditLogger = new Logger('WorkflowTransitionAudit');

/**
 * Ids-only audit line. Never a reason, a payload, a tenant or a principal
 * identifier (CLAUDE.md rule 8; Security, Privacy & Offline).
 */
export function logWorkflowTransition(
  event: WorkflowTransitionAuditEvent,
  ids: { transitionId: string; recordId?: string; code?: ErrorCode },
): void {
  const parts = [event, `transition=${ids.transitionId}`];
  if (ids.recordId) parts.push(`record=${ids.recordId}`);
  if (ids.code) parts.push(`code=${ids.code}`);
  if (event === 'workflow.transition.committed')
    auditLogger.log(parts.join(' '));
  else auditLogger.warn(parts.join(' '));
}

export interface RecordWorkflowTransitionInput {
  readonly tenantId: string;
  readonly organizationId: string;
  readonly entry: WorkflowTransitionEntry;
  readonly aggregateId: string;
  /** The aggregate's authoritative version before the transition. */
  readonly baseVersion: number;
  /** The aggregate's version after the transition; must exceed baseVersion. */
  readonly resultVersion: number;
  readonly intentId: string;
  readonly actorId: string;
  readonly reason?: string | null;
}

export interface WorkflowTransitionRecordView {
  readonly id: string;
  readonly aggregate_type: string;
  readonly aggregate_id: string;
  readonly transition_id: string;
  readonly contract_version: string;
  readonly base_version: bigint;
  readonly result_version: bigint;
  readonly intent_id: string;
  readonly created_at: Date;
}

export type TransitionRecordTx = Pick<
  Prisma.TransactionClient,
  'transition_records'
>;

export const TRANSITION_RECORD_REASON_MAX = 500;

const RECORD_SELECT = {
  id: true,
  organization_id: true,
  aggregate_type: true,
  aggregate_id: true,
  transition_id: true,
  contract_version: true,
  base_version: true,
  result_version: true,
  intent_id: true,
  created_at: true,
} as const;

function conflicted(transitionId: string): DomainException {
  logWorkflowTransition('workflow.transition.conflicted', {
    transitionId,
    code: ErrorCode.WORKFLOW_VERSION_STALE,
  });
  return new DomainException(
    ErrorCode.WORKFLOW_VERSION_STALE,
    'This record changed. Reload and try again.',
  );
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/**
 * Insert one transition fact. A replay of the same (tenant_id, intent_id,
 * transition_id) for the same aggregate returns the existing record and writes
 * nothing; the same intent against another aggregate, school or version is a
 * conflict, never a replay.
 */
export async function recordWorkflowTransition(
  tx: TransitionRecordTx,
  input: RecordWorkflowTransitionInput,
): Promise<WorkflowTransitionRecordView> {
  const { entry } = input;
  if (
    !input.tenantId ||
    !input.organizationId ||
    !(input.resultVersion > input.baseVersion) ||
    (input.reason != null && input.reason.length > TRANSITION_RECORD_REASON_MAX)
  ) {
    // A server-side programming error, not a client input: fail closed.
    throw new Error('workflow.transition_record_invalid');
  }
  const existing = await tx.transition_records.findFirst({
    where: {
      tenant_id: input.tenantId,
      organization_id: input.organizationId,
      intent_id: input.intentId,
      transition_id: entry.transition_id,
    },
    select: RECORD_SELECT,
  });
  if (existing) {
    const same =
      existing.aggregate_type === entry.aggregate_id &&
      existing.aggregate_id === input.aggregateId &&
      existing.result_version === BigInt(input.resultVersion);
    if (!same) throw conflicted(entry.transition_id);
    return existing;
  }
  try {
    const created = await tx.transition_records.create({
      data: {
        tenant_id: input.tenantId,
        organization_id: input.organizationId,
        aggregate_type: entry.aggregate_id,
        aggregate_id: input.aggregateId,
        transition_id: entry.transition_id,
        contract_version: PUBLISHED_WORKFLOW_CONTRACT.contract_version,
        base_version: BigInt(input.baseVersion),
        result_version: BigInt(input.resultVersion),
        intent_id: input.intentId,
        actor_principal_id: input.actorId,
        reason: input.reason ?? null,
      },
      select: RECORD_SELECT,
    });
    logWorkflowTransition('workflow.transition.committed', {
      transitionId: entry.transition_id,
      recordId: created.id,
    });
    return created;
  } catch (error) {
    // Another transition already produced this result version, or the intent
    // was taken concurrently (the intent key spans schools of the tenant).
    if (isUniqueViolation(error)) throw conflicted(entry.transition_id);
    throw error;
  }
}
