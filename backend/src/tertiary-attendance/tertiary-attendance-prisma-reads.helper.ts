import { type PrismaClient, type Prisma } from '@prisma/client';
import type {
  TertiaryAttendanceScope,
  TertiaryAttendanceStore,
} from './tertiary-attendance-store.port';
import type { PublicationVersion } from './tertiary-attendance-batch.helper';
import {
  DECISION_STATES,
  type DecisionState,
  type AggregateState,
} from './tertiary-attendance-signal-decision.helper';
import {
  scopeWhere,
  committedBatch,
} from './tertiary-attendance-prisma-batches.helper';
import { conflict } from './tertiary-attendance-prisma-values.helper';
import {
  TERTIARY_SESSION_ROW_CEILING,
  wholeOrRefuse,
} from './tertiary-attendance-ceiling.helper';

export function publications(value: Prisma.JsonValue): PublicationVersion[] {
  if (!Array.isArray(value)) conflict();
  return value.map((row) => {
    if (
      !row ||
      typeof row !== 'object' ||
      Array.isArray(row) ||
      typeof row.batchId !== 'string' ||
      typeof row.version !== 'number' ||
      !Number.isSafeInteger(row.version) ||
      row.version < 1 ||
      (row.status !== 'published' && row.status !== 'superseded') ||
      !row.deliveryByRecipient ||
      typeof row.deliveryByRecipient !== 'object' ||
      Array.isArray(row.deliveryByRecipient)
    )
      conflict();
    const deliveryByRecipient: Record<
      string,
      'pending' | 'delivered' | 'failed'
    > = {};
    for (const [recipient, status] of Object.entries(row.deliveryByRecipient)) {
      if (status !== 'pending' && status !== 'delivered' && status !== 'failed')
        conflict();
      deliveryByRecipient[recipient] = status;
    }
    return {
      batchId: row.batchId,
      version: row.version,
      status: row.status,
      deliveryByRecipient,
    };
  });
}

function state(value: string): DecisionState {
  const found = DECISION_STATES.find((s) => s === value);
  if (!found) conflict();
  return found;
}

/** Read-only projections; authorization remains with the calling services. Not bound. */
export class PrismaTertiaryAttendanceReads implements Pick<
  TertiaryAttendanceStore,
  'findPublicationByKey' | 'publicationVersions' | 'recordAggregate'
> {
  constructor(private readonly db: PrismaClient) {}

  async findPublicationByKey(
    scope: TertiaryAttendanceScope,
    batchId: string,
    idempotencyKey: string,
  ) {
    const receipt = await this.db.course_attendance_receipts.findFirst({
      where: {
        ...scopeWhere(scope),
        operation: 'batch.publish',
        resource_id: batchId,
        idempotency_key: idempotencyKey,
      },
    });
    if (!receipt) return null;
    const batch = await this.db.course_session_batches.findFirst({
      where: { ...scopeWhere(scope), id: batchId },
    });
    return batch
      ? {
          ...committedBatch(batch),
          idempotencyKey: receipt.idempotency_key,
          payloadDigest: receipt.payload_digest,
        }
      : null;
  }

  async publicationVersions(
    scope: TertiaryAttendanceScope,
    offeringId: string,
    periodId: string,
  ) {
    const batch = await this.db.course_session_batches.findFirst({
      where: {
        ...scopeWhere(scope),
        offering_id: offeringId,
        period_id: periodId,
        publication_version: { not: null },
      },
      orderBy: { publication_version: 'desc' },
    });
    return batch ? publications(batch.publication_data) : [];
  }

  async recordAggregate(
    scope: TertiaryAttendanceScope,
    sessionId: string,
  ): Promise<AggregateState | null> {
    // One snapshot: a concurrent append cannot mix the old base with new decisions.
    return this.db.$transaction(
      async (tx) => {
        const session = await tx.course_sessions.findFirst({
          where: { ...scopeWhere(scope), id: sessionId },
        });
        if (!session) return null;
        const records = wholeOrRefuse(
          await tx.course_attendance.findMany({
            where: { ...scopeWhere(scope), session_id: sessionId },
            orderBy: { id: 'asc' },
            take: TERTIARY_SESSION_ROW_CEILING + 1,
          }),
          TERTIARY_SESSION_ROW_CEILING,
        );
        const corrections = wholeOrRefuse(
          await tx.course_attendance_corrections.findMany({
            where: {
              ...scopeWhere(scope),
              record_id: { in: records.map((r) => r.id) },
            },
            orderBy: [{ version: 'asc' }, { id: 'asc' }],
            take: TERTIARY_SESSION_ROW_CEILING + 1,
          }),
          TERTIARY_SESSION_ROW_CEILING,
        );
        const decisions: Record<string, DecisionState> = {};
        const committedIntentIds: string[] = [];
        for (const row of records) {
          decisions[row.learner_id] = state(row.state);
          committedIntentIds.push(row.intent_id);
          for (const correction of corrections.filter(
            (c) => c.record_id === row.id,
          )) {
            decisions[row.learner_id] = state(correction.state);
            committedIntentIds.push(correction.intent_id);
          }
        }
        return {
          sessionId,
          rosterVersion: session.roster_version,
          policyVersion: session.policy_version,
          baseVersion: session.base_version,
          decisions,
          committedIntentIds,
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }
}
