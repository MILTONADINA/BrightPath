/** School grant rows for domain unit fixtures. HTTP admission uses its own store. */
export function feeGrantRows(school: string, role = 'finance_preparer') {
  return {
    $executeRaw: jest.fn().mockResolvedValue(1),
    access_grants: {
      findMany: jest.fn(({ where }: { where: { role: { in: string[] } } }) =>
        where.role.in.includes(role)
          ? [{ id: 'g', organization_id: school, role }]
          : [],
      ),
    },
    access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
    organizations: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: school, type: 'school', is_active: true }]),
      findFirst: jest.fn().mockResolvedValue({ name: 'North school' }),
    },
  };
}
