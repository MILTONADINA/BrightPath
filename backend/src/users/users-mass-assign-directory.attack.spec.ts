import {
  ForbiddenException,
  NotFoundException,
  type ArgumentMetadata,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { UsersService } from './users.service';
import { UsersProfileService } from './users-profile.service';
import { UsersRolesService } from './users-roles.service';
import { UsersLocalePreferencesService } from './users-locale-preferences.service';
import { UsersAccessibilityPreferencesService } from './users-accessibility-preferences.service';
import { ProfilesController } from './profiles.controller';
import { UsersAdminController } from './users-admin.controller';
import { UsersPreferencesController } from './users-preferences.controller';
import { UpdateProfileAdminDto } from './dto/update-profile-admin.dto';
import { UpdateUserDto } from './dto/create-user.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

/*
 * Cloud wave C10 attack specs: AZ-025 (mass assignment on profile edits),
 * AZ-040 (user directory school scope) and AZ-042 (own-record routes with a
 * foreign :id). Real controllers, services and validation pipe; the fake
 * Prisma evaluates the real `where` each call passes and applies the real
 * `data` each write passes. All principals and data are synthetic.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown> | undefined;

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '22222222-2222-4222-8222-222222222222';
const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SCHOOL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ADMIN_A = 'a0000000-0000-4000-8000-000000000001';
const USER_A = 'a0000000-0000-4000-8000-000000000002';
const USER_B = 'b0000000-0000-4000-8000-000000000003';
const TENANT_ADMIN = 'c0000000-0000-4000-8000-000000000004';
const FOREIGN_USER = 'd0000000-0000-4000-8000-000000000005';
const MISSING_USER = 'e0000000-0000-4000-8000-000000000006';

const SCOPE_A: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [SCHOOL_A],
};

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function matchesOp(cell: unknown, op: Record<string, unknown>): boolean {
  return Object.entries(op).every(([name, arg]) => {
    if (name === 'in') return (arg as unknown[]).includes(cell);
    if (name === 'gt') return String(cell) > String(arg);
    if (name === 'not') return arg === null ? cell !== null : cell !== arg;
    throw new Error(`unmodelled where operator ${name}`);
  });
}

function matches(row: Row, where: Where): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, value]) => {
    if (value === undefined) return true;
    if (key === 'AND') return (value as Row[]).every((w) => matches(row, w));
    if (key === 'OR') return (value as Row[]).some((w) => matches(row, w));
    const cell = row[key] ?? null;
    if (value === null) return cell === null;
    if (typeof value === 'object') {
      return matchesOp(cell, value as Record<string, unknown>);
    }
    return cell === value;
  });
}

function project(row: Row, select?: Record<string, unknown>): Row {
  if (!select) return clone(row);
  const out: Row = {};
  for (const key of Object.keys(select)) out[key] = row[key] ?? null;
  return clone(out);
}

interface Args {
  where?: Where;
  select?: Record<string, unknown>;
  data?: Row;
  take?: number;
}

function fakeModel(rows: Row[], key = 'id') {
  const find = (where: Where) => rows.filter((row) => matches(row, where));
  return {
    rows,
    findFirst: jest.fn(async (a: Args = {}) => {
      const hit = find(a.where)[0];
      return hit ? project(hit, a.select) : null;
    }),
    findUnique: jest.fn(async (a: Args = {}) => {
      const hit = find(a.where)[0];
      return hit ? project(hit, a.select) : null;
    }),
    findMany: jest.fn(async (a: Args = {}) =>
      find(a.where)
        .slice(0, a.take ?? rows.length)
        .map((row) => project(row, a.select)),
    ),
    count: jest.fn(async (a: Args = {}) => find(a.where).length),
    update: jest.fn(async (a: Args) => {
      const hit = find(a.where)[0];
      if (!hit) throw new Error('P2025');
      Object.assign(hit, a.data);
      return project(hit, a.select);
    }),
    upsert: jest.fn(
      async (a: Args & { create: Row; update: Row }): Promise<Row> => {
        const hit = find(a.where)[0];
        if (hit) {
          Object.assign(hit, a.update);
          return clone(hit);
        }
        const created = { [key]: a.where?.[key], ...a.create };
        rows.push(created);
        return clone(created);
      },
    ),
  };
}

function seed() {
  const profiles: Row[] = [
    {
      id: ADMIN_A,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      full_name: 'Admin A',
      email: 'admin-a@example.test',
      status: 'active',
      email_verified: true,
    },
    {
      id: USER_A,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      full_name: 'User A',
      email: 'user-a@example.test',
      status: 'active',
      email_verified: false,
    },
    {
      id: USER_B,
      tenant_id: TENANT,
      organization_id: SCHOOL_B,
      full_name: 'User B',
      email: 'user-b@example.test',
      status: 'active',
      email_verified: false,
    },
    {
      id: TENANT_ADMIN,
      tenant_id: TENANT,
      organization_id: null,
      full_name: 'Tenant Admin',
      email: 'tenant-admin@example.test',
      status: 'active',
      email_verified: true,
    },
    {
      id: FOREIGN_USER,
      tenant_id: OTHER_TENANT,
      organization_id: SCHOOL_A,
      full_name: 'Foreign User',
      email: 'foreign@example.test',
      status: 'active',
      email_verified: false,
    },
  ];
  const roles: Row[] = [
    {
      user_id: ADMIN_A,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      role: 'admin',
    },
    {
      user_id: ADMIN_A,
      tenant_id: OTHER_TENANT,
      organization_id: null,
      role: 'owner',
    },
    {
      user_id: ADMIN_A,
      tenant_id: OTHER_TENANT,
      organization_id: SCHOOL_A,
      role: 'principal',
    },
    {
      user_id: USER_A,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      role: 'teacher',
    },
    {
      user_id: USER_A,
      tenant_id: TENANT,
      organization_id: SCHOOL_B,
      role: 'accountant',
    },
    {
      user_id: USER_B,
      tenant_id: TENANT,
      organization_id: SCHOOL_B,
      role: 'admin',
    },
    {
      user_id: TENANT_ADMIN,
      tenant_id: TENANT,
      organization_id: null,
      role: 'admin',
    },
  ];
  const hod: Row[] = [
    {
      user_id: ADMIN_A,
      tenant_id: OTHER_TENANT,
      end_date: null,
      department_id: 'dept-foreign',
    },
  ];
  const locale: Row[] = [
    {
      user_id: USER_A,
      locale_code: 'sw',
      timezone: 'Africa/Nairobi',
      date_format: 'DD/MM/YYYY',
      time_format: '24h',
    },
  ];
  return {
    profiles: fakeModel(profiles),
    user_roles: fakeModel(roles, 'user_id'),
    hod_assignments: fakeModel(hod, 'user_id'),
    user_locale_preferences: fakeModel(locale, 'user_id'),
    auth_users: fakeModel([]),
  };
}

type Fake = ReturnType<typeof seed>;

async function build(fake: Fake) {
  const moduleRef = await Test.createTestingModule({
    providers: [
      UsersService,
      UsersProfileService,
      UsersRolesService,
      UsersLocalePreferencesService,
      { provide: UsersAccessibilityPreferencesService, useValue: {} },
      { provide: PrismaService, useValue: fake },
      { provide: 'SUPABASE_CLIENT', useValue: {} },
    ],
  }).compile();
  const users = moduleRef.get(UsersService);
  return {
    users,
    profiles: new ProfilesController(users),
    admin: new UsersAdminController(users, moduleRef.get(UsersRolesService)),
    prefs: new UsersPreferencesController(
      moduleRef.get(UsersLocalePreferencesService),
      moduleRef.get(UsersAccessibilityPreferencesService),
    ),
  };
}

const adminA = { sub: ADMIN_A, tenant_id: TENANT };
const reqA = (scope?: ActorOrganizationScope): RoleScopedRequest => ({
  user: { sub: ADMIN_A, tenant_id: TENANT },
  organizationScope: scope,
});

const pipe = new BrightPathValidationPipe();
const body = (metatype: ArgumentMetadata['metatype']): ArgumentMetadata => ({
  type: 'body',
  metatype,
});

const AUTHORITY_FIELDS: Row = {
  organization_id: SCHOOL_B,
  school_id: SCHOOL_B,
  role: 'owner',
  status: 'active',
  email_verified: true,
  user_id: TENANT_ADMIN,
  id: TENANT_ADMIN,
  must_change_password: false,
};

const rowOf = (fake: Fake, id: string) =>
  fake.profiles.rows.find((row) => row.id === id);

describe('AZ-025 profile edits refuse authority fields and foreign ids', () => {
  const dtos: [string, ArgumentMetadata['metatype']][] = [
    ['PUT /profiles/:id UpdateProfileAdminDto', UpdateProfileAdminDto],
    ['PATCH /users/:id UpdateUserDto', UpdateUserDto],
    ['PATCH /users/me/profile UpdateProfileDto', UpdateProfileDto],
  ];
  for (const [route, metatype] of dtos) {
    for (const [field, value] of Object.entries(AUTHORITY_FIELDS)) {
      it(`AZ-025: ${route} refuses authority field ${field} with 400`, async () => {
        await expect(
          pipe.transform(
            { full_name: 'Renamed', [field]: value },
            body(metatype),
          ),
        ).rejects.toMatchObject({ status: 400 });
      });
    }
  }

  it('AZ-025: PATCH /users/:id and /users/me/profile refuse a body tenant_id with 400', async () => {
    for (const metatype of [UpdateUserDto, UpdateProfileDto]) {
      await expect(
        pipe.transform({ tenant_id: OTHER_TENANT }, body(metatype)),
      ).rejects.toMatchObject({ status: 400 });
    }
  });

  it('AZ-025: PUT /profiles/:id ignores a body tenant_id and keeps the row in the caller tenant', async () => {
    const fake = seed();
    const { profiles } = await build(fake);
    const dto = await pipe.transform(
      { full_name: 'User A Renamed', tenant_id: OTHER_TENANT },
      body(UpdateProfileAdminDto),
    );
    expect(dto).toBeInstanceOf(UpdateProfileAdminDto);
    if (!(dto instanceof UpdateProfileAdminDto)) return;
    await profiles.update(adminA, USER_A, dto, reqA(SCOPE_A));
    expect(rowOf(fake, USER_A)).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      full_name: 'User A Renamed',
    });
  });

  it('AZ-025: PUT /profiles/:id answers 404 for a sibling-school, tenant-wide or foreign-tenant id and writes nothing', async () => {
    const fake = seed();
    const { profiles } = await build(fake);
    for (const id of [USER_B, TENANT_ADMIN, FOREIGN_USER]) {
      await expect(
        profiles.update(adminA, id, { full_name: 'Hijacked' }, reqA(SCOPE_A)),
      ).rejects.toBeInstanceOf(NotFoundException);
    }
    expect(fake.profiles.update).not.toHaveBeenCalled();
  });

  it('AZ-025: PATCH /users/:id answers 404 for a sibling-school, tenant-wide or foreign-tenant id and writes nothing', async () => {
    const fake = seed();
    const { admin } = await build(fake);
    for (const id of [USER_B, TENANT_ADMIN, FOREIGN_USER]) {
      await expect(
        admin.update(adminA, id, { full_name: 'Hijacked' }, reqA(SCOPE_A)),
      ).rejects.toBeInstanceOf(NotFoundException);
    }
    expect(fake.profiles.update).not.toHaveBeenCalled();
  });

  it('AZ-025: an in-scope PATCH /users/:id edit of allowed fields works', async () => {
    const fake = seed();
    const { admin } = await build(fake);
    const out = await admin.update(
      adminA,
      USER_A,
      { full_name: 'User A Edited', phone: '+254700000000' },
      reqA(SCOPE_A),
    );
    expect(out).toMatchObject({ id: USER_A, full_name: 'User A Edited' });
    expect(rowOf(fake, USER_A)).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      phone: '+254700000000',
    });
  });

  it('AZ-025: PUT /profiles/:id refuses a sign-in email change with 400', async () => {
    const fake = seed();
    const { profiles } = await build(fake);
    await expect(
      profiles.update(
        adminA,
        USER_A,
        { email: 'attacker@example.test' },
        reqA(SCOPE_A),
      ),
    ).rejects.toMatchObject({ status: 400 });
    expect(rowOf(fake, USER_A)?.email).toBe('user-a@example.test');
  });

  it('AZ-025: PATCH /users/me/profile writes only the allow-listed self fields even past validation', async () => {
    const fake = seed();
    const { users } = await build(fake);
    const smuggled = Object.assign(new UpdateProfileDto(), {
      full_name: 'Self Edited',
      ...AUTHORITY_FIELDS,
      tenant_id: OTHER_TENANT,
    });
    await users.updateProfile(USER_A, smuggled);
    expect(rowOf(fake, USER_A)).toMatchObject({
      id: USER_A,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      status: 'active',
      email_verified: false,
      full_name: 'Self Edited',
    });
    expect(rowOf(fake, USER_A)).not.toHaveProperty('role');
    expect(rowOf(fake, USER_A)).not.toHaveProperty('school_id');
  });
});

describe('AZ-040 user directory carries tenant and school predicates', () => {
  it('AZ-040: GET /users for a school-A admin lists only school-A users of the tenant', async () => {
    const fake = seed();
    const { admin } = await build(fake);
    const page = await admin.findAll(adminA, reqA(SCOPE_A), {});
    const ids = page.data.map((row) => row.id).sort();
    expect(ids).toEqual([ADMIN_A, USER_A].sort());
    expect(page.meta.total).toBe(2);
  });

  it('AZ-040: GET /users/:id for a school-B, tenant-wide or foreign-tenant user answers 404', async () => {
    const fake = seed();
    const { admin } = await build(fake);
    for (const id of [USER_B, TENANT_ADMIN, FOREIGN_USER]) {
      await expect(
        admin.findOne(adminA, id, reqA(SCOPE_A)),
      ).rejects.toBeInstanceOf(NotFoundException);
    }
    await expect(
      admin.findOne(adminA, USER_A, reqA(SCOPE_A)),
    ).resolves.toMatchObject({
      id: USER_A,
    });
  });

  it('AZ-040: GET /users/profiles-with-roles never returns school-B users or school-B role rows', async () => {
    const fake = seed();
    const { admin } = await build(fake);
    const rows = await admin.getProfilesWithRoles(adminA, reqA(SCOPE_A));
    expect(rows.map((row) => row.id).sort()).toEqual([ADMIN_A, USER_A].sort());
    for (const row of rows) {
      expect(row.organization_id).toBe(SCHOOL_A);
      expect(row.tenant_id).toBe(TENANT);
    }
    // A foreign-tenant row in a same-id school and a sibling-school row of the
    // same user must both stay out of the role lists.
    expect(rows.find((row) => row.id === ADMIN_A)?.roles).toEqual([
      { role: 'admin' },
    ]);
    expect(rows.find((row) => row.id === USER_A)?.roles).toEqual([
      { role: 'teacher' },
    ]);
  });

  it('AZ-040: a missing organization scope fails closed to an empty directory', async () => {
    const fake = seed();
    const { admin } = await build(fake);
    const page = await admin.findAll(adminA, reqA(undefined), {});
    expect(page.data).toEqual([]);
    expect(await admin.getProfilesWithRoles(adminA, reqA(undefined))).toEqual(
      [],
    );
  });
});

describe('AZ-042 own-record routes refuse a foreign :id uniformly', () => {
  it('AZ-042: GET /users/:id/roles with a foreign id answers 403 whether or not the id exists, and reads nothing', async () => {
    const fake = seed();
    const { admin } = await build(fake);
    for (const id of [USER_A, USER_B, FOREIGN_USER, MISSING_USER]) {
      await expect(admin.getUserRoles(id, adminA)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    }
    expect(fake.user_roles.findMany).not.toHaveBeenCalled();
    expect(fake.hod_assignments.findFirst).not.toHaveBeenCalled();
  });

  it('AZ-042: GET /users/:id/roles with the own id returns only own-tenant roles and no foreign HOD data', async () => {
    const fake = seed();
    const { admin } = await build(fake);
    const roles = await admin.getUserRoles(ADMIN_A, adminA);
    expect(roles).toEqual([
      {
        role: 'admin',
        tenant_id: TENANT,
        department_id: undefined,
        is_hod: false,
      },
    ]);
  });

  it('AZ-042: GET and PATCH /users/:id/locale-preference with a foreign id answer 403 whether or not the id exists, and touch nothing', async () => {
    const fake = seed();
    const { prefs } = await build(fake);
    const principal = { sub: ADMIN_A, tenant_id: TENANT };
    for (const id of [USER_A, USER_B, FOREIGN_USER, MISSING_USER]) {
      await expect(
        prefs.getLocalePreference(principal, id),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        prefs.updateLocalePreference(principal, id, { locale: 'fr' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    }
    expect(fake.user_locale_preferences.findUnique).not.toHaveBeenCalled();
    expect(fake.user_locale_preferences.upsert).not.toHaveBeenCalled();
    expect(fake.user_locale_preferences.rows).toEqual([
      expect.objectContaining({ user_id: USER_A, locale_code: 'sw' }),
    ]);
  });

  it('AZ-042: the own id reads and writes its own locale preference', async () => {
    const fake = seed();
    const { prefs } = await build(fake);
    const self = { sub: USER_A, tenant_id: TENANT };
    await expect(
      prefs.getLocalePreference(self, USER_A),
    ).resolves.toMatchObject({
      locale: 'sw',
    });
    await expect(
      prefs.updateLocalePreference(self, USER_A, { locale: 'fr' }),
    ).resolves.toMatchObject({ locale: 'fr' });
  });
});
