/**
 * For database doubles of specs that reach a `class_subjects` reader: the two
 * reads the per-school assignment rule makes (Feature 31 FR-001). The actor,
 * and every person asked about, has a staff row at `schoolIds` and no grant
 * row, so the rule narrows nothing the spec already decides.
 *
 * Plain functions, not jest mocks: a `resetAllMocks` must not empty them. A
 * read the double already models is left alone.
 */
interface StaffRead {
  where: { OR?: { user_id?: { in?: string[] } }[] };
}

export function staffedAt<T extends object>(
  prisma: T,
  ...schoolIds: string[]
): T {
  const doubles = prisma as Record<string, Record<string, unknown> | undefined>;
  const staff = (doubles.staff ??= {});
  staff.findMany ??= ({ where }: StaffRead) => {
    const asked = where.OR?.[0]?.user_id?.in;
    return Promise.resolve(
      asked
        ? asked.map((user_id) => ({ user_id, profile_id: null }))
        : schoolIds.map((organization_id) => ({ organization_id })),
    );
  };
  const grants = (doubles.access_grants ??= {});
  grants.findMany ??= () => Promise.resolve([]);
  return prisma;
}
