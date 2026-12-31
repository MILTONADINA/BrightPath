/**
 * D17-HIRE-001 to 005 (BM-070) through the real routes: the module, its guard,
 * the replay cache and the validation pipe are real; the database and the
 * authentication are replaced.
 */
import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import { PrismaModule } from '../../prisma/prisma.module';
import { PrismaService } from '../../prisma/prisma.service';
import { StaffHireModule } from './hire-existing-member.module';
import {
  ADMIN,
  AT_SIBLING,
  HireWorld,
  hireWorld,
  LAPSED,
  MEMBER,
  OTHER_TENANT,
  SCHOOL,
  SIBLING,
  SIBLING_ADMIN,
  STAFFED,
  STAFFED_ELSEWHERE,
  TENANT,
} from './hire-world.spec-helper';

let app: INestApplication;
let world: HireWorld;

beforeEach(async () => {
  world = hireWorld();
  const module = await Test.createTestingModule({
    imports: [PrismaModule, StaffHireModule],
    providers: [{ provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor }],
  })
    .overrideProvider(PrismaService)
    .useValue(world.db)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const r = context.switchToHttp().getRequest<{
          headers: Record<string, string>;
          user: object;
        }>();
        r.user = {
          sub: r.headers['x-principal'],
          tenant_id: r.headers['x-tenant'] ?? TENANT,
          actorSub: r.headers['x-impersonator'],
        };
        attachSnapshot(r, {
          assurance: r.headers['x-assurance'] ?? 'aal2',
        } as Parameters<typeof attachSnapshot>[1]);
        return true;
      },
    })
    .compile();
  app = module.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
});
afterEach(() => app.close());

const list = (
  principal = ADMIN,
  query = '',
  headers: Record<string, string> = {},
  school = SCHOOL,
) => {
  const sent = request(app.getHttpServer())
    .get(`/schools/${school}/staff-candidates${query}`)
    .set('x-principal', principal);
  for (const [name, value] of Object.entries(headers)) sent.set(name, value);
  return sent;
};

const hire = (
  userId: string,
  principal = ADMIN,
  headers: Record<string, string> = {},
  school = SCHOOL,
) => {
  const sent = request(app.getHttpServer())
    .post(`/schools/${school}/staff-records`)
    .set('x-principal', principal)
    .set('Idempotency-Key', randomUUID());
  for (const [name, value] of Object.entries(headers)) sent.set(name, value);
  return sent.send({ userId });
};

const staffAt = () => world.tables.staff.rows.length;
type Page = { items: { userId: string }[]; nextCursor: string | null };
const ids = (body: unknown) => (body as Page).items.map((item) => item.userId);

describe('D17-HIRE-002 the member list', () => {
  it('[D17-HIRE-002] lists live staff members of this school without a staff row, names only', async () => {
    const page = await list().expect(200);
    expect(page.body).toEqual({
      items: [
        { userId: MEMBER, displayName: 'Musa Member' },
        { userId: STAFFED_ELSEWHERE, displayName: 'Ema Elsewhere' },
      ],
      nextCursor: null,
      pagination: 'LIVE_KEYSET',
    });
  });

  it('[D17-HIRE-002] pages with a cursor and refuses more than 100', async () => {
    const first = await list(ADMIN, '?limit=1').expect(200);
    expect(ids(first.body)).toEqual([MEMBER]);
    const second = await list(ADMIN, `?limit=1&after=${MEMBER}`).expect(200);
    expect(ids(second.body)).toEqual([STAFFED_ELSEWHERE]);
    await list(ADMIN, '?limit=101').expect(400);
  });

  it('[D17-HIRE-002] a cursor naming a person outside the school behaves like one naming nobody', async () => {
    // Both sit between the school's members and its last one; nobody holds ...08.
    const nobody = '30000000-0000-4000-8000-000000000008';
    const outside = await list(ADMIN, `?after=${AT_SIBLING}`).expect(200);
    const unknown = await list(ADMIN, `?after=${nobody}`).expect(200);
    expect(ids(outside.body)).toEqual([STAFFED_ELSEWHERE]);
    expect(outside.body).toEqual(unknown.body);
  });
});

