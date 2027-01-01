import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { beforeWrite } from '../common/errors/before-write.helper';
import type { SchoolGrantActor } from '../common/school-grant-actor.helper';
import {
  isUniqueViolation,
  lifecycleRequestDigest,
  replayOrRefuse,
} from '../tenancy-lifecycle/tenancy-lifecycle-intent.helper';

/** Called under the school grant lock. A scoped lookup never discloses another
 * actor's outcome; the tenant-wide unique constraint still refuses a collision. */
export async function retentionIntent(
  tx: Prisma.TransactionClient,
  actor: SchoolGrantActor,
  schoolId: string,
  operation: 'draft' | 'publish' | 'terminate' | 'keep',
  dto: { intent_id: string },
) {
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: schoolId,
    principal_id: actor.userId,
  };
  const where = { ...scope, intent_id: dto.intent_id };
  const digest = lifecycleRequestDigest(operation, { ...dto, ...scope });
  const prior = await beforeWrite(async () =>
    replayOrRefuse(
      await tx.sync_retention_intents.findFirst({ where }),
      digest,
    ),
  );
  return {
    prior: prior?.outcome_id,
    digest,
    async record(outcomeId: string) {
      try {
        await tx.sync_retention_intents.create({
          data: {
            ...where,
            operation,
            request_digest: digest,
            outcome_id: outcomeId,
          },
        });
      } catch (error) {
        if (isUniqueViolation(error))
          throw new ConflictException('Intent already used');
        throw error;
      }
    },
  };
}
