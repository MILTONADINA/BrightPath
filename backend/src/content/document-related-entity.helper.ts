import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { DOCUMENT_WRITE_ROLES } from './documents-write.roles';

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

/**
 * The school a related record belongs to. `catalogue` marks a record that is
 * tenant-wide BY DESIGN (a course); any other null school is an unresolved
 * school and is treated as outside every school-scoped caller's reach.
 */
type Lookup = (
  prisma: Prisma.TransactionClient,
  id: string,
  tenantId: string,
) => Promise<{ organizationId: string | null; catalogue?: true } | null>;

const DEPARTMENT_ORG = { departments: { select: { organization_id: true } } };

const LOOKUPS: Record<RelatedType, Lookup> = {
  student: async (p, id, tenantId) => {
    const row = await p.students.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
      select: { organization_id: true },
    });
    return row && { organizationId: row.organization_id };
  },
  class: async (p, id, tenantId) => {
    const row = await p.classes.findFirst({
      where: { id, tenant_id: tenantId },
      select: { organization_id: true },
    });
    return row && { organizationId: row.organization_id };
  },
  // courses and course offerings carry no school column: a course is a
  // tenant-wide catalogue record, so the tenant predicate is its only scope.
  course: async (p, id, tenantId) => {
    const row = await p.courses.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    });
    return row && { organizationId: null, catalogue: true };
  },
  subject: async (p, id, tenantId) => {
    const row = await p.subjects.findFirst({
      where: { id, tenant_id: tenantId },
      select: DEPARTMENT_ORG,
    });
    return row && { organizationId: row.departments?.organization_id ?? null };
  },
  assignment: async (p, id, tenantId) => {
    const row = await p.lms_assignments.findFirst({
      where: { id, tenant_id: tenantId },
      select: {
        classes: { select: { organization_id: true } },
        subjects: { select: DEPARTMENT_ORG },
      },
    });
    return (
      row && {
        organizationId:
          row.classes?.organization_id ??
          row.subjects?.departments?.organization_id ??
          null,
      }
    );
  },
};

/**
 * Resolve the school of a document's related record, or `undefined` when the
 * label names no known type. `null` means the record does not exist in the
 * tenant. Shared by the write-time label check and the read-time scope check.
 */
export async function resolveRelatedEntityOrganization(
  prisma: Prisma.TransactionClient,
  tenantId: string,
  type: string,
  id: string,
): Promise<Awaited<ReturnType<Lookup>> | undefined> {
  if (!Object.hasOwn(LOOKUPS, type)) return undefined;
  return LOOKUPS[type as RelatedType](prisma, id, tenantId);
}

/**
 * `documents.related_entity_*` is a caller-chosen label that read filters
 * trust, and the table has no school column. Require the pair together, a
 * known type, and a record that exists in the JWT tenant, so a client cannot
 * label a document with another tenant's record or an arbitrary vocabulary.
 * Prisma bypasses RLS, so a record filed under a school must also be inside
 * the caller's school scope (a one-school HOD/registrar cannot label a
 * document with another school's student, class, subject or assignment).
 */
export async function assertDocumentRelatedEntity(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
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
  const found = await LOOKUPS[type as RelatedType](prisma, id, tenantId);
  if (!found) throw new NotFoundException('Related entity not found');
  const rows = roleRowsAuthorizingCapabilities(
    await resolveActorRoleRows(prisma, tenantId, actorId),
    DOCUMENT_WRITE_ROLES,
  );
  if (rows.length === 0) {
    throw new ForbiddenException('No role row authorizes document creation');
  }
  const scope = scopeFromRoleRows(rows);
  if (found.organizationId === null) {
    // A catalogue record is tenant-wide; a record whose school cannot be
    // resolved must not be a loophole around the school predicate, so only a
    // tenant-wide caller may label a document with it.
    if (found.catalogue || scope.tenantWide) return;
    throw new ForbiddenException(
      'The related record has no resolvable school; a tenant-wide role is required',
    );
  }
  assertScopeCoversOrganization(
    scope,
    found.organizationId,
    'the related record school',
  );
}
