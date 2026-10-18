import { PrismaService } from '../prisma/prisma.service';

/**
 * Prisma does not model the baseline `discussion_forums` table, so both teacher
 * LMS summaries use this tenant-and-author-scoped raw count. The returned field
 * is retained as `forumPosts`/`forum_posts` for API compatibility, but the UI
 * label and this query both measure forums created by the teacher.
 */
export async function countTeacherDiscussionForums(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
): Promise<number> {
  const rows = await prisma.$queryRaw<
    Array<{ count: bigint | number | string }>
  >`
    SELECT COUNT(*)::bigint AS count
    FROM public.discussion_forums
    WHERE tenant_id = ${tenantId}::uuid
      AND created_by = ${userId}::uuid
  `;
  return Number(rows[0]?.count ?? 0);
}
