import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { beforeWrite } from '../../common/errors/before-write.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import type { CommunicationCapability } from '../../common/capabilities/communication.capabilities';
import type { CommModerationStepResponseDto } from '../dto/comm-moderation.dto';
import {
  MODERATION_ACTOR_CONFLICTED,
  MODERATION_APPEAL_NOT_PARTY,
  MODERATION_CASE_CHANGED,
  MODERATION_CASE_UNAVAILABLE,
  MODERATION_CONCURRENT_STEP,
  MODERATION_INTENT_REUSED,
  MODERATION_REVIEWER_NOT_INDEPENDENT,
  MODERATION_STEP_NOT_ALLOWED,
  MODERATION_TRIAGE_ACTOR_CANNOT_RESTRICT,
  deriveModerationState,
  isConflictedActor,
  isDecisionActor,
  isStepAllowedInState,
  isTriageActor,
  stepDigest,
  toStepResponse,
  type ModerationKind,
} from './comm-moderation-rules.helper';
import {
  loadModerationCase,
  type ModerationCase,
} from './comm-moderation-case.helper';

export interface ModerationStepRequest {
  kind: ModerationKind;
  outcome: string;
  reasons: string;
  intentId: string;
  /** null for a party action (the appeal) that carries no reviewer capability. */
  capability: CommunicationCapability | null;
  /** Request detail bound into the idempotency digest (restriction terms, remedies). */
  detail?: unknown;
  /** FR-009: the message versions an OUTCOME step names; recorded with the step. */
  namedVersionIds?: string[];
  /** The last step the reviewer read; a case that moved on since is a 409. */
  reviewedVersion?: number;
  /**
   * The live grant and second factor, read through the writing transaction
   * after the case lock. Answers the case's school.
   */
  authority?: (tx: Prisma.TransactionClient) => Promise<string>;
}

/**
 * Hooks for a step that carries an effect (FR-010 restriction, FR-009 restoration).
 * `atEffect` runs inside the transaction after the state and conflict checks and before
 * any write: it rechecks current authority and may refuse. `effect` writes the step's
 * own rows after the step row; `replay` rebuilds the same response for a replayed intent.
 */
export interface ModerationStepEffect<R> {
  atEffect(tx: Prisma.TransactionClient, found: ModerationCase): Promise<void>;
  effect(
    tx: Prisma.TransactionClient,
    step: CommModerationStepResponseDto,
    found: ModerationCase,
  ): Promise<{ response: R; audit: Prisma.InputJsonObject }>;
  replay(
    tx: Prisma.TransactionClient,
    step: CommModerationStepResponseDto,
  ): Promise<R>;
}

/**
 * Appends one moderation step in a single transaction: replay by intent_id, the
 * state and conflict checks against the case as it stands inside the transaction, the
 * step and its audit row. The step sequence is unique per case, so two concurrent steps
 * cannot both commit.
 */
