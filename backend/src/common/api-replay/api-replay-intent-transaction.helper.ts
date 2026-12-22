/**
 * BPB-API-REPLAY FR-001..FR-005 / FR-008 / US-56.1 — the intent primitive.
 *
 * The reservation, the business effect and the completion record commit in ONE
 * PostgreSQL transaction:
 *  - kill before commit  -> the whole transaction rolls back: no business,
 *    audit or idempotency state (FR-004);
 *  - kill after commit   -> the completion row is durable; a retry on another
 *    instance reads it and returns the sole existing result (FR-004);
 *  - a racing duplicate  -> blocks on the primary-key insert until the winner
 *    commits, then observes the stored result (FR-003). A process lock is never
 *    the correctness mechanism (FR-002).
 * The response is released only after the transaction (and so the completion
 * record) has committed. An operation that cannot declare its whole identity is
 * refused before any write (FR-001). After permitted cleanup the per-table
 * unique(tenant_id, intent_id) backstop turns an old request into a typed stale
 * refusal instead of a second effect (FR-008, O-56-1).
 */
import { Prisma } from '@prisma/client';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { admitReplayOperation } from '../graph-api-replay-policy-helper';
import type { ApiReplayPolicyDeclaration } from './api-replay-policy.decorator';
import {
  type ApiReplayAdmittedConfig,
  retainUntilFor,
} from './api-replay-window.config';
import {
  baseVersionsSatisfied,
  replayActionFor,
  type StoredReplayState,
} from './api-replay-semantics.helper';
import { apiReplayIndeterminate } from './api-replay-timeout.helper';

export interface ApiReplayIntentBinding {
  readonly tenantId: string;
  readonly organizationId: string | null;
  readonly intentId: string;
  readonly idempotencyKey: string;
  /** Versioned canonical digest (idempotencyFingerprint) of effect inputs. */
  readonly semanticDigest: string;
  readonly baseVersions: Readonly<Record<string, string | number>>;
}

export type ApiReplayTx = Prisma.TransactionClient;

export interface ApiReplayIntentClient {
  $transaction<T>(fn: (tx: ApiReplayTx) => Promise<T>): Promise<T>;
  idempotency_keys: Pick<
    Prisma.TransactionClient['idempotency_keys'],
    'findFirst'
  >;
}

export interface ApiReplayIntentResult<T> {
  readonly replayed: boolean;
  readonly body: T;
}

type StoredEnvelope = { __apiReplay: 1; body: unknown };

export function apiReplayStorageKey(tenantId: string, key: string): string {
  return `api-replay:v1:${tenantId}:${key}`;
}

function refuse(
  code: ErrorCode,
  message: string,
  details?: Record<string, unknown>,
): never {
  throw new DomainException(code, message, details);
}

function isUniqueViolation(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002'
  );
}

/** The effect table's unique(tenant_id, intent_id) backstop, by fields or name. */
function isIntentBackstop(err: unknown): boolean {
  if (!isUniqueViolation(err)) return false;
  const target = (err as Prisma.PrismaClientKnownRequestError).meta?.target;
  if (Array.isArray(target)) return target.includes('intent_id');
  return typeof target === 'string' && /_intent_key$|intent_id/.test(target);
}

