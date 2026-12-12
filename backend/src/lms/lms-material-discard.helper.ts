import { ConflictException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { lmsMaterialIdentityWhere } from './lms-material-authorization.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

interface DiscardTarget {
  id: string;
  tenant_id: string;
  organization_id: string;
  publication_state: string;
}

/**
 * FR-009: a material that was ever published keeps its history, so DELETE refuses it
 * (the caller withdraws instead). Only a never-published draft may be discarded.
 * Checked BEFORE any stored object is purged.
 */
export async function assertMaterialNeverPublished(
  prisma: PrismaService,
  material: DiscardTarget,
): Promise<void> {
  const published = await prisma.lms_material_publication_versions.findFirst({
    where: {
      tenant_id: material.tenant_id,
      organization_id: material.organization_id,
      material_id: material.id,
      state: 'published',
    },
    select: { id: true },
  });
  if (published || material.publication_state !== 'draft') {
    throw new DomainException(
      ErrorCode.LMS_MATERIAL_HISTORY_RETAINED,
      'A published material keeps its history. Withdraw it instead of deleting it.',
    );
  }
}

/** Delete the discarded draft row and write its audit fact in one transaction. */
export async function discardDraftMaterial(
  prisma: PrismaService,
  material: DiscardTarget,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const deleted = await tx.course_materials.deleteMany({
      where: {
        ...lmsMaterialIdentityWhere(material),
        publication_state: 'draft',
      },
    });
    if (deleted.count !== 1) {
      throw new ConflictException('Course material scope changed');
    }
    await writeAuditWithFact(tx, {
      data: {
        tenant_id: material.tenant_id,
        user_id: actorId,
        action: 'LMS_MATERIAL_DISCARDED',
        resource_type: 'LmsMaterial',
        resource_id: material.id,
        school_id: material.organization_id,
        changes: { discarded: true },
        status: 'success',
      },
    });
  });
}
