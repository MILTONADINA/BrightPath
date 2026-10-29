import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { AppRole } from '../auth/app-roles';
import {
  canReadRestrictedDocuments,
  nonRestrictedAccessLevels,
} from './documents-access';
import {
  documentSchoolScopeSql,
  type DocumentListScope,
} from './documents-list-scope.helper';
import type { ListDocumentsQueryDto } from './dto/list-documents-query.dto';

const sql = Prisma.sql;

/** Escape LIKE wildcards so `search` is a literal substring, as Prisma `contains`. */
const likePattern = (term: string) =>
  `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

function conditions(
  tenantId: string,
  userId: string,
  roles: readonly AppRole[] | undefined,
  query: ListDocumentsQueryDto,
  scope: DocumentListScope,
): Prisma.Sql {
  const all: Prisma.Sql[] = [
    sql`d.tenant_id = ${tenantId}::uuid`,
    sql`d.deleted_at IS NULL`,
    sql`d.is_archived = false`,
  ];
  if (query.documentType) all.push(sql`d.category = ${query.documentType}`);
  if (query.relatedEntityType) {
    all.push(sql`d.related_entity_type = ${query.relatedEntityType}`);
  }
  if (query.relatedEntityId) {
    all.push(sql`d.related_entity_id = ${query.relatedEntityId}::uuid`);
  }
  if (!canReadRestrictedDocuments(roles)) {
    const levels = Prisma.join(nonRestrictedAccessLevels());
    all.push(
      sql`(d.access_level IS NULL OR d.access_level IN (${levels})
        OR d.uploaded_by = ${userId}::uuid)`,
    );
  }
  all.push(documentSchoolScopeSql(tenantId, userId, scope));
  if (query.search) {
    const p = likePattern(query.search);
    all.push(
      sql`(d.title ILIKE ${p} OR d.file_name ILIKE ${p} OR d.description ILIKE ${p})`,
    );
  }
  return Prisma.join(all, ' AND ');
}

/**
 * One page of in-scope document ids, plus the in-scope total, for a
 * school-scoped caller. Page and total share one predicate, so the counts
 * cannot disagree with the rows.
 */
export async function scopedDocumentPage(
  prisma: PrismaService,
  args: {
    tenantId: string;
    userId: string;
    roles: readonly AppRole[] | undefined;
    query: ListDocumentsQueryDto;
    scope: DocumentListScope;
    page: number;
    limit: number;
  },
): Promise<{ ids: string[]; total: number }> {
  const { tenantId, userId, roles, query, scope, page, limit } = args;
  const where = conditions(tenantId, userId, roles, query, scope);
  const offset = (page - 1) * limit;
  const [rows, counted] = await Promise.all([
    prisma.$queryRaw<{ id: string }[]>(
      sql`SELECT d.id::text AS id FROM public.documents d WHERE ${where}
        ORDER BY d.created_at DESC, d.id DESC LIMIT ${limit} OFFSET ${offset}`,
    ),
    prisma.$queryRaw<{ total: number }[]>(
      sql`SELECT count(*)::int AS total FROM public.documents d WHERE ${where}`,
    ),
  ]);
  return { ids: rows.map((r) => r.id), total: counted[0]?.total ?? 0 };
}
