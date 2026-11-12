import { Injectable } from '@nestjs/common';
import { Prisma, type lms_discussion_transitions } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsTx } from './lms-discussion-contribution.port';
import { lmsStaleVersion } from './lms-discussion-unlocking.helper';

/** Every discussion transition the engine records (append-only). */
export type LmsDiscussionOperation =
  | 'draft'
  | 'publish'
  | 'reply'
  | 'report'
  | 'quarantine'
  | 'block'
  | 'escalate'
  | 'correct'
  | 'appeal'
  | 'pin'
  | 'lock'
  | 'unlock'
  | 'endorse';

export type LmsDiscussionObjectKind = 'topic' | 'contribution' | 'participant';

export type LmsTransitionRow = lms_discussion_transitions;

export interface LmsTransitionInput {
  tenantId: string;
  organizationId: string;
  operation: LmsDiscussionOperation;
  objectKind: LmsDiscussionObjectKind;
  objectId: string;
  scopeRef: string | null;
  baseVersion: number;
  /** A state-changing transition advances the object's version by one. */
  stateChanging: boolean;
  actorId: string;
  capability: string;
  reason: string | null;
  evidenceRef: string | null;
  outcome: Prisma.InputJsonValue;
  intentId: string;
  requestDigest: string;
}

/**
 * The one transition engine of feature 67 (operation, object, version,
 * authority, intent). Rows are append-only. An object's version is the
 * highest result version of its state-changing transitions (1 when none):
 * a transition must name the current version as its base, and a concurrent
 * writer that loses the compare-and-set hits the partial unique index on
 * (tenant, object, result_version) and is refused as stale. A repeated intent
 * with the same request digest returns the recorded transition; with a
 * different digest it is refused.
 */
@Injectable()
export class LmsDiscussionTransitionEngine {
  constructor(private readonly prisma: PrismaService) {}

  run<T>(fn: (tx: LmsTx) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(fn);
  }

  async replay(
    tx: LmsTx,
    tenantId: string,
    intentId: string,
    requestDigest: string,
  ): Promise<LmsTransitionRow | null> {
    const prior = await tx.lms_discussion_transitions.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
    if (prior && prior.request_digest !== requestDigest) {
      throw new DomainException(
        ErrorCode.LMS_DISCUSSION_INTENT_CONFLICT,
        'This intent was already used for a different request.',
      );
    }
    return prior;
  }

  async currentVersion(
    tx: LmsTx,
    tenantId: string,
    organizationId: string,
    kind: LmsDiscussionObjectKind,
    objectId: string,
  ): Promise<number> {
    const top = await tx.lms_discussion_transitions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        object_kind: kind,
        object_id: objectId,
        state_changing: true,
      },
      orderBy: { result_version: 'desc' },
      select: { result_version: true },
    });
    return top?.result_version ?? 1;
  }

  /** Latest transition of the object among `operations` (bounded to one row). */
  latest(
    tx: LmsTx,
    tenantId: string,
    organizationId: string,
    kind: LmsDiscussionObjectKind,
    objectId: string,
    operations: readonly LmsDiscussionOperation[],
  ): Promise<LmsTransitionRow | null> {
    return tx.lms_discussion_transitions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        object_kind: kind,
        object_id: objectId,
        operation: { in: [...operations] },
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    });
  }

  /** Base must equal the current version, else 409 with no state change. */
  async assertBase(
    tx: LmsTx,
    tenantId: string,
    organizationId: string,
    kind: LmsDiscussionObjectKind,
    objectId: string,
    baseVersion: number,
  ): Promise<number> {
    const current = await this.currentVersion(
      tx,
      tenantId,
      organizationId,
      kind,
      objectId,
    );
    if (current !== baseVersion) lmsStaleVersion();
    return current;
  }

  async append(tx: LmsTx, t: LmsTransitionInput): Promise<LmsTransitionRow> {
    try {
      return await tx.lms_discussion_transitions.create({
        data: {
          tenant_id: t.tenantId,
          organization_id: t.organizationId,
          operation: t.operation,
          object_kind: t.objectKind,
          object_id: t.objectId,
          scope_ref: t.scopeRef,
          base_version: t.baseVersion,
          result_version: t.stateChanging ? t.baseVersion + 1 : t.baseVersion,
          state_changing: t.stateChanging,
          actor_id: t.actorId,
          capability: t.capability,
          reason: t.reason,
          evidence_ref: t.evidenceRef,
          outcome: t.outcome,
          intent_id: t.intentId,
          request_digest: t.requestDigest,
        },
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        lmsStaleVersion();
      }
      throw e;
    }
  }
}

/** Public, minimum-disclosure view of a transition (no reason, no evidence). */
export function lmsTransitionView(row: LmsTransitionRow) {
  return {
    transition_id: row.id,
    operation: row.operation,
    object_kind: row.object_kind,
    object_id: row.object_id,
    base_version: row.base_version,
    result_version: row.result_version,
    recorded_at: row.created_at.toISOString(),
  };
}

export type LmsTransitionView = ReturnType<typeof lmsTransitionView>;
