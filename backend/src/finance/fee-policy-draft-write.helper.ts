import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { writeFeePolicyAudit } from './fee-policy-audit.helper';
import { feePolicyWriteScopeWhere } from './fee-policy-scope.helper';

/**
 * Applies one revision-guarded draft edit and its UPDATE audit row in one
 * transaction. A stale revision or a lost race rolls the audit row back too.
 */
export async function persistFeePolicyDraftUpdate(
  prisma: PrismaService,
  args: {
    id: string;
    tenantId: string;
    userId: string;
    scope: ActorOrganizationScope | undefined;
    draft: { policy_id: string; revision: number; status: string };
    patch: Partial<Prisma.fee_policy_versionsUncheckedUpdateManyInput>;
  },
): Promise<void> {
  const { id, tenantId, userId, scope, draft, patch } = args;
  await prisma.$transaction(async (tx) => {
    const written = await tx.fee_policy_versions.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        status: 'draft',
        revision: draft.revision,
        ...feePolicyWriteScopeWhere(scope),
      },
      data: {
        ...patch,
        revision: { increment: 1 },
        updated_by: userId,
        // The column has no Prisma @updatedAt (schema parity with the migration),
        // so the write sets it explicitly.
        updated_at: new Date(),
      },
    });
    if (written.count !== 1) {
      throw new ConflictException('Fee policy draft changed; reload and retry');
    }
    await writeFeePolicyAudit(tx, {
      action: 'UPDATE',
      operation: 'update-fee-policy-draft',
      userId,
      row: {
        id,
        tenant_id: tenantId,
        policy_id: draft.policy_id,
        revision: draft.revision + 1,
        status: draft.status,
      },
      fields: Object.keys(patch),
    });
  });
}
