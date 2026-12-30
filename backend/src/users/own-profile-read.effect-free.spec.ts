/**
 * features/feature-21, "Own profile read (effect-free)", OP-1 to OP-3:
 * `GET /users/me/profile` through the real route, service, filter and
 * envelope, over a stored-row double that records every write.
 */
import { INestApplication, ExecutionContext } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { SecurityService } from '../security/security.service';
import { ensureInvitationSetupProfile } from '../auth/web-ceremonies/invitation-setup.helper';
import { writeAcceptedProfile } from '../onboarding/onboarding-invitation-profile.helper';
import { createStaffIdentityRows } from '../staff/staff-identity-attachment.helper';
import { createImportedStaffIdentity } from '../misc/misc-staff-import-identity.helper';
import { createScopedProfile } from './users-create-school.helper';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { UsersProfileService } from './users-profile.service';

const PERSON = '00000000-0000-4000-8000-0000000000a1';
const TENANT = '00000000-0000-4000-8000-0000000000b1';
const SCHOOL = '00000000-0000-4000-8000-0000000000c1';
const EMAIL = 'person@example.test';

type Row = Record<string, unknown>;

/** Profile rows as stored, and every write any caller attempted. */
function store() {
  const rows = new Map<string, Row>();
  const writes: string[] = [];
  const save = (id: string, data: Row) => {
    const row = { ...rows.get(id), ...data, id };
    rows.set(id, row);
    return Promise.resolve(row);
  };
  const db = {
    profiles: {
      findUnique: ({ where }: { where: { id: string } }) =>
        Promise.resolve(rows.get(where.id) ?? null),
      create: ({ data }: { data: Row }) => {
        writes.push('profiles.create');
        return save(data.id as string, data);
      },
      upsert: (args: { where: { id: string }; create: Row; update: Row }) => {
        writes.push('profiles.upsert');
        return save(
          args.where.id,
          rows.has(args.where.id) ? args.update : args.create,
        );
      },
      update: ({ where, data }: { where: { id: string }; data: Row }) => {
        writes.push('profiles.update');
        return save(where.id, data);
      },
      updateMany: () => {
        writes.push('profiles.updateMany');
        return Promise.resolve({ count: 1 });
      },
    },
    // The provider knows the person, as it does for a real signed-in caller.
    auth_users: {
      findUnique: () =>
        Promise.resolve({
          id: PERSON,
          email: EMAIL,
          raw_user_meta_data: { full_name: 'A Person' },
        }),
    },
    organizations: {
      findFirst: () => Promise.resolve({ id: SCHOOL }),
    },
    // Invitation setup asks whether an operator grant names the account.
    access_grants: { findFirst: () => Promise.resolve(null) },
    public_users: { create: () => Promise.resolve({}) },
    security_audit_events: { findMany: () => Promise.resolve([]) },
    $executeRaw: () => Promise.resolve(1),
    $queryRaw: () => Promise.resolve([]),
  };
  return { rows, writes, db };
}

async function appOver(db: unknown): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    controllers: [UsersController],
    providers: [
      UsersService,
      UsersProfileService,
      { provide: PrismaService, useValue: db },
      { provide: SecurityService, useValue: {} },
      { provide: 'SUPABASE_CLIENT', useValue: {} },
      { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: Row }>().user = {
          sub: PERSON,
        };
        return true;
      },
    })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  return app;
}

const read = (app: INestApplication) =>
  request(app.getHttpServer() as never).get('/users/me/profile');

describe('OP-1 / OP-2: reading the own profile', () => {
  let app: INestApplication;
  afterEach(() => app.close());

  it('returns the stored row and writes nothing', async () => {
    const world = store();
    world.rows.set(PERSON, { id: PERSON, tenant_id: TENANT, email: EMAIL });
    app = await appOver(world.db);
    const answer = await read(app);
    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ data: { id: PERSON, email: EMAIL } });
    expect(world.writes).toEqual([]);
  });

  it('answers 404 NOT_FOUND for a person without a row and writes nothing', async () => {
    const world = store();
    app = await appOver(world.db);
    const answer = await read(app);
    expect(answer.status).toBe(404);
    expect(answer.body).toMatchObject({ error: { code: 'NOT_FOUND' } });
    expect(world.writes).toEqual([]);
    expect([...world.rows.keys()]).toEqual([]);
  });
});

/** OP-3: each creating flow's own writer, run over the same stored rows. */
const FLOWS: ReadonlyArray<
  readonly [string, (world: ReturnType<typeof store>) => Promise<unknown>]
> = [
  [
    'the invitation setup ceremony',
    ({ db }) => ensureInvitationSetupProfile(db as never, PERSON, EMAIL),
  ],
  [
    'invitation acceptance',
    ({ db }) =>
      writeAcceptedProfile(
        db as never,
        PERSON,
        { tenant_id: TENANT, display_name: 'A Person', email: EMAIL },
        SCHOOL,
        null,
      ),
  ],
  [
    'staff creation',
    ({ db }) =>
      createStaffIdentityRows(
        db as never,
        { fullName: 'A Person', email: EMAIL } as never,
        PERSON,
        TENANT,
        SCHOOL,
      ),
  ],
  [
    'staff import',
    ({ db }) =>
      createImportedStaffIdentity(
        db as never,
        { full_name: 'A Person', email: EMAIL } as never,
        PERSON,
        TENANT,
        SCHOOL,
      ),
  ],
  [
    'directory-user creation',
    ({ db }) =>
      createScopedProfile(
        db as never,
        TENANT,
        { id: PERSON, organization_id: SCHOOL } as never,
        EMAIL,
        { tenantWide: true, organizationIds: [] },
      ),
  ],
];

describe('OP-3: a person has a row before their first read', () => {
  let app: INestApplication;
  afterEach(() => app.close());

  it.each(FLOWS)(
    '%s writes the row the read returns',
    async (_name, create) => {
      const world = store();
      app = await appOver(world.db);
      await create(world);
      const written = [...world.writes];
      const answer = await read(app);
      expect(answer.status).toBe(200);
      expect(answer.body).toMatchObject({ data: { id: PERSON } });
      expect(world.writes).toEqual(written);
    },
  );
});
