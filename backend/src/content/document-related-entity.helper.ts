import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';

/** The records a Document-Manager row may be labelled as relating to. */
export const DOCUMENT_RELATED_ENTITY_TYPES = [
  'student',
  'class',
  'course',
  'subject',
  'assignment',
] as const;

type RelatedType = (typeof DOCUMENT_RELATED_ENTITY_TYPES)[number];

interface RelatedEntityInput {
  related_entity_type?: string | null;
  related_entity_id?: string | null;
}

type Lookup = (
  prisma: PrismaService,
  id: string,
  tenantId: string,
) => Promise<{ id: string } | null>;

const LOOKUPS: Record<RelatedType, Lookup> = {
  student: (p, id, tenantId) =>
    p.students.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  class: (p, id, tenantId) =>
    p.classes.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  course: (p, id, tenantId) =>
    p.courses.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  subject: (p, id, tenantId) =>
    p.subjects.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  assignment: (p, id, tenantId) =>
    p.lms_assignments.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
};

/**
 * `documents.related_entity_*` is a caller-chosen label that read filters
 * trust, and the table has no school column. Require the pair together, a
 * known type, and a record that exists in the JWT tenant, so a client cannot
 * label a document with another tenant's record or an arbitrary vocabulary.
 */
export async function assertDocumentRelatedEntity(
  prisma: PrismaService,
  tenantId: string,
  input: RelatedEntityInput,
): Promise<void> {
  const type = input.related_entity_type ?? null;
  const id = input.related_entity_id ?? null;
  if (type === null && id === null) return;
  if (type === null || id === null) {
    throw new BadRequestException(
      'related_entity_type and related_entity_id must be sent together',
    );
  }
  if (!Object.hasOwn(LOOKUPS, type)) {
    throw new BadRequestException(
      `related_entity_type must be one of: ${DOCUMENT_RELATED_ENTITY_TYPES.join(', ')}`,
    );
  }
  if (!(await LOOKUPS[type as RelatedType](prisma, id, tenantId))) {
    throw new NotFoundException('Related entity not found');
  }
}
