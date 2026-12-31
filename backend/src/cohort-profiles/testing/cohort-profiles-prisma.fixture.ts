/** Jest double of the Prisma delegates feature 08 touches (tests only). */
export function cohortProfilesPrismaDouble() {
  const delegate = () => ({
    findFirst: jest.fn().mockResolvedValue(null),
    findUnique: jest.fn().mockResolvedValue(null),
    findMany: jest.fn().mockResolvedValue([]),
    create: jest.fn(),
    createMany: jest.fn().mockResolvedValue({ count: 0 }),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    groupBy: jest.fn().mockResolvedValue([]),
  });
  const prisma = {
    cohort_members: delegate(),
    cohort_membership_drafts: delegate(),
    cohort_membership_versions: delegate(),
    $queryRaw: jest.fn().mockResolvedValue([]),
    release_manifests: delegate(),
    manifest_transitions: delegate(),
    profile_cells: delegate(),
    profile_cell_drafts: delegate(),
    profile_cell_publications: delegate(),
    performance_budgets: delegate(),
    locale_admissions: delegate(),
    signal_inventories: delegate(),
    operational_signal_events: delegate(),
    operational_signal_drops: delegate(),
    control_plane_audit_facts: delegate(),
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
  return prisma;
}
