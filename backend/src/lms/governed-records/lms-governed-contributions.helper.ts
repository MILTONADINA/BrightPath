import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';

export interface ContributionChoice {
  id: string;
  label: string;
}

interface Row {
  id: string;
  title: string;
  author: string | null;
  created_at: Date;
}

/**
 * The posts of one school, named by forum title, author and time. The post
 * body is not shown. Every join carries the tenant: Prisma bypasses RLS.
 */
export async function contributionChoices(
  prisma: PrismaService,
  tenantId: string,
  schoolId: string,
  asked: { after?: string; ids?: readonly string[]; limit: number },
): Promise<ContributionChoice[]> {
  const only = asked.ids
    ? Prisma.sql`AND p.id = ANY(${[...asked.ids]}::uuid[])`
    : Prisma.empty;
  const after = asked.after
    ? Prisma.sql`AND (p.created_at, p.id) < (
        SELECT q.created_at, q.id FROM forum_posts q
        WHERE q.id = ${asked.after}::uuid AND q.tenant_id = ${tenantId}::uuid)`
    : Prisma.empty;
  const rows = await prisma.$queryRaw<Row[]>(Prisma.sql`
    SELECT p.id, f.title, a.full_name AS author, p.created_at
    FROM forum_posts p
    JOIN discussion_forums f ON f.id = p.forum_id AND f.tenant_id = p.tenant_id
    JOIN classes c ON c.id = f.class_id AND c.tenant_id = f.tenant_id
    LEFT JOIN profiles a ON a.id = p.author_id AND a.tenant_id = p.tenant_id
    WHERE p.tenant_id = ${tenantId}::uuid
      AND c.organization_id = ${schoolId}::uuid ${only} ${after}
    ORDER BY p.created_at DESC, p.id DESC
    LIMIT ${asked.limit}`);
  return rows.map((row) => ({
    id: row.id,
    label: [
      row.title,
      row.author ?? 'Unknown author',
      row.created_at.toISOString().slice(0, 16).replace('T', ' '),
    ].join(' · '),
  }));
}