export async function runApiReplayIntent<T>(
  prisma: ApiReplayIntentClient,
  cfg: ApiReplayAdmittedConfig,
  policy: ApiReplayPolicyDeclaration,
  binding: ApiReplayIntentBinding,
  effect: (tx: ApiReplayTx) => Promise<T>,
  now: Date = new Date(),
): Promise<ApiReplayIntentResult<T>> {
  const admission = admitReplayOperation({
    catalogueOperationId: policy.catalogueOperationId,
    intentId: binding.intentId,
    idempotencyKey: binding.idempotencyKey,
    digestVersion: policy.digestVersion,
    tenantId: binding.tenantId,
    schoolId: binding.organizationId,
    schoolScoped: policy.schoolScoped,
    baseVersions: binding.baseVersions,
    semantic: policy.semantic,
    clientPolicy: policy.clientPolicy,
    // A provider effect gets its effect_id from the effect boundary itself.
    effectId:
      policy.semantic === 'PROVIDER_EFFECT' ? 'issued-at-boundary' : undefined,
  });
  if (
    !admission.admitted ||
    !baseVersionsSatisfied(policy.semantic, binding.baseVersions)
  ) {
    refuse(
      ErrorCode.IDEMPOTENCY_KEY_UNSUPPORTED,
      'This operation declares no complete idempotency contract',
    );
  }
  const retainUntil = retainUntilFor(cfg, now);
  if (!retainUntil) {
    refuse(
      ErrorCode.IDEMPOTENCY_WINDOW_NOT_CONFIGURED,
      'The replay window or retention is not admitted',
    );
  }
  const key = apiReplayStorageKey(binding.tenantId, binding.idempotencyKey);
  let reservationCollided = false;
  try {
    const body = await prisma.$transaction(async (tx) => {
      await tx.idempotency_keys
        .create({
          data: {
            key,
            method: 'INTENT',
            path: policy.catalogueOperationId,
            tenant_id: binding.tenantId,
            organization_id: binding.organizationId,
            catalogue_operation_id: policy.catalogueOperationId,
            intent_id: binding.intentId,
            semantic_digest: binding.semanticDigest,
            digest_version: policy.digestVersion,
            state: 'PENDING',
            expires_at: retainUntil,
            retain_until: retainUntil,
          },
        })
        .catch((err: unknown) => {
          reservationCollided = isUniqueViolation(err);
          throw err;
        });
      const result = await effect(tx);
      const envelope: StoredEnvelope = { __apiReplay: 1, body: result ?? null };
      await tx.idempotency_keys.update({
        where: { key, tenant_id: binding.tenantId },
        data: {
          state: 'COMPLETED',
          status_code: 200,
          response: envelope as Prisma.InputJsonValue,
        },
      });
      return result;
    });
    return { replayed: false, body };
  } catch (err) {
    if (reservationCollided)
      return existingIdentity<T>(prisma, policy, binding, key, now);
    if (isIntentBackstop(err)) {
      // Identity cleaned up but the business row still holds this intent: an
      // old request must never silently create a new effect.
      refuse(
        ErrorCode.IDEMPOTENCY_REQUEST_STALE,
        'This request was already used; start a new request',
      );
    }
    throw err;
  }
}

async function existingIdentity<T>(
  prisma: ApiReplayIntentClient,
  policy: ApiReplayPolicyDeclaration,
  binding: ApiReplayIntentBinding,
  key: string,
  now: Date,
): Promise<ApiReplayIntentResult<T>> {
  const row = await prisma.idempotency_keys.findFirst({
    where: { key, tenant_id: binding.tenantId },
    select: {
      state: true,
      response: true,
      semantic_digest: true,
      digest_version: true,
      catalogue_operation_id: true,
      organization_id: true,
      expires_at: true,
    },
  });
  if (!row) {
    // The colliding identity vanished (reaped) between insert and read: fail closed.
    refuse(
      ErrorCode.IDEMPOTENCY_STORAGE_UNAVAILABLE,
      'The request identity could not be read; retry later',
    );
  }
  const digestMatches =
    row.semantic_digest === binding.semanticDigest &&
    row.digest_version === policy.digestVersion &&
    row.catalogue_operation_id === policy.catalogueOperationId &&
    (row.organization_id ?? null) === binding.organizationId;
  // FR-005: an expired PENDING reservation is not proof the effect did not
  // run, and it is never taken over. It becomes INDETERMINATE and the retry
  // is routed to reconciliation.
  let state = (row.state ?? 'INDETERMINATE') as StoredReplayState;
  if (state === 'PENDING') {
    const expiresAt = row.expires_at;
    const expired =
      !(expiresAt instanceof Date) || expiresAt.getTime() <= now.getTime();
    if (expired) {
      await prisma.$transaction(async (tx) => {
        await tx.idempotency_keys.update({
          where: { key, tenant_id: binding.tenantId },
          data: { state: 'INDETERMINATE' },
        });
      });
      state = 'INDETERMINATE';
    }
  }
  const action = replayActionFor(policy.semantic, {
    state,
    digestMatches,
  });
  switch (action) {
    case 'CONFLICT':
      return refuse(
        ErrorCode.IDEMPOTENCY_KEY_CONFLICT,
        'This request was already used with different details',
      );
    case 'IN_PROGRESS':
      return refuse(
        ErrorCode.IDEMPOTENCY_REQUEST_IN_PROGRESS,
        'This request is still being processed',
      );
    case 'RECONCILE':
      throw apiReplayIndeterminate(policy, binding.intentId);
    case 'RETURN_STORED': {
      const envelope = row.response as StoredEnvelope | null;
      if (!envelope || envelope.__apiReplay !== 1) {
        throw apiReplayIndeterminate(policy, binding.intentId);
      }
      return { replayed: true, body: envelope.body as T };
    }
  }
}
