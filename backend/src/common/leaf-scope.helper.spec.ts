import { managedLeaves } from './leaf-scope.helper';
import {
  createWorld,
  O1,
  O2,
  T,
} from '../../test/support/work-and-leave-memory-db';

type Grant = {
  user_id: string;
  tenant_id: string;
  role: string;
  organization_id: string | null;
};
type GrantQuery = {
  where: {
    user_id: string;
    tenant_id: string;
    organization_id?: { not: null };
    role?: { in: string[]; mode?: string };
  };
  take?: number;
};
const grant = (role: string, organization_id: string | null): Grant => ({
  user_id: 'manager',
  tenant_id: 'tenant',
  role,
  organization_id,
});

/** Honor database filtering before the limit, so a capped scan loses grants. */
function reader(rows: Grant[]) {
  const findMany = jest.fn().mockImplementation((query: GrantQuery) => {
    const selected = rows.filter((row) => {
      const { where } = query;
      const names = where.role;
      const name =
        names?.mode === 'insensitive' ? row.role.toLowerCase() : row.role;
      return (
        row.user_id === where.user_id &&
        row.tenant_id === where.tenant_id &&
        (!where.organization_id || row.organization_id !== null) &&
        (!names ||
          names.in.some(
            (candidate) =>
              (names.mode === 'insensitive'
                ? candidate.toLowerCase()
                : candidate) === name,
          ))
      );
    });
    return Promise.resolve(selected.slice(0, query.take));
  });
  return { user_roles: { findMany } };
}

describe('managedLeaves', () => {
  it('retains every authorized leaf after more than 100 irrelevant and qualifying role rows', async () => {
    const schools = Array.from(
      { length: 125 },
      (_, index) => `school-${index}`,
    );
    const prisma = reader([
      ...Array.from({ length: 150 }, (_, index) =>
        grant('teacher', `other-${index}`),
      ),
      ...schools.map((school) => grant('principal', school)),
      { ...grant('principal', 'foreign-tenant'), tenant_id: 'other-tenant' },
      { ...grant('principal', 'foreign-user'), user_id: 'other-user' },
      grant('principal', null),
    ]);

    expect(
      await managedLeaves(prisma, 'tenant', 'manager', ['principal']),
    ).toEqual(new Set(schools));
    expect(prisma.user_roles.findMany).toHaveBeenCalledWith({
      where: {
        user_id: 'manager',
        tenant_id: 'tenant',
        organization_id: { not: null },
        role: {
          in: ['principal', 'headmaster', 'headmistress', 'head_teacher'],
          mode: 'insensitive',
        },
      },
      select: { role: true, organization_id: true },
    });
  });

  it('accepts canonical names and aliases case-insensitively and deduplicates leaves', async () => {
    const prisma = reader([
      grant('ADMIN', 'school-a'),
      grant('ScHoOl_AdMiN', 'school-a'),
      grant('HeAdMaStEr', 'school-b'),
      grant('head_teacher', 'school-c'),
    ]);
    expect(
      await managedLeaves(prisma, 'tenant', 'manager', ['admin', 'principal']),
    ).toEqual(new Set(['school-a', 'school-b', 'school-c']));
  });

  it('normalizes an allowed alias to its canonical role', async () => {
    const prisma = reader([
      grant('ADMIN', 'school-a'),
      grant('SCHOOL_ADMIN', 'school-b'),
    ]);
    expect(
      await managedLeaves(prisma, 'tenant', 'manager', ['school_admin']),
    ).toEqual(new Set(['school-a', 'school-b']));
  });

  it('grants no leaf from NULL scopes, unapproved roles or an empty allowlist', async () => {
    const prisma = reader([
      grant('principal', null),
      grant('teacher', 'school-a'),
    ]);
    expect(
      await managedLeaves(prisma, 'tenant', 'manager', ['principal']),
    ).toEqual(new Set());
    expect(
      await managedLeaves(
        reader([grant('principal', 'school-a')]),
        'tenant',
        'manager',
        [],
      ),
    ).toEqual(new Set());
  });

  it('defensively rejects NULL and unapproved rows even when a reader returns them', async () => {
    const prisma = reader([]);
    prisma.user_roles.findMany.mockResolvedValue([
      grant('principal', null),
      grant('teacher', 'school-a'),
      grant('unknown', 'school-b'),
      grant('HeAdMaStEr', 'school-c'),
    ]);
    expect(
      await managedLeaves(prisma, 'tenant', 'manager', ['principal']),
    ).toEqual(new Set(['school-c']));
  });

  it('keeps case-insensitive alias grants and NULL denial in the shared work/leave fixture', async () => {
    const world = createWorld();
    world
      .rows('user_roles')
      .push(
        { ...grant('HeAdMaStEr', O1), tenant_id: T },
        { ...grant('PRINCIPAL', O2), tenant_id: T },
        { ...grant('PRINCIPAL', null), tenant_id: T },
      );
    expect(
      await world.selfStaff.managedScope(T, 'manager', ['principal']),
    ).toEqual({ leaves: [O1, O2] });
  });
});
