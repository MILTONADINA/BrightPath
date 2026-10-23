import { requireActorId } from '../common/require-actor-id';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireTenantId } from '../common/require-tenant-id';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import {
  PendingMigrationException,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import { isTransientTransactionConflict } from '../common/pg-error.util';
import { planIntentReplay } from '../common/graph-library-policy-helper';
import {
  logLibraryDenial,
  logLibraryOutcome,
  type LibraryDenialReason,
} from './library-observability.helper';

/** Actor id recorded for transitions made by the expiry job, not a person. */
export const LIBRARY_SYSTEM_ACTOR_ID = '00000000-0000-0000-0000-000000000000';

/**
 * INV-CONTRACT-008 - shipped code may depend only on the APPLIED schema.
 *
 * Every table this feature adds (and the columns it adds to library_reservations)
 * ships in one migration that is queued, not yet applied to a deployment. Each
 * function that touches that schema runs inside `requireAppliedSchema`, so a
 * deployment that lacks the migration answers a 503 naming it instead of an
 * opaque 500. Drop the guards when the migration joins the applied ledger.
 */
export const LIBRARY_FEATURE =
  'The library catalogue, custody and fine service';
export const LIBRARY_MIGRATION = '20261018030000_bpa_library.sql';
/** Replaces the tenant-only intent keys with (tenant, school, intent) keys. */
export const LIBRARY_INTENT_SCOPE_MIGRATION =
  '20261019130000_library_intent_school_scope.sql';

/**
 * A key mismatch is a constraint violation, not a missing relation, so
 * `requireAppliedSchema` cannot see it. When a unique violation cannot be
 * explained by a same-school replay, probe whether the ledger key is school
 * scoped; if it is not, the deployment lacks the intent-scope migration.
 */
async function assertIntentKeySchoolScoped(
  prisma: PrismaService,
): Promise<void> {
  const rows = await prisma.$queryRaw<Array<{ ok: number }>>(Prisma.sql`
    SELECT 1 AS ok
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY (c.conkey)
     WHERE n.nspname = 'public' AND t.relname = 'library_intents'
       AND c.contype = 'p' AND a.attname = 'organization_id'`);
  if (rows.length === 0) {
    throw new PendingMigrationException(
      LIBRARY_FEATURE,
      LIBRARY_INTENT_SCOPE_MIGRATION,
    );
  }
}

export interface LibraryActor {
  readonly tenantId: string;
  readonly userId: string;
}
export type LibraryTx = Prisma.TransactionClient;
export type LibraryClient = PrismaService | LibraryTx;

/** The verified principal only; nothing about scope is read from a body. */
export function libraryActor(req: {
  user?: { tenant_id?: string; sub?: string };
}): LibraryActor {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    userId: requireActorId(req.user?.sub),
  };
}

export function assertLibraryActor(actor: LibraryActor): void {
  if (!actor.tenantId || !actor.userId) {
    throw new ForbiddenException('Caller identity could not be resolved');
  }
}

export interface LibraryCtx {
  readonly actor: LibraryActor;
  readonly organizationId: string;
  readonly intentId: string;
}

export const libraryConflict = (code: string, message: string) =>
  new ConflictException({ code, message });
export const libraryUnprocessable = (code: string, message: string) =>
  new UnprocessableEntityException({ code, message });

/** Attempts per unit of work when PostgreSQL aborts a transaction as a deadlock victim. */
export const LIBRARY_TRANSACTION_ATTEMPTS = 2;
export const libraryRetryLater = () =>
  new ServiceUnavailableException({
    code: 'LIBRARY.TRANSACTION.RETRY',
    message:
      'The desk was busy and nothing was recorded. Try again with the same request.',
  });

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

// Redacted operational signals live in library-observability.helper.ts.
export { logLibraryOutcome };

/**
 * The uniform not-found for an id outside the caller's tenant, school or
 * standing. It is counted and logged without the id (FR-001: a redacted denial
 * log), and answers exactly like a record that does not exist.
 */
