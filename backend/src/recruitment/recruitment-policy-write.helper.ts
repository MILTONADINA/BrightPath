import type { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { refusalsWriteNothing } from './recruitment-no-effect.helper';
import {
  policyIntentDigest,
  scopedPolicyWhere,
  type PolicyRow,
} from './recruitment-policy-model.helper';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

export interface PolicyIntent {
  intentId: string;
  operation: 'policy.draft' | 'policy.publish';
  policyId: string | null;
  payload: unknown;
  /** Read again before a stored answer is returned. */
  beforeReplay?: (
    tx: Prisma.TransactionClient,
    row: PolicyRow,
  ) => Promise<void>;
}

/** Tenant- and school-scoped reload; out of scope or missing answers 404 without disclosure. */
export async function reloadPolicy(
  db: Pick<Prisma.TransactionClient, 'recruitment_policy_versions'>,
  actor: RequisitionActor,
  id: string,
): Promise<PolicyRow> {
  const row = await db.recruitment_policy_versions.findFirst({
    where: scopedPolicyWhere(actor, id),
  });
  if (!row) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Policy version not found',
    );
  }
  return row;
}

async function replayedPolicyId(
  db: Pick<Prisma.TransactionClient, 'recruitment_policy_intents'>,
  actor: RequisitionActor,
  intent: PolicyIntent,
  digest: string,
): Promise<string | null> {
  const row = await db.recruitment_policy_intents.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: intent.intentId },
    select: {
      operation: true,
      digest: true,
      policy_id: true,
      actor_user_id: true,
    },
  });
  if (!row) return null;
  if (
    row.operation !== intent.operation ||
    row.digest !== digest ||
    row.actor_user_id !== actor.userId
  ) {
    throw new DomainException(
      ErrorCode.RECRUITMENT_INTENT_CONFLICT,
      'This intent was already used for a different request',
    );
  }
  return row.policy_id;
}

/**
 * Durable intent wrapper for policy draft and publish. The write, its intent row
 * and its audit row commit or roll back together; a replay (or a race loser
 * after a unique violation) returns what the winning intent produced.
 */
export async function runPolicyIntent(
  prisma: PrismaService,
  audit: AuditService,
  actor: RequisitionActor,
  intent: PolicyIntent,
  write: (tx: Prisma.TransactionClient) => Promise<PolicyRow>,
): Promise<PolicyRow> {
  const digest = policyIntentDigest(
    intent.operation,
    intent.policyId,
    intent.payload,
  );
  try {
    return await prisma.$transaction((tx) =>
      refusalsWriteNothing(async () => {
        const replayId = await replayedPolicyId(tx, actor, intent, digest);
        if (replayId) {
          const stored = await reloadPolicy(tx, actor, replayId);
          await intent.beforeReplay?.(tx, stored);
          return stored;
        }
        const row = await write(tx);
        await tx.recruitment_policy_intents.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: row.organization_id,
            intent_id: intent.intentId,
            operation: intent.operation,
            digest,
            policy_id: row.id,
            actor_user_id: actor.userId,
          },
        });
        await audit.logAwait(
          {
            tenantId: actor.tenantId,
            userId: actor.userId,
            action: intent.operation === 'policy.draft' ? 'CREATE' : 'UPDATE',
            resourceType: 'recruitment_policy_version',
            resourceId: row.id,
          },
          { tx },
        );
        return row;
      }),
    );
  } catch (error) {
    if ((error as { code?: string }).code !== 'P2002') throw error;
    const winnerId = await replayedPolicyId(prisma, actor, intent, digest);
    if (!winnerId) {
      throw new DomainException(
        ErrorCode.RECRUITMENT_INTENT_CONFLICT,
        'The policy changed while it was being written',
      );
    }
    return reloadPolicy(prisma, actor, winnerId);
  }
}

/** The school's latest PUBLISHED policy version, or null: no default is ever supplied (LB-07). */
export async function publishedPolicyOf(
  db: Pick<Prisma.TransactionClient, 'recruitment_policy_versions'>,
  tenantId: string,
  organizationId: string,
): Promise<PolicyRow | null> {
  return db.recruitment_policy_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      status: 'published',
    },
    orderBy: { version_no: 'desc' },
  });
}
