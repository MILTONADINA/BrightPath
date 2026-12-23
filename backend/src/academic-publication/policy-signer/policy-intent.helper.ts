import { isUUID } from 'class-validator';
import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../../common/errors';
import { PrismaService } from '../../prisma/prisma.service';
import { effectDigest } from '../academic-publication-intent.helper';
import type { AcademicPolicyActor } from '../academic-publication-policy-actor.helper';
import { policyConflict, policyScope } from './policy-write.helper';

type Db = Prisma.TransactionClient;
type PolicyOperation = 'academic.policy.draft' | 'academic.policy.sign';

export type RequestHeaders = Record<string, string | string[] | undefined>;

/** PPS-5: the header the global IdempotencyInterceptor also reads, as a UUID. */
export function policyIntentId(headers: RequestHeaders): string {
  const key = headers['idempotency-key'] ?? headers['x-idempotency-key'];
  if (typeof key !== 'string' || !isUUID(key)) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REQUIRED,
      'A UUID Idempotency-Key header is required',
    );
  }
  return key.toLowerCase();
}

/**
 * PPS-5: run `effect` at most once for (tenant, school, operation, actor, key),
 * recording the intent in the same serializable transaction. A replay reads the
 * original row back inside the same scope.
 */
export async function runPolicyIntentOnce(
  prisma: PrismaService,
  actor: AcademicPolicyActor,
  operation: PolicyOperation,
  intentId: string,
  payload: unknown,
  effect: (tx: Db) => Promise<{ id: string }>,
) {
  const intent = {
    ...policyScope(actor),
    operation_id: operation,
    actor_id: actor.actorId,
    intent_id: intentId,
  };
  const digest = effectDigest({ operation, payload });
  const replay = async () => {
    const prior = await prisma.academic_publication_intents.findFirst({
      where: intent,
    });
    if (!prior) return null;
    if (prior.effect_digest !== digest) {
      throw new DomainException(
        ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
        'This Idempotency-Key was already used for a different request',
      );
    }
    return prisma.academic_publication_policies.findFirstOrThrow({
      where: { ...policyScope(actor), id: prior.result_ref },
    });
  };

  const original = await replay();
  if (original) return original;
  try {
    return await prisma.$transaction(
      async (tx) => {
        const row = await effect(tx);
        await tx.academic_publication_intents.create({
          data: { ...intent, effect_digest: digest, result_ref: row.id },
        });
        return row;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (
      !(error instanceof Prisma.PrismaClientKnownRequestError) ||
      (error.code !== 'P2002' && error.code !== 'P2034')
    )
      throw error;
    const raced = await replay();
    if (raced) return raced;
    throw policyConflict();
  }
}