export function libraryNotFound(
  operation: string,
  actor: LibraryActor,
  message: string,
  reason: LibraryDenialReason = 'SCOPE_MISS',
  /**
   * The caller's own school, once a record has been found inside their authority.
   * A miss BEFORE that point names no school: the request resolved to nothing the
   * caller may see. A miss AFTER it (the row vanished or changed inside the
   * transaction) names the school, so the two are told apart in the denial count.
   */
  organizationId?: string,
): NotFoundException {
  logLibraryDenial(operation, reason, actor.tenantId, organizationId);
  return new NotFoundException(message);
}

// ---------------------------------------------------------------------------
// Durable intents.
// ---------------------------------------------------------------------------

export type LibraryWork<T> =
  /** `outcome` names a non-default result for the operational signal (e.g. a duplicate return). */
  | { kind: 'OK'; value: T; resultRef: string; outcome?: string }
  | { kind: 'CONFLICT'; code: string; message: string };

export const libraryOk = <T>(
  value: T,
  resultRef: string,
  outcome?: string,
): LibraryWork<T> => ({
  kind: 'OK',
  value,
  resultRef,
  ...(outcome === undefined ? {} : { outcome }),
});
export const libraryLost = (
  code: string,
  message: string,
): LibraryWork<never> => ({
  kind: 'CONFLICT',
  code,
  message,
});

const CONFLICT_REPLAY_MESSAGE =
  'This request lost to an earlier change. The attempt was kept for review.';

export interface LibraryIntentRun<T> {
  /** The first outcome of this intent, or null when it has not been seen. */
  replay(): Promise<T | null>;
  /** Execute the effect and its intent row in one transaction. */
  run(work: (tx: LibraryTx) => Promise<LibraryWork<T>>): Promise<T>;
}

/**
 * Bind one effectful mutation to its (tenant, intent) so it happens at most
 * once.
 *
 * Call `replay()` BEFORE any state-dependent check: a retry must return the
 * first outcome (the same entity, or the same conflict) even when the state it
 * was decided against has since changed - a registered copy exists now, a
 * headroom is spent, an appeal window has closed. A second request that reuses
 * the intent with different content, another actor or another operation is a
 * conflict, never a second effect. The intent row is written in the same
 * transaction as the effect, so one cannot exist without the other.
 */
