import { Test } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { UserRolesController } from './user-roles.controller';
import { UsersRolesAdminService } from './users-roles-admin.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';

/**
 * AZ-021 attack suite: role-assignment ceilings on /user-roles.
 *
 * The controller is wired to the REAL UsersRolesAdminService over a stateful
 * fake Prisma that evaluates the actual `where` predicates the service builds,
 * so a missing tenant/school predicate or ceiling check is observable as a
 * row that should not exist.
 */

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL_A = '00000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '00000000-0000-4000-8000-00000000000b';
const ACTOR = '00000000-0000-4000-8000-0000000000ad';
const TARGET_A = '00000000-0000-4000-8000-0000000000f1';
const TARGET_B = '00000000-0000-4000-8000-0000000000f2';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, expected]) => {
    if (expected !== null && typeof expected === 'object') {
      const cond = expected as { in?: unknown[] };
      if (Array.isArray(cond.in)) return cond.in.includes(row[key]);
      return false;
    }
    return (row[key] ?? null) === expected;
  });
}

function pick(row: Row, select?: Record<string, boolean>): Row {
  if (!select) return { ...row };
  return Object.fromEntries(
    Object.keys(select).map((key) => [key, row[key] ?? null]),
  );
}

function fakePrisma(roleRows: Row[], profiles: Row[]) {
  let seq = 0;
  const writes = { created: 0, deleted: 0, profileUpdates: 0 };
  const table = (rows: Row[], counter: 'created' | 'profileUpdates') => ({
    findFirst: jest.fn(
      async (args: { where?: Where; select?: Record<string, boolean> }) => {
        const row = rows.find((candidate) => matches(candidate, args.where));
        return row ? pick(row, args.select) : null;
      },
    ),
    findMany: jest.fn(
      async (args: { where?: Where; select?: Record<string, boolean> }) =>
        rows
          .filter((candidate) => matches(candidate, args.where))
          .map((row) => pick(row, args.select)),
    ),
    create: jest.fn(
      async (args: { data: Row; select?: Record<string, boolean> }) => {
        writes[counter] += 1;
        seq += 1;
        const row = { id: `row-${seq}`, ...args.data };
        rows.push(row);
        return pick(row, args.select);
      },
    ),
    createMany: jest.fn(async (args: { data: Row[] }) => {
      for (const data of args.data) {
        writes[counter] += 1;
        seq += 1;
        rows.push({ id: `row-${seq}`, ...data });
      }
      return { count: args.data.length };
    }),
    deleteMany: jest.fn(async (args: { where?: Where }) => {
      const doomed = rows.filter((row) => matches(row, args.where));
      writes.deleted += doomed.length;
      for (const row of doomed) rows.splice(rows.indexOf(row), 1);
      return { count: doomed.length };
    }),
    updateMany: jest.fn(async (args: { where?: Where; data: Row }) => {
      const hit = rows.filter((row) => matches(row, args.where));
      writes.profileUpdates += hit.length;
      for (const row of hit) Object.assign(row, args.data);
      return { count: hit.length };
    }),
  });
  const client = {
    user_roles: table(roleRows, 'created'),
    profiles: table(profiles, 'profileUpdates'),
    $executeRaw: jest.fn(async () => 1),
    $queryRaw: jest.fn(async () => []),
    $transaction: jest.fn(
      async (callback: (tx: unknown) => unknown): Promise<unknown> =>
        callback(client),
    ),
  };
  return { client, writes, roleRows };
}

