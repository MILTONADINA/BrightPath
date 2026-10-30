import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { DOCUMENT_READ_ROLES } from './documents-write.roles';

/** The caller's ADR-006 document-read scope: every school, or a school set. */
export interface DocumentListScope {
  tenantWide: boolean;
  organizationIds: string[];
  /** False when no role row authorizes document reads at all. */
  authorized: boolean;
}

export async function resolveDocumentListScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
): Promise<DocumentListScope> {
  const rows = roleRowsAuthorizingCapabilities(
    await resolveActorRoleRows(prisma, tenantId, userId),
    DOCUMENT_READ_ROLES,
  );
  const scope = scopeFromRoleRows(rows);
  return { ...scope, authorized: rows.length > 0 };
}

const sql = Prisma.sql;

/**
 * ADR-006 school scope for a document COLLECTION read, as an SQL predicate on
 * `public.documents d`. It is the set form of `assertDocumentSchoolScope` (the
 * single-document gate) and keeps its outcomes: the uploader keeps their own
 * document; a document with no related record is tenant-level; a school-scoped
 * caller with an authorizing role row also sees course (tenant-wide
 * catalogue) documents and documents filed against a live student, class,
 * subject or assignment that belongs to a school in its scope. A caller with
 * no authorizing role row keeps only the first two.
 *
 * `documents` has no school column and no FK to the related record, and a
 * Prisma `where` cannot sub-query it, so the page and the total are both
 * computed in SQL. The related records are correlated sub-queries, not id
 * lists: no row-count cap and no bind-parameter growth with school size.
 */
export function documentSchoolScopeSql(
  tenantId: string,
  userId: string,
  scope: DocumentListScope,
): Prisma.Sql {
  const tenant = sql`${tenantId}::uuid`;
  const parts: Prisma.Sql[] = [
    sql`d.uploaded_by = ${userId}::uuid`,
    // Both null: a half-labelled legacy row is unresolved, not tenant-level.
    sql`(d.related_entity_type IS NULL AND d.related_entity_id IS NULL)`,
  ];
  if (scope.authorized) {
    parts.push(
      sql`(d.related_entity_type = 'course' AND EXISTS (
        SELECT 1 FROM public.courses c
        WHERE c.id = d.related_entity_id AND c.tenant_id = ${tenant}))`,
    );
  }
  if (scope.organizationIds.length > 0) {
    const orgs = Prisma.join(
      scope.organizationIds.map((id) => sql`${id}::uuid`),
    );
    parts.push(
      sql`(d.related_entity_type = 'student' AND EXISTS (
        SELECT 1 FROM public.students s
        WHERE s.id = d.related_entity_id AND s.tenant_id = ${tenant}
          AND s.deleted_at IS NULL AND s.organization_id IN (${orgs})))`,
      sql`(d.related_entity_type = 'class' AND EXISTS (
        SELECT 1 FROM public.classes k
        WHERE k.id = d.related_entity_id AND k.tenant_id = ${tenant}
          AND k.organization_id IN (${orgs})))`,
      sql`(d.related_entity_type = 'subject' AND EXISTS (
        SELECT 1 FROM public.subjects b
        JOIN public.departments p ON p.id = b.department_id
        WHERE b.id = d.related_entity_id AND b.tenant_id = ${tenant}
          AND p.organization_id IN (${orgs})))`,
      // A class always has a school, so the subject's department school
      // decides only for an assignment with no class.
      sql`(d.related_entity_type = 'assignment' AND EXISTS (
        SELECT 1 FROM public.lms_assignments a
        LEFT JOIN public.classes ak ON ak.id = a.class_id
        LEFT JOIN public.subjects ab ON ab.id = a.subject_id
        LEFT JOIN public.departments ap ON ap.id = ab.department_id
        WHERE a.id = d.related_entity_id AND a.tenant_id = ${tenant}
          AND COALESCE(ak.organization_id, CASE WHEN a.class_id IS NULL
            THEN ap.organization_id END) IN (${orgs})))`,
    );
  }
  return sql`(${Prisma.join(parts, ' OR ')})`;
}
