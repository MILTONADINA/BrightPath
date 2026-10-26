import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { DOCUMENT_READ_ROLES } from './documents-write.roles';

/**
 * ADR-006 school scope for a document COLLECTION read. It is the set form of
 * `assertDocumentSchoolScope` (the single-document gate) and must keep the same
 * outcomes: a tenant-wide caller is unrestricted; a school-scoped caller keeps
 * its own uploads, documents with no related record, course (tenant-wide
 * catalogue) documents, and documents filed against a student, class, subject
 * or assignment that belongs to a school in its scope.
 *
 * `documents` has no school column and no FK to the related record, so the
 * in-scope record ids are resolved first and expressed inside the `where`.
 * The predicate therefore bounds the page AND the total; nothing is filtered
 * after the fetch.
 */
export async function documentSchoolScopeWhere(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
): Promise<Prisma.documentsWhereInput> {
  const rows = roleRowsAuthorizingCapabilities(
    await resolveActorRoleRows(prisma, tenantId, userId),
    DOCUMENT_READ_ROLES,
  );
  const scope = scopeFromRoleRows(rows);
  if (scope.tenantWide) return {};
  const orgs = { in: scope.organizationIds };
  const ids = (rowsOf: { id: string }[]) => rowsOf.map((r) => r.id);
  const select = { id: true } as const;
  // prisma-scan-allow-unbounded: the scope predicate needs the COMPLETE set of
  // in-scope record ids; a page of them would silently hide documents.
  const [students, classes, subjects, assignments] = await Promise.all([
    prisma.students.findMany({
      where: { tenant_id: tenantId, deleted_at: null, organization_id: orgs },
      select,
    }),
    prisma.classes.findMany({
      where: { tenant_id: tenantId, organization_id: orgs },
      select,
    }),
    prisma.subjects.findMany({
      where: { tenant_id: tenantId, departments: { organization_id: orgs } },
      select,
    }),
    prisma.lms_assignments.findMany({
      where: {
        tenant_id: tenantId,
        OR: [
          { classes: { organization_id: orgs } },
          // A class always has a school, so a subject's department school
          // applies only to an assignment with no class.
          {
            class_id: null,
            subjects: { departments: { organization_id: orgs } },
          },
        ],
      },
      select,
    }),
  ]);
  const entity = (type: string, found: { id: string }[]) => ({
    related_entity_type: type,
    related_entity_id: { in: ids(found) },
  });
  return {
    OR: [
      { uploaded_by: userId },
      { related_entity_type: null },
      { related_entity_id: null },
      { related_entity_type: 'course' },
      entity('student', students),
      entity('class', classes),
      entity('subject', subjects),
      entity('assignment', assignments),
    ],
  };
}