describe('AZ-021: /user-roles role-assignment ceiling', () => {
  let controller: UserRolesController;
  let state: ReturnType<typeof fakePrisma>;
  const caller = { sub: ACTOR, tenant_id: TENANT };

  async function build(actorRows: Row[]) {
    state = fakePrisma(
      actorRows.map((row, index) => ({
        id: `actor-${index}`,
        user_id: ACTOR,
        tenant_id: TENANT,
        ...row,
      })),
      [
        { id: ACTOR, tenant_id: TENANT, organization_id: SCHOOL_A },
        { id: TARGET_A, tenant_id: TENANT, organization_id: SCHOOL_A },
        { id: TARGET_B, tenant_id: TENANT, organization_id: SCHOOL_B },
      ],
    );
    const moduleRef = await Test.createTestingModule({
      controllers: [UserRolesController],
      providers: [
        UsersRolesAdminService,
        { provide: PrismaService, useValue: state.client },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RecentReauthGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = moduleRef.get(UserRolesController);
  }

  const targetRoles = () =>
    state.roleRows.filter((row) => row.user_id !== ACTOR);

  const expectNoWrite = () => {
    expect(state.writes).toEqual({
      created: 0,
      deleted: 0,
      profileUpdates: 0,
    });
    expect(targetRoles()).toEqual([]);
  };

  describe('school-A admin (organization-scoped)', () => {
    beforeEach(() => build([{ role: 'admin', organization_id: SCHOOL_A }]));

    it.each([
      'owner',
      'platform_admin',
      'vendor',
      'org_admin',
      'principal',
      'vice_chancellor',
      'OWNER',
      ' Platform_Admin ',
      'super_admin',
      'school_owner',
      'Headmaster',
    ])(
      'AZ-021: POST cannot assign %p above the admin ceiling',
      async (role) => {
        await expect(
          controller.assignRole(caller, { user_id: TARGET_A, role }),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expectNoWrite();
      },
    );

    it.each(['root', 'administrator', 'owner2', 'platform-admin', ''])(
      'AZ-021: POST rejects off-catalogue label %p with no write',
      async (role) => {
        await expect(
          controller.assignRole(caller, { user_id: TARGET_A, role }),
        ).rejects.toBeInstanceOf(BadRequestException);
        expectNoWrite();
      },
    );

    it('AZ-021: POST case/space variant canonicalizes and stays in ceiling', async () => {
      await controller.assignRole(caller, {
        user_id: TARGET_A,
        role: ' ADMIN ',
      });
      expect(targetRoles()).toEqual([
        expect.objectContaining({ role: 'admin', organization_id: SCHOOL_A }),
      ]);
    });

    it('AZ-021: POST cannot file a grant under another school', async () => {
      await expect(
        controller.assignRole(caller, {
          user_id: TARGET_A,
          role: 'teacher',
          organization_id: SCHOOL_B,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expectNoWrite();
    });

    it('AZ-021: POST cannot grant to a school-B user', async () => {
      await expect(
        controller.assignRole(caller, { user_id: TARGET_B, role: 'teacher' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expectNoWrite();
    });

    it('AZ-021: POST in-ceiling, in-school grant succeeds and is never tenant-wide', async () => {
      const row = await controller.assignRole(caller, {
        user_id: TARGET_A,
        role: 'Teacher',
      });
      expect(row).toEqual(
        expect.objectContaining({ role: 'teacher', organization_id: SCHOOL_A }),
      );
      expect(targetRoles()).toHaveLength(1);
      expect(targetRoles()[0].organization_id).toBe(SCHOOL_A);
    });

    it.each([
      [['teacher', 'owner']],
      [['teacher', 'Platform_Admin']],
      [['org_admin']],
      [['principal']],
    ])('AZ-021: PUT /:id cannot include %p', async (roles) => {
      await expect(
        controller.setRoles(caller, TARGET_A, { expected_roles: [], roles }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expectNoWrite();
    });

    it('AZ-021: PUT /:id rejects an off-catalogue label with no write', async () => {
      await expect(
        controller.setRoles(caller, TARGET_A, {
          expected_roles: [],
          roles: ['teacher', 'god'],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expectNoWrite();
    });

    it('AZ-021: PUT /:id cannot replace roles in another school', async () => {
      await expect(
        controller.setRoles(caller, TARGET_A, {
          expected_roles: [],
          roles: ['teacher'],
          organization_id: SCHOOL_B,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        controller.setRoles(caller, TARGET_B, {
          expected_roles: [],
          roles: ['teacher'],
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expectNoWrite();
    });

    it('AZ-021: PUT /:id in-ceiling, in-school set succeeds', async () => {
      const roles = await controller.setRoles(caller, TARGET_A, {
        expected_roles: [],
        roles: ['teacher', 'librarian'],
      });
      expect(roles.map((row) => row.role).sort()).toEqual([
        'librarian',
        'teacher',
      ]);
      expect(
        targetRoles().every((row) => row.organization_id === SCHOOL_A),
      ).toBe(true);
    });

    it.each([[['owner']], [['super_admin']], [['principal', 'teacher']]])(
      'AZ-021: PUT /:id/account cannot include %p and patches no profile',
      async (roles) => {
        await expect(
          controller.updateAccount(caller, TARGET_A, {
            expected_roles: [],
            roles,
            full_name: 'Escalated Example',
          }),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expectNoWrite();
      },
    );

    it('AZ-021: PUT /:id/account rejects off-catalogue and other-school', async () => {
      await expect(
        controller.updateAccount(caller, TARGET_A, {
          expected_roles: [],
          roles: ['ownerx'],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        controller.updateAccount(caller, TARGET_A, {
          expected_roles: [],
          roles: ['teacher'],
          organization_id: SCHOOL_B,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expectNoWrite();
    });

    it('AZ-021: PUT /:id/account in-ceiling, in-school succeeds', async () => {
      const result = await controller.updateAccount(caller, TARGET_A, {
        expected_roles: [],
        roles: ['teacher'],
        full_name: 'Teacher Example',
      });
      expect(result.roles).toEqual([
        expect.objectContaining({ role: 'teacher', organization_id: SCHOOL_A }),
      ]);
      expect(state.writes.profileUpdates).toBe(1);
    });
  });

  describe('admin@A plus principal@B (ceiling is judged per school)', () => {
    beforeEach(() =>
      build([
        { role: 'admin', organization_id: SCHOOL_A },
        { role: 'principal', organization_id: SCHOOL_B },
      ]),
    );

    it('AZ-021: school-B principal row cannot lift the school-A ceiling', async () => {
      await expect(
        controller.assignRole(caller, {
          user_id: TARGET_A,
          role: 'principal',
          organization_id: SCHOOL_A,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        controller.setRoles(caller, TARGET_A, {
          expected_roles: [],
          roles: ['deputy_principal'],
          organization_id: SCHOOL_A,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expectNoWrite();
    });
  });

  describe('tenant-wide principal', () => {
    beforeEach(() => build([{ role: 'principal', organization_id: null }]));

    it('AZ-021: tenant principal cannot assign owner or org_admin', async () => {
      for (const role of ['owner', 'org_admin', 'platform_admin']) {
        await expect(
          controller.assignRole(caller, { user_id: TARGET_B, role }),
        ).rejects.toBeInstanceOf(ForbiddenException);
      }
      expectNoWrite();
    });

    it('AZ-021: tenant principal may assign an in-ceiling role tenant-wide', async () => {
      await controller.assignRole(caller, {
        user_id: TARGET_B,
        role: 'deputy_principal',
      });
      expect(targetRoles()).toEqual([
        expect.objectContaining({
          role: 'deputy_principal',
          organization_id: null,
        }),
      ]);
    });
  });
});
