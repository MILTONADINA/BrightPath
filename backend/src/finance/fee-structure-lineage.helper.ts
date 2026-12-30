import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

/**
 * features/feature-19 FR-019.a: the lineage a structure takes when a person
 * records that it replaces another one of the same school and year. It is the
 * id of the first structure of that chain.
 */
export async function replacementLineage(
  tx: Prisma.TransactionClient,
  tenantId: string,
  target: { organizationId: string | null; academicYearId: string },
  replacedId: string,
): Promise<string> {
  const replaced = await tx.fee_structures.findFirst({
    where: {
      id: replacedId,
      tenant_id: tenantId,
      academic_year_id: target.academicYearId,
      OR: [
        { organization_id: target.organizationId },
        { organization_id: null },
      ],
    },
    select: { id: true, lineage_id: true },
  });
  if (!replaced) {
    throw new NotFoundException('The replaced fee structure was not found');
  }
  return replaced.lineage_id ?? replaced.id;
}

/**
 * Records the relation on an existing structure, once. Structures already
 * recorded as replacing this one follow it into the older chain.
 */
export async function recordReplacement(
  tx: Prisma.TransactionClient,
  tenantId: string,
  current: {
    id: string;
    lineage_id: string | null;
    organization_id: string | null;
    academic_year_id: string;
  },
  replacedId: string,
): Promise<string> {
  const lineage = await replacementLineage(
    tx,
    tenantId,
    {
      organizationId: current.organization_id,
      academicYearId: current.academic_year_id,
    },
    replacedId,
  );
  if (current.lineage_id === lineage) return lineage;
  if (current.lineage_id || lineage === current.id) {
    throw new ConflictException(
      'What this fee replaces is recorded once and cannot go in a circle',
    );
  }
  await tx.fee_structures.updateMany({
    where: { tenant_id: tenantId, lineage_id: current.id },
    data: { lineage_id: lineage },
  });
  return lineage;
}
