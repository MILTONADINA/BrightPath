import { isOnlySchool } from './standalone-school.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const root = { id: SCHOOL };

it.each([
  ['the school is not the tenant root', [], 0, false],
  ['another school of the tenant exists', [root], 1, false],
  ['it is the only school', [root], 0, true],
])('BM-156: when %s', async (_, roots, others, only) => {
  const count = jest.fn().mockResolvedValue(others);
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue(roots),
    organizations: { count },
  };
  await expect(isOnlySchool(tx as never, TENANT, SCHOOL)).resolves.toBe(only);
  if (roots.length === 0) expect(count).not.toHaveBeenCalled();
  else
    expect(count).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        id: { not: SCHOOL },
        type: { not: 'group' },
        OR: [{ is_active: true }, { is_active: null }],
        archived_at: null,
      },
    });
});
