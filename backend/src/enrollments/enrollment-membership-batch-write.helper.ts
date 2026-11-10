import type { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import { evaluateMembership } from './enrollment-membership-validator.helper';
import { createMembershipRow } from './enrollment-membership-writer.helper';
import {
  MEMBERSHIP_CREATE_REASON,
  MEMBERSHIP_RULE_SET_VERSION,
} from './enrollment-membership-rules';
import type {
  MembershipBatchOutcome,
  PreparedMembershipRow,
} from './enrollment-membership-batch-plan.helper';

export interface PriorMembershipIntent {
  payload_digest: string;
  enrollment_id: string;
}

/**
 * The decision for one item from its intent alone, without I/O. An intent
 * recorded with the same payload is `already_recorded` (restart after a lost
 * response: no second membership). Recorded with a different payload it is
 * refused. Otherwise the membership rules decide (`evaluate`).
 */
export function decideMembershipIntent(
  item: PreparedMembershipRow,
  prior: PriorMembershipIntent | undefined,
): { kind: 'outcome'; outcome: MembershipBatchOutcome } | { kind: 'evaluate' } {
  if (!prior) return { kind: 'evaluate' };
  const outcome: MembershipBatchOutcome =
    prior.payload_digest === item.payloadDigest
      ? {
          row: item.row,
          intent_id: item.intentId,
          outcome: 'already_recorded',
          enrollment_id: prior.enrollment_id,
        }
      : refused(item, 'intent_conflict');
  return { kind: 'outcome', outcome };
}

export interface MembershipChunkContext {
  items: PreparedMembershipRow[];
  tenantId: string;
  organizationId: string;
  userId: string;
  enrollmentDate: Date;
}

/**
 * One bounded chunk of a membership batch, run in its own Serializable
 * transaction. Each item gets exactly one outcome. A created membership commits
 * with its intent row and CREATE audit row, so a restart resolves it as
 * `already_recorded`. A refusal writes nothing for that item and does not abort
 * the chunk.
 */
export async function writeMembershipChunk(
  tx: Prisma.TransactionClient,
  audit: AuditService,
  ctx: MembershipChunkContext,
): Promise<MembershipBatchOutcome[]> {
  const { items, tenantId, organizationId, userId, enrollmentDate } = ctx;
  const prior = await tx.enrollment_batch_intents.findMany({
    where: {
      tenant_id: tenantId,
      intent_id: { in: items.map((item) => item.intentId) },
    },
    select: { intent_id: true, payload_digest: true, enrollment_id: true },
    // Bounded by the chunk size (at most the batch's 1,500 items).
    take: items.length,
  });
  const recorded = new Map(prior.map((p) => [p.intent_id, p]));

  const outcomes: MembershipBatchOutcome[] = [];
  for (const item of items) {
    const intent = decideMembershipIntent(item, recorded.get(item.intentId));
    if (intent.kind === 'outcome') {
      outcomes.push(intent.outcome);
      continue;
    }
    const verdict = await evaluateMembership(tx, {
      tenantId,
      organizationId,
      studentId: item.studentId,
      classSectionId: item.classSectionId,
      academicYearId: item.academicYearId,
    });
    if (verdict.kind === 'refused') {
      outcomes.push(refused(item, verdict.reason));
      continue;
    }
    if (verdict.kind === 'already_member') {
      outcomes.push({
        row: item.row,
        intent_id: item.intentId,
        outcome: 'already_member',
        enrollment_id: verdict.enrollment.id,
      });
      continue;
    }
    const created = await createMembershipRow(
      tx,
      audit,
      {
        tenantId,
        studentId: item.studentId,
        classSectionId: item.classSectionId,
        gradeLevelId: verdict.gradeLevelId,
        academicYearId: item.academicYearId,
        enrollmentDate,
      },
      userId,
      {
        policyVersion: MEMBERSHIP_RULE_SET_VERSION,
        reason: MEMBERSHIP_CREATE_REASON,
        intentId: item.intentId,
        source: 'enrollment_batch',
      },
    );
    await tx.enrollment_batch_intents.create({
      data: {
        tenant_id: tenantId,
        organization_id: organizationId,
        intent_id: item.intentId,
        enrollment_id: created.id,
        payload_digest: item.payloadDigest,
        created_by: userId,
      },
    });
    outcomes.push({
      row: item.row,
      intent_id: item.intentId,
      outcome: 'created',
      enrollment_id: created.id,
    });
  }
  return outcomes;
}

function refused(
  item: PreparedMembershipRow,
  reason: Extract<MembershipBatchOutcome, { outcome: 'refused' }>['reason'],
): MembershipBatchOutcome {
  return {
    row: item.row,
    intent_id: item.intentId,
    outcome: 'refused',
    reason,
  };
}