describe('D17-HIRE-003 the hire', () => {
  it('[D17-HIRE-003 D17-HIRE-004] writes one staff row with an empty hire date and grants nothing', async () => {
    const before = staffAt();
    const grants = world.tables.access_grants.rows.length;
    const created = await hire(MEMBER).expect(201);
    expect(staffAt()).toBe(before + 1);
    const row = world.tables.staff.rows.at(-1);
    expect(row).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      user_id: MEMBER,
      profile_id: MEMBER,
      hire_date: null,
      date_of_birth: null,
    });
    expect(created.body).toEqual({
      staffId: row?.id,
      userId: MEMBER,
      organizationId: SCHOOL,
      accessGranted: false,
    });
    expect(world.tables.access_grants.rows).toHaveLength(grants);
    expect(world.tables.audit_logs.rows).toEqual([
      expect.objectContaining({
        action: 'staff.hire',
        user_id: ADMIN,
        school_id: SCHOOL,
        resource_id: row?.id,
      }),
    ]);
    expect(ids((await list()).body)).not.toContain(MEMBER);
  });

  it('[D17-HIRE-003] one intent is one row, and a second hire is refused', async () => {
    const before = staffAt();
    const key = { 'Idempotency-Key': 'intent-hire-0001' };
    const first = await hire(MEMBER, ADMIN, key).expect(201);
    const again = await hire(MEMBER, ADMIN, key).expect(201);
    expect(again.body).toEqual(first.body);
    const second = await hire(MEMBER).expect(409);
    expect(second.body).toMatchObject({ code: 'STAFF.RECORD.ALREADY_EXISTS' });
    expect(staffAt()).toBe(before + 1);
  });

  it.each([
    [STAFFED, 'STAFF.RECORD.ALREADY_EXISTS'],
    [STAFFED_ELSEWHERE, 'STAFF.RECORD.OTHER_SCHOOL'],
  ])(
    '[D17-HIRE-003 D17-HIRE-006] refuses a person who already has a staff row (%s)',
    async (person, code) => {
      const before = staffAt();
      const refused = await hire(person).expect(409);
      expect(refused.body).toMatchObject({ code });
      expect(JSON.stringify(refused.body)).not.toContain(SIBLING);
      expect(staffAt()).toBe(before);
    },
  );

  it.each([
    ['whose staff grant ended', LAPSED],
    ['who is staff at the sibling school only', AT_SIBLING],
    ['nobody knows', '30000000-0000-4000-8000-0000000000f0'],
  ])('[D17-HIRE-003] refuses a person %s', async (_why, person) => {
    const before = staffAt();
    await hire(person).expect(404);
    expect(staffAt()).toBe(before);
  });

  it('[D17-HIRE-003] refuses a person whose grant was revoked before the write', async () => {
    const row = world.tables.access_grants.rows.find(
      (grant) => grant.principal_id === MEMBER,
    );
    world.tables.access_grant_revocations.rows.push({
      tenant_id: TENANT,
      grant_id: row?.id,
    });
    await hire(MEMBER).expect(404);
  });

  it('[D17-HIRE-003] the seat limit refuses and writes nothing', async () => {
    world.seats.max = staffAt();
    const before = staffAt();
    const refused = await hire(MEMBER);
    expect(refused.body).toMatchObject({ code: 'QUOTA.STAFF_LIMIT' });
    expect(staffAt()).toBe(before);
    expect(world.tables.audit_logs.rows).toHaveLength(0);
  });

  it('[D17-HIRE-003] requires an intent key and takes no other field', async () => {
    await request(app.getHttpServer())
      .post(`/schools/${SCHOOL}/staff-records`)
      .set('x-principal', ADMIN)
      .send({ userId: MEMBER })
      .expect(400);
    await request(app.getHttpServer())
      .post(`/schools/${SCHOOL}/staff-records`)
      .set('x-principal', ADMIN)
      .set('Idempotency-Key', randomUUID())
      .send({ userId: MEMBER, hireDate: '2026-12-01' })
      .expect(400);
  });

  it('[D17-HIRE-005] an administrator cannot record themselves, and nothing is written', async () => {
    const before = staffAt();
    const refused = await hire(ADMIN).expect(403);
    expect(refused.body).toMatchObject({ code: 'STAFF.HIRE.SELF_REFUSED' });
    await hire(ADMIN.toUpperCase()).expect(403);
    expect(staffAt()).toBe(before);
  });
});

describe('D17-HIRE-001 who may hire', () => {
  const refusals: [string, () => [string, Record<string, string>]][] = [
    ['a teacher', () => [MEMBER, {}]],
    ['the sibling school administrator', () => [SIBLING_ADMIN, {}]],
    ['another tenant', () => [ADMIN, { 'x-tenant': OTHER_TENANT }]],
    ['an impersonated session', () => [ADMIN, { 'x-impersonator': MEMBER }]],
    [
      'an administrator whose grant ended',
      () => {
        for (const grant of world.tables.access_grants.rows)
          if (grant.principal_id === ADMIN)
            grant.effective_to = new Date('2020-01-01T00:00:00Z');
        return [ADMIN, {}];
      },
    ],
    [
      'an administrator of a school that is no longer active',
      () => {
        world.tables.organizations.rows[0].is_active = false;
        return [ADMIN, {}];
      },
    ],
  ];

  it.each(refusals)('[D17-HIRE-001] refuses %s', async (_who, arrange) => {
    const [principal, headers] = arrange();
    const before = staffAt();
    await list(principal, '', headers).expect(403);
    await hire(MEMBER, principal, headers).expect(403);
    expect(staffAt()).toBe(before);
  });

  it('[D17-HIRE-001] demands the second factor', async () => {
    const weak = { 'x-assurance': 'aal1' };
    for (const response of [
      await list(ADMIN, '', weak),
      await hire(MEMBER, ADMIN, weak),
    ]) {
      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({ code: 'AUTH.MFA.REQUIRED' });
    }
  });

  it('[D17-HIRE-001] the sibling administrator sees only the sibling school', async () => {
    const page = await list(SIBLING_ADMIN, '', {}, SIBLING).expect(200);
    expect(ids(page.body)).toEqual([AT_SIBLING]);
  });
});
