import { createHash } from 'node:crypto';
import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { PrismaService } from '../../prisma/prisma.service';

/**
 * Feature 20 ZERO_OR_ONE effect contract (API Requirements "Idempotency
 * transport"). The shared IdempotencyInterceptor dedups the Idempotency-Key for
 * 24 h; this helper is the database backstop beyond that horizon: the body
 * `intent_id` is unique per (tenant_id, intent_id) in `ict_admin_intents`, and
 * the intent row commits in the SAME transaction as the effect and its audit
 * fact, so a replay can never produce a second effect. The same intent with a
 * different operation, leaf, actor or semantic digest is a conflict (409).
 */
export type IctIntentOperation =
  | 'ict.service.create'
  | 'ict.service.update'
  | 'ict.integration.propose'
  | 'ict.integration.review'
  | 'ict.integration.apply';

export interface IctIntentRef {
  tenantId: string;
  organizationId: string;
  actorId: string;
  intentId: string;
  operation: IctIntentOperation;
  digest: string;
}

/** Stable SHA-256 over the semantic body (keys sorted, intent_id excluded). */
export function ictSemanticDigest(body: Record<string, unknown>): string {
  const canonical = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(canonical);
    if (value && typeof value === 'object') {
      return Object.keys(value as Record<string, unknown>)
        .filter((key) => key !== 'intent_id')
        .sort()
        .reduce<Record<string, unknown>>((acc, key) => {
          const v = (value as Record<string, unknown>)[key];
          if (v !== undefined) acc[key] = canonical(v);
          return acc;
        }, {});
    }
    return value;
  };
  return createHash('sha256')
    .update(JSON.stringify(canonical(body)))
    .digest('hex');
}

function intentConflict(): DomainException {
  return new DomainException(
    ErrorCode.ICT_INTENT_CONFLICT,
    'This intent was already used for a different request.',
  );
}

async function replayOrConflict<T>(
  prisma: PrismaService,
  ref: IctIntentRef,
  replay: (resourceId: string) => Promise<T>,
): Promise<T | undefined> {
  const prior = await prisma.ict_admin_intents.findFirst({
    where: { tenant_id: ref.tenantId, intent_id: ref.intentId },
    select: {
      operation: true,
      organization_id: true,
      created_by: true,
      intent_digest: true,
      resource_id: true,
    },
  });
  if (!prior) return undefined;
  const same =
    prior.operation === ref.operation &&
    prior.organization_id === ref.organizationId &&
    prior.created_by === ref.actorId &&
    prior.intent_digest === ref.digest;
  if (!same) throw intentConflict();
  return replay(prior.resource_id);
}

function isIntentKeyViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002' &&
    JSON.stringify(error.meta ?? {}).includes('intent')
  );
}

/**
 * Runs `effect` at most once per (tenant, intent). `effect` must write its row
 * and its audit fact through the supplied transaction client.
 */
export async function runIctIntent<T>(
  prisma: PrismaService,
  ref: IctIntentRef,
  effect: (
    tx: Prisma.TransactionClient,
  ) => Promise<{ resourceId: string; result: T }>,
  replay: (resourceId: string) => Promise<T>,
): Promise<T> {
  const replayed = await replayOrConflict(prisma, ref, replay);
  if (replayed !== undefined) return replayed;
  try {
    return await prisma.$transaction(async (tx) => {
      const out = await effect(tx);
      await tx.ict_admin_intents.create({
        data: {
          tenant_id: ref.tenantId,
          organization_id: ref.organizationId,
          intent_id: ref.intentId,
          operation: ref.operation,
          intent_digest: ref.digest,
          resource_id: out.resourceId,
          created_by: ref.actorId,
        },
      });
      return out.result;
    });
  } catch (error) {
    if (!isIntentKeyViolation(error)) throw error;
    const raced = await replayOrConflict(prisma, ref, replay);
    if (raced === undefined) throw intentConflict();
    return raced;
  }
}

const IDEMPOTENCY_KEY_PATTERN = /^[\x21-\x7e]{8,255}$/;

/**
 * Every ICT admin mutation requires the Idempotency-Key header (SECURITY_SPEC
 * 1.5; the legacy X-Idempotency-Key is accepted, as by the interceptor).
 */
export function requireIctIdempotencyKey(
  key?: string,
  legacyKey?: string,
): string {
  const value = key ?? legacyKey;
  if (!value || !IDEMPOTENCY_KEY_PATTERN.test(value)) {
    throw new BadRequestException('Idempotency-Key header is required');
  }
  return value;
}