export function appendModerationStep(
  prisma: Pick<PrismaService, '$transaction'>,
  tenantId: string,
  actorId: string,
  reportId: string,
  req: ModerationStepRequest,
): Promise<CommModerationStepResponseDto>;
export function appendModerationStep<R>(
  prisma: Pick<PrismaService, '$transaction'>,
  tenantId: string,
  actorId: string,
  reportId: string,
  req: ModerationStepRequest,
  hooks: ModerationStepEffect<R>,
): Promise<R>;
export async function appendModerationStep<R>(
  prisma: Pick<PrismaService, '$transaction'>,
  tenantId: string,
  actorId: string,
  reportId: string,
  req: ModerationStepRequest,
  hooks?: ModerationStepEffect<R>,
): Promise<CommModerationStepResponseDto | R> {
  const digest = stepDigest({
    reportId,
    kind: req.kind,
    outcome: req.outcome,
    reasons: req.reasons,
    detail: stepDetail(req),
  });
  try {
    return await prisma.$transaction(async (tx) => {
      // Every refusal up to the first write releases the caller's intent id.
      const before = await beforeWrite(async () => {
        await lockCase(tx, tenantId, reportId);
        const schoolId = await req.authority?.(tx);
        const replay = await tx.comm_moderation_steps.findFirst({
          where: { tenant_id: tenantId, intent_id: req.intentId },
        });
        if (replay) {
          if (replay.request_digest !== digest || replay.actor_id !== actorId) {
            throw new ConflictException(MODERATION_INTENT_REUSED);
          }
          const replayed = toStepResponse(replay);
          const answer: CommModerationStepResponseDto | R = hooks
            ? await hooks.replay(tx, replayed)
            : replayed;
          return { answer };
        }
        const found = await loadModerationCase(tx, tenantId, reportId, actorId);
        if (!found) throw new NotFoundException(MODERATION_CASE_UNAVAILABLE);
        assertReviewedVersion(req, found);
        assertStepAllowed(actorId, req, found);
        if (hooks) await hooks.atEffect(tx, found);
        return { found, schoolId };
      });
      if ('answer' in before) return before.answer as R;
      const { found, schoolId } = before;
      const row = await tx.comm_moderation_steps.create({
        data: {
          tenant_id: tenantId,
          report_id: reportId,
          seq: found.steps.length + 1,
          kind: req.kind,
          outcome: req.outcome,
          actor_id: actorId,
          capability: req.capability,
          conflict_checked_at: new Date(),
          reasons: req.reasons,
          intent_id: req.intentId,
          request_digest: digest,
          named_version_ids: req.namedVersionIds ?? [],
        },
      });
      const step = toStepResponse(row);
      const done = hooks ? await hooks.effect(tx, step, found) : null;
      await tx.audit_logs.create({
        data: {
          tenant_id: tenantId,
          user_id: actorId,
          ...(schoolId ? { school_id: schoolId } : {}),
          action: 'CREATE',
          resource_type: 'comm_moderation_step',
          resource_id: row.id,
          changes: {
            kind: row.kind,
            outcome: row.outcome,
            seq: row.seq,
            ...(done ? { detail: done.audit } : {}),
          },
          status: 'success',
        },
      });
      return done ? done.response : step;
    });
  } catch (err) {
    if ((err as { code?: string }).code === 'P2002') {
      // The unique key refused the insert, so nothing was written.
      throw Object.assign(new ConflictException(MODERATION_CONCURRENT_STEP), {
        provenNoEffect: true as const,
      });
    }
    throw err;
  }
}

/** Request detail bound into the intent, so other content is refused. */
function stepDetail(req: ModerationStepRequest): unknown {
  const named =
    req.namedVersionIds && req.namedVersionIds.length > 0
      ? { named_version_ids: [...req.namedVersionIds].sort() }
      : req.detail;
  return req.reviewedVersion === undefined
    ? named
    : { reviewed_version: req.reviewedVersion, content: named ?? null };
}

/** One writer per case at a time, until the transaction ends. */
async function lockCase(
  tx: Prisma.TransactionClient,
  tenantId: string,
  reportId: string,
): Promise<void> {
  await tx.$queryRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${`comm-moderation:${tenantId}:${reportId}`}, 0))::text`,
  );
}

function assertReviewedVersion(
  req: ModerationStepRequest,
  found: ModerationCase,
): void {
  if (req.reviewedVersion === undefined) return;
  const current = found.steps.reduce((max, step) => Math.max(max, step.seq), 0);
  if (current !== req.reviewedVersion) {
    throw new ConflictException(MODERATION_CASE_CHANGED);
  }
}

function assertStepAllowed(
  actorId: string,
  req: ModerationStepRequest,
  found: ModerationCase,
): void {
  if (!isStepAllowedInState(req.kind, deriveModerationState(found.steps))) {
    throw new ConflictException(MODERATION_STEP_NOT_ALLOWED);
  }
  if (req.kind === 'APPEAL') {
    // Only the author of the decided message may appeal; no reviewer capability.
    if (actorId !== found.parties.senderId) {
      throw new ForbiddenException(MODERATION_APPEAL_NOT_PARTY);
    }
    return;
  }
  if (isConflictedActor(actorId, found.parties)) {
    throw new ForbiddenException(MODERATION_ACTOR_CONFLICTED);
  }
  if (req.kind === 'OUTCOME' && isDecisionActor(actorId, found.steps)) {
    throw new ForbiddenException(MODERATION_REVIEWER_NOT_INDEPENDENT);
  }
  if (req.kind === 'RESTRICTION' && isDecisionActor(actorId, found.steps)) {
    throw new ForbiddenException(MODERATION_REVIEWER_NOT_INDEPENDENT);
  }
  if (req.kind === 'RESTRICTION' && isTriageActor(actorId, found.steps)) {
    throw new ForbiddenException(MODERATION_TRIAGE_ACTOR_CANNOT_RESTRICT);
  }
}
