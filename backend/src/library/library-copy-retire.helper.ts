import { ConflictException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import { auditLibraryMutation } from './library-audit.helper';
import { resolveLibraryActorScope } from './library-organization-scope.helper';
import { libraryIntentDigest, runLibraryIntent } from './library-intent.helper';

/**
 * US-23.2 / BP-LIBRARY-COPY-REGISTER-001 (FR-012). Retiring a copy is a
 * compare-and-set on the custody version and refuses while a loan bound to the
 * copy is open, so retirement never silently closes an outstanding loan. The
 * retirement and its custody event commit with the intent record (FR-003).
 */
export async function retireLibraryCopy(
  prisma: PrismaService,
  args: {
    id: string;
    expectedVersion: number;
    intentId: string;
    tenantId: string;
    actorUserId: string;
  },
) {
  const { id, expectedVersion, intentId, tenantId, actorUserId } = args;
  const scope = await resolveLibraryActorScope(prisma, tenantId, actorUserId, [
    'admin',
    'librarian',
  ]);
  return prisma.$transaction(async (tx) => {
    const copy = await tx.library_copies.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...requiredOrganizationRecordScopeWhere(scope),
      },
    });
    if (!copy) throw new NotFoundException('Copy not found');
    return runLibraryIntent(
      tx,
      {
        tenantId,
        organizationId: copy.organization_id,
        operation: 'copy.retire',
        intentId,
      },
      libraryIntentDigest('copy.retire', {
        id,
        expected_version: expectedVersion,
      }),
      async () => {
        if (copy.status === 'retired') {
          throw new ConflictException('Copy is already retired');
        }
        if (copy.custody_version !== expectedVersion) {
          throw new ConflictException('Copy custody changed; reload and retry');
        }
        const openLoans = await tx.library_borrowings.count({
          where: { tenant_id: tenantId, copy_id: id, returned_date: null },
        });
        if (openLoans > 0) {
          throw new ConflictException(
            'Copy has an open loan and cannot be retired',
          );
        }
        const nextVersion = expectedVersion + 1;
        const now = new Date();
        const result = await tx.library_copies.updateMany({
          where: {
            id,
            tenant_id: tenantId,
            organization_id: copy.organization_id,
            status: 'available',
            custody_version: expectedVersion,
          },
          data: {
            status: 'retired',
            custody_version: nextVersion,
            retired_at: now,
            updated_at: now,
          },
        });
        if (result.count !== 1) {
          throw new ConflictException('Copy custody changed; reload and retry');
        }
        await tx.library_copy_custody.create({
          data: {
            tenant_id: tenantId,
            copy_id: id,
            version: nextVersion,
            event: 'retired',
            condition: copy.condition,
            recorded_by: actorUserId,
          },
        });
        await auditLibraryMutation(tx, {
          tenantId,
          actorUserId,
          schoolId: copy.organization_id,
          action: 'UPDATE',
          resourceType: 'LibraryCopy',
          resourceId: id,
          changes: { operation: 'copy.retire' },
        });
        const retired = await tx.library_copies.findFirst({
          where: { id, tenant_id: tenantId },
        });
        if (!retired) throw new NotFoundException('Copy not found');
        return retired;
      },
      (resourceId) =>
        tx.library_copies.findFirst({
          where: { id: resourceId, tenant_id: tenantId },
        }),
    );
  });
}
