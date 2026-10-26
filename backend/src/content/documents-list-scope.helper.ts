import { ServiceUnavailableException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { DOCUMENT_READ_ROLES } from './documents-write.roles';

/**
 * Upper bound on each in-scope id set. `documents` has no relation to its
 * related record, so the ids go into one `IN (...)`; an unbounded set could
 * exceed the Postgres bind-parameter limit. Above the cap the read fails
 * closed with a 503 (the assignments scope helper uses the same bound).
 */
const MAX_SCOPE_ROWS = 1_000;

function requireBounded(rows: { id: string }[], label: string) {
  if (rows.length > MAX_SCOPE_ROWS) {
    throw new ServiceUnavailableException(
      `${label} exceeds the safe document scope; narrow the organization`,
    );
  }
  return rows;
}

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
  const take = MAX_SCOPE_ROWS + 1;
  const [students, classes, subjects, assignments, courses] = await Promise.all(
    [
      prisma.students.findMany({
        where: { tenant_id: tenantId, deleted_at: null, organization_id: orgs },
        select,
        take,
      }),
      prisma.classes.findMany({
        where: { tenant_id: tenantId, organization_id: orgs },
        select,
        take,
      }),
      prisma.subjects.findMany({
        where: { tenant_id: tenantId, departments: { organization_id: orgs } },
        select,
        take,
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
        take,
      }),
      // A course is tenant-wide catalogue, but must exist in the tenant, as the
      // single-document gate 404s a dangling course label.
      prisma.courses.findMany({ where: { tenant_id: tenantId }, select, take }),
    ],
  );
  const entity = (type: string, found: { id: string }[]) => ({
    related_entity_type: type,
    related_entity_id: { in: ids(requireBounded(found, `${type} scope`)) },
  });
  return {
    OR: [
      { uploaded_by: userId },
      { related_entity_type: null },
      { related_entity_id: null },
      entity('course', courses),
      entity('student', students),
      entity('class', classes),
      entity('subject', subjects),
      entity('assignment', assignments),
    ],
  };
}
