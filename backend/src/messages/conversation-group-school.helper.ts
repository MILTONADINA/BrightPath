import type { Prisma } from '@prisma/client';

/**
 * features/feature-31 FR-029 rule 5: a group's school is its creator's school in
 * this tenant, and every member shares it at send, read and effect time. An
 * unknown school leaves everyone outside.
 */
export async function usersOutsideSchool(
  prisma: Pick<Prisma.TransactionClient, 'profiles'>,
  tenantId: string,
  creatorId: string | null | undefined,
  userIds: readonly string[],
): Promise<Set<string>> {
  if (userIds.length === 0) return new Set();
  if (!creatorId) return new Set(userIds);
  const ids = [...new Set([creatorId, ...userIds])];
  const rows = await prisma.profiles.findMany({
    where: { id: { in: ids }, tenant_id: tenantId },
    select: { id: true, organization_id: true },
    take: ids.length,
  });
  const schools = new Map(rows.map((row) => [row.id, row.organization_id]));
  const school = schools.get(creatorId);
  return new Set(userIds.filter((id) => !school || schools.get(id) !== school));
}

/** The same, for members of one stored group. */
export async function groupMembersOutsideSchool(
  prisma: Pick<Prisma.TransactionClient, 'conversations' | 'profiles'>,
  tenantId: string,
  conversationId: string,
  userIds: readonly string[],
): Promise<Set<string>> {
  const group = await prisma.conversations.findFirst({
    where: { id: conversationId, tenant_id: tenantId },
    select: { created_by: true },
  });
  return usersOutsideSchool(prisma, tenantId, group?.created_by, userIds);
}

/** The groups of a page the viewer may not see at all. */
export async function groupsHiddenFromViewer(
  prisma: Pick<Prisma.TransactionClient, 'profiles'>,
  tenantId: string,
  viewerId: string,
  page: readonly {
    id: string;
    type: string | null;
    created_by: string | null;
  }[],
): Promise<Set<string>> {
  const groups = page.filter((conversation) => conversation.type === 'group');
  if (groups.length === 0) return new Set();
  const ids = [
    ...new Set([
      viewerId,
      ...groups.flatMap((group) => group.created_by ?? []),
    ]),
  ];
  const rows = await prisma.profiles.findMany({
    where: { id: { in: ids }, tenant_id: tenantId },
    select: { id: true, organization_id: true },
    take: ids.length,
  });
  const schools = new Map(rows.map((row) => [row.id, row.organization_id]));
  const own = schools.get(viewerId);
  return new Set(
    groups
      .filter((g) => !own || schools.get(g.created_by ?? '') !== own)
      .map((g) => g.id),
  );
}

export async function isOutsideSchool(
  prisma: Pick<Prisma.TransactionClient, 'profiles'>,
  tenantId: string,
  creatorId: string | null | undefined,
  userId: string,
): Promise<boolean> {
  return (await usersOutsideSchool(prisma, tenantId, creatorId, [userId])).has(
    userId,
  );
}