export function libraryIntent<T>(
  prisma: PrismaService,
  ctx: LibraryCtx & { operation: string; input: unknown },
  load: (client: PrismaService, resultRef: string) => Promise<T>,
): LibraryIntentRun<T> {
  const tenantId = ctx.actor.tenantId;
  const digest = idempotencyFingerprint('brightpath-library-intent-v1', {
    operation: ctx.operation,
    organizationId: ctx.organizationId,
    input: ctx.input,
  });
  const incoming = {
    operation: ctx.operation,
    actorId: ctx.actor.userId,
    digest,
  };
  const key = {
    tenant_id: tenantId,
    organization_id: ctx.organizationId,
    intent_id: ctx.intentId,
  };

  const replay = (): Promise<T | null> => {
    return requireAppliedSchema(
      LIBRARY_FEATURE,
      LIBRARY_MIGRATION,
      async () => {
        const existing = await prisma.library_intents.findFirst({ where: key });
        if (!existing) return null;
        const plan = planIntentReplay(
          {
            operation: existing.operation,
            actorId: existing.actor_id,
            digest: existing.digest,
            resultId: existing.result_ref,
          },
          incoming,
        );
        if (plan.action !== 'REPLAY') {
          throw libraryConflict(
            'LIBRARY.INTENT.REUSED',
            'This intent was already used for a different request.',
          );
        }
        if (existing.outcome === 'CONFLICT') {
          throw libraryConflict(
            existing.reason ?? 'LIBRARY.CUSTODY.CONFLICT',
            CONFLICT_REPLAY_MESSAGE,
          );
        }
        if (!existing.result_ref) {
          throw libraryConflict(
            'LIBRARY.INTENT.IN_PROGRESS',
            'This request is still being processed.',
          );
        }
        return load(prisma, existing.result_ref);
      },
    );
  };

  const run = (
    work: (tx: LibraryTx) => Promise<LibraryWork<T>>,
  ): Promise<T> => {
    return requireAppliedSchema(
      LIBRARY_FEATURE,
      LIBRARY_MIGRATION,
      async () => {
        let outcome: LibraryWork<T>;
        for (let attempt = 1; ; attempt += 1) {
          try {
            outcome = await prisma.$transaction(async (tx) => {
              await tx.library_intents.create({
                data: {
                  tenant_id: tenantId,
                  organization_id: ctx.organizationId,
                  intent_id: ctx.intentId,
                  operation: ctx.operation,
                  actor_id: ctx.actor.userId,
                  digest,
                },
              });
              const result = await work(tx);
              await tx.library_intents.updateMany({
                where: key,
                data: {
                  outcome: result.kind,
                  result_ref: result.kind === 'OK' ? result.resultRef : null,
                  reason: result.kind === 'CONFLICT' ? result.code : null,
                  updated_at: new Date(),
                },
              });
              return result;
            });
            break;
          } catch (error) {
            if (isUniqueViolation(error)) {
              // A concurrent request with the same intent committed first.
              const raced = await replay();
              if (raced !== null) return raced;
              await assertIntentKeySchoolScoped(prisma);
              throw error;
            }
            if (!isTransientTransactionConflict(error)) throw error;
            // PostgreSQL broke a deadlock (or a serialization conflict) by
            // aborting THIS transaction: it left no effect, so the unit of work
            // is re-run once; a second abort is surfaced as retryable.
            if (attempt >= LIBRARY_TRANSACTION_ATTEMPTS) {
              logLibraryOutcome(
                ctx.operation,
                'retry_exhausted',
                ctx.actor,
                ctx.organizationId,
              );
              throw libraryRetryLater();
            }
            logLibraryOutcome(
              ctx.operation,
              'retried',
              ctx.actor,
              ctx.organizationId,
            );
          }
        }
        if (outcome.kind === 'CONFLICT') {
          logLibraryOutcome(
            ctx.operation,
            'conflicted',
            ctx.actor,
            ctx.organizationId,
          );
          throw libraryConflict(outcome.code, outcome.message);
        }
        logLibraryOutcome(
          ctx.operation,
          outcome.outcome ?? 'ok',
          ctx.actor,
          ctx.organizationId,
        );
        return outcome.value;
      },
    );
  };

  return { replay, run };
}

/** Replay-then-run for operations that have no state-dependent pre-check. */
export async function runLibraryIntent<T>(
  prisma: PrismaService,
  ctx: LibraryCtx & { operation: string; input: unknown },
  work: (tx: LibraryTx) => Promise<LibraryWork<T>>,
  load: (client: PrismaService, resultRef: string) => Promise<T>,
): Promise<T> {
  const intent = libraryIntent(prisma, ctx, load);
  const first = await intent.replay();
  return first !== null ? first : intent.run(work);
}

/** The audit fact is written in the effect's own transaction (BP-AUDIT-ATOMICITY-001). */
export async function appendLibraryAudit(
  tx: LibraryTx,
  ctx: LibraryCtx,
  action: string,
  resourceType: string,
  resourceId: string,
  extra: Record<string, string | number | boolean | null> = {},
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: ctx.actor.tenantId,
      // The expiry job acts as the system, which is not a user row.
      user_id:
        ctx.actor.userId === LIBRARY_SYSTEM_ACTOR_ID ? null : ctx.actor.userId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      changes: {
        organization_id: ctx.organizationId,
        intent_id: ctx.intentId,
        ...extra,
      },
      status: 'success',
    },
  });
}
