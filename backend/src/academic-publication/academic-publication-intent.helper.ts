import { checkAcademicWrite } from './academic-write-authority.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicActor } from './academic-publication-actor.helper';
import { appendAuditFact } from '../audit/integrity/audit-fact-writer.helper';
import { userMutationFact } from '../audit/integrity/user-mutation-fact.helper';

type Db = Prisma.TransactionClient;

/**
 * ZERO_OR_ONE effect cardinality (FR-017, INV-CONC-002/008): an effect is bound
 * to (tenant, school, operation, actor, intent_id) and the digest of its
 * semantic payload. A replay with the same digest returns the original result;
 * the same intent with a different payload is refused.
 */
export function effectDigest(payload: unknown): string {
  return createHash('sha256').update(stableJson(payload)).digest('hex');
}

function stableJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value ?? null);
  }
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`).join(',')}}`;
}

async function findIntent(
  db: Db,
  actor: AcademicActor,
  intentId: string,
  digest: string,
): Promise<string | null> {
  const row = await db.academic_publication_intents.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      operation_id: actor.operation,
      actor_id: actor.actorId,
      intent_id: intentId,
    },
    select: { effect_digest: true, result_ref: true },
  });
  if (!row) return null;
  if (row.effect_digest !== digest) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      'This intent was already used for a different request',
    );
  }
  return row.result_ref;
}

function isUniqueOrSerializationFailure(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === 'P2002' || error.code === 'P2034')
  );
}

/**
 * Run `effect` at most once for this intent, inside one school-serialized
 * transaction that also records the intent. `effect` returns the id of the
 * row that represents the outcome; `load` turns that id into the response.
 * `guard` (pre-transaction refusals that may persist conflict evidence) runs
 * only when the intent is new, so a replay always returns the original
 * outcome even after the grade has moved on.
 */
export async function runAcademicIntentOnce<T>(
  prisma: PrismaService,
  actor: AcademicActor,
  intentId: string,
  payload: unknown,
  effect: (tx: Db) => Promise<string>,
  load: (resultRef: string) => Promise<T>,
  guard?: () => Promise<void>,
  isolationLevel: Prisma.TransactionIsolationLevel = Prisma
    .TransactionIsolationLevel.ReadCommitted,
): Promise<T> {
  const digest = effectDigest({ operation: actor.operation, payload });
  // Preliminary guards may record durable conflict evidence. Never mark those
  // refusals as effect-free or run them for an already recorded intent.
  if (guard && !(await findIntent(prisma, actor, intentId, digest)))
    await guard();
  try {
    const resultRef = await prisma.$transaction(
      async (tx) => {
        await checkAcademicWrite(tx, actor);
        const prior = await beforeWrite(() =>
          findIntent(tx, actor, intentId, digest),
        );
        if (prior) return prior;
        const ref = await effect(tx);
        await tx.academic_publication_intents.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: actor.organizationId,
            operation_id: actor.operation,
            actor_id: actor.actorId,
            intent_id: intentId,
            effect_digest: digest,
            result_ref: ref,
          },
        });
        // Required audit fact, atomic with the effect: ids only, never a
        // score, learner name or reason text (FR-018, INV-SEC-004/005).
        await tx.audit_logs.create({
          data: {
            tenant_id: actor.tenantId,
            school_id: actor.organizationId,
            user_id: actor.actorId,
            action: actor.operation,
            resource_type: 'AcademicPublication',
            resource_id: ref,
            changes: { operation: actor.operation, intent_id: intentId },
            status: 'success',
          },
        });
        // The chained fact, in the same transaction (feature 15 FR-003).
        await appendAuditFact(
          tx,
          userMutationFact({
            tenantId: actor.tenantId,
            organizationId: actor.organizationId,
            operation: actor.operation,
            actorId: actor.actorId,
            intentId,
            targetRef: `academic_publication:${ref}`,
          }),
        );
        return ref;
      },
      { isolationLevel },
    );
    return load(resultRef);
  } catch (error) {
    if (!isUniqueOrSerializationFailure(error)) throw error;
    const raced = await prisma.$transaction(
      async (tx) => {
        await checkAcademicWrite(tx, actor);
        return findIntent(tx, actor, intentId, digest);
      },
      { isolationLevel },
    );
    if (raced) return load(raced);
    throw new DomainException(
      ErrorCode.GRADE_CONCURRENT_CHANGE,
      'Another change to this grade committed first; reload and retry',
    );
  }
}
