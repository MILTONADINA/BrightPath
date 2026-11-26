import {
  currentUserAuthorityVersion,
  readCurrentUserAuthority,
  type CurrentUserAuthoritySnapshot,
  type CurrentUserAuthorityRow,
} from './current-user-authority.helper';

const row = (
  organizationId: string | null,
  overrides: Partial<CurrentUserAuthorityRow> = {},
): CurrentUserAuthorityRow => ({
  role: 'admin',
  tenant_id: 'tenant-1',
  organization_id: organizationId,
  department: null,
  title: null,
  ...overrides,
});

const snapshot = (
  overrides: Partial<CurrentUserAuthoritySnapshot> = {},
): CurrentUserAuthoritySnapshot => ({
  roleRows: [row('organization-a')],
  profileRows: [
    {
      tenant_id: 'tenant-1',
      organization_id: 'organization-a',
      school_id: 'organization-a',
    },
  ],
  familyRows: [],
  ...overrides,
});

describe('current-user authority version', () => {
  it('is stable across row order and immaterial exact duplicates', () => {
    const a = row('organization-a');
    const b = row('organization-b', { role: 'teacher' });
    expect(
      currentUserAuthorityVersion(
        'user-1',
        'tenant-1',
        snapshot({ roleRows: [a, b, a] }),
      ),
    ).toBe(
      currentUserAuthorityVersion(
        'user-1',
        'tenant-1',
        snapshot({ roleRows: [b, a] }),
      ),
    );
  });

  it('changes when the same role moves to another organization', () => {
    expect(
      currentUserAuthorityVersion('user-1', 'tenant-1', snapshot()),
    ).not.toBe(
      currentUserAuthorityVersion(
        'user-1',
        'tenant-1',
        snapshot({ roleRows: [row('organization-b')] }),
      ),
    );
  });

  it.each([
    ['role', row('organization-a', { role: 'finance' })],
    ['tenant provenance', row('organization-a', { tenant_id: null })],
    ['department', row('organization-a', { department: 'science' })],
    ['title', row('organization-a', { title: 'head' })],
  ])('changes when %s authority changes', (_label, changed) => {
    expect(
      currentUserAuthorityVersion('user-1', 'tenant-1', snapshot()),
    ).not.toBe(
      currentUserAuthorityVersion(
        'user-1',
        'tenant-1',
        snapshot({ roleRows: [changed] }),
      ),
    );
  });

  it.each([
    ['tenant', { tenant_id: 'tenant-2' }],
    ['organization', { organization_id: 'organization-b' }],
    ['legacy school', { school_id: 'organization-b' }],
  ])(
    'changes when profile %s scope changes with identical roles',
    (_label, change) => {
      const changedProfile = {
        ...snapshot().profileRows[0],
        ...change,
      };
      expect(
        currentUserAuthorityVersion('user-1', 'tenant-1', snapshot()),
      ).not.toBe(
        currentUserAuthorityVersion(
          'user-1',
          'tenant-1',
          snapshot({ profileRows: [changedProfile] }),
        ),
      );
    },
  );

  it('changes when student-self or guardian family authority changes', () => {
    const base = currentUserAuthorityVersion('user-1', 'tenant-1', snapshot());
    for (const relationship_kind of ['self', 'guardian'] as const) {
      expect(base).not.toBe(
        currentUserAuthorityVersion(
          'user-1',
          'tenant-1',
          snapshot({
            familyRows: [
              {
                relationship_kind,
                student_id: 'student-1',
                tenant_id: 'tenant-1',
                organization_id: 'organization-a',
              },
            ],
          }),
        ),
      );
    }
  });

  it('changes when a linked child moves organizations', () => {
    const linkedChild = {
      relationship_kind: 'guardian' as const,
      student_id: 'student-1',
      tenant_id: 'tenant-1',
      organization_id: 'organization-a',
    };
    expect(
      currentUserAuthorityVersion(
        'user-1',
        'tenant-1',
        snapshot({ familyRows: [linkedChild] }),
      ),
    ).not.toBe(
      currentUserAuthorityVersion(
        'user-1',
        'tenant-1',
        snapshot({
          familyRows: [
            {
              ...linkedChild,
              organization_id: 'organization-b',
            },
          ],
        }),
      ),
    );
  });

  it('returns role names plus an opaque version from the same scoped read', async () => {
    const roleRows = [
      row('organization-a'),
      row('organization-b', { role: 'teacher' }),
    ];
    const authoritySnapshot = snapshot({ roleRows });
    const prisma = {
      // No grant rows: grant_schools answers an empty list.
      access_grants: { findMany: jest.fn().mockResolvedValue([]) },
      $queryRaw: jest.fn().mockResolvedValue([
        {
          role_rows: authoritySnapshot.roleRows,
          profile_rows: authoritySnapshot.profileRows,
          family_rows: authoritySnapshot.familyRows,
        },
      ]),
    } as any;

    await expect(
      readCurrentUserAuthority(prisma, 'user-1', 'tenant-1'),
    ).resolves.toEqual({
      roles: ['admin', 'teacher'],
      authorityVersion: currentUserAuthorityVersion(
        'user-1',
        'tenant-1',
        authoritySnapshot,
      ),
      grant_schools: [],
    });
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    const sql = (prisma.$queryRaw.mock.calls[0][0] as readonly string[]).join(
      ' ',
    );
    expect(sql).toContain('FROM user_roles ur');
    expect(sql).toContain('FROM profiles p');
    expect(sql).toContain("to_jsonb(p)->>'school_id'");
    expect(sql).toContain('p.tenant_id =');
    expect(sql).toContain('FROM students s');
    expect(sql).toContain('JOIN student_guardians sg');
    expect(sql).toContain('FROM guardians g');
  });
});
