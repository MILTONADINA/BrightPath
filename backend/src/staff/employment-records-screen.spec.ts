/**
 * Feature 17 AS-EC-AC1 to AC3 through the real routes: the guards, the replay
 * cache and the validation pipe are real; the database and the sign-in are
 * replaced. Nobody holds a user_roles row.
 */
import {
  type ExecutionContext,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import {
  type GrantWorld,
  grantWorld,
  OTHER_TENANT,
  PERSON,
  refusals,
  SCHOOL,
  TENANT,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { EncryptionService } from '../common/encryption.service';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { EmploymentChoicesController } from './employment-choices.controller';
import { EmploymentChoicesService } from './employment-choices.service';
import { EmploymentRelationshipsBoundaryController } from './employment-relationships-boundary.controller';
import { EmploymentRelationshipsDuplicatesService } from './employment-relationships-duplicates.service';
import { EmploymentRelationshipsExitService } from './employment-relationships-exit.service';
import { EmploymentRelationshipsLinkageController } from './employment-relationships-linkage.controller';
import { EmploymentRelationshipsLinkageService } from './employment-relationships-linkage.service';
import { EmploymentRelationshipsReadService } from './employment-relationships-read.service';
import { EmploymentRelationshipsTermsService } from './employment-relationships-terms.service';
import { EmploymentRelationshipsController } from './employment-relationships.controller';

const ENDER = '30000000-0000-4000-8000-000000000009';
const STAFF = '40000000-0000-4000-8000-000000000001';
const MEMBER = '30000000-0000-4000-8000-000000000003';

let app: INestApplication;
let world: GrantWorld;

beforeEach(async () => {
  world = grantWorld({
    staff: [
      {
        id: STAFF,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        deleted_at: null,
        profile_id: null,
        users: { tenant_id: TENANT, first_name: 'Ada', last_name: 'Otieno' },
      },
    ],
  });
  world.rows('profiles').push({
    id: ENDER,
    tenant_id: TENANT,
    status: 'active',
    archived_at: null,
  });
  world.grant({ principal_id: ENDER, role: 'teacher' });
  // The provider session's elevation, which each write reads again.
  world.db.$queryRaw = () =>
    Promise.resolve([
      {
        factor_id: 'f',
        elevated_at: new Date(),
        principal_epoch: 1,
        has_verified_factor: true,
      },
    ]);
  const module = await Test.createTestingModule({
    imports: [PrismaModule],
    controllers: [
      EmploymentChoicesController,
      EmploymentRelationshipsController,
      EmploymentRelationshipsBoundaryController,
      EmploymentRelationshipsLinkageController,
    ],
    providers: [
      EmploymentChoicesService,
      EmploymentRelationshipsTermsService,
      EmploymentRelationshipsReadService,
      EmploymentRelationshipsExitService,
      EmploymentRelationshipsLinkageService,
      EmploymentRelationshipsDuplicatesService,
      { provide: EncryptionService, useValue: {} },
      { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
    ],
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
        const sub = r.headers['x-principal'] ?? PERSON;
        r.user = {
          sub,
          tenant_id: r.headers['x-tenant'] ?? TENANT,
          sessionId: 'session-1',
          actorSub: r.headers['x-impersonator'],
        };
        attachSnapshot(r, {
          kind: 'request',
          subjectId: sub,
          mfa: { sessionProven: r.headers['x-factor'] !== 'none' },
        } as unknown as Parameters<typeof attachSnapshot>[1]);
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

const grantAll = (principal: string, capabilities: string[]) =>
  capabilities.forEach((capability) =>
    world.named(capability, { principal_id: principal }),
  );

const reauthed = (principal: string) =>
  world.rows('session_reauth_proofs').push({
    id: randomUUID(),
    tenant_id: TENANT,
    user_id: principal,
    session_id: 'session-1',
    authenticated_at: new Date(),
    method: 'password',
  });

const get = (path: string, headers: Record<string, string> = {}) =>
  request(app.getHttpServer()).get(path).set(headers);

const post = (
  path: string,
  body: Record<string, unknown>,
  headers: Record<string, string> = {},
) => request(app.getHttpServer()).post(path).set(headers).send(body);

const employment = () => ({
  intent_id: randomUUID(),
  staff_id: STAFF,
  organization_id: SCHOOL,
  effective_from: '2026-01-05',
  proof_class: 'paper_held_by_school',
  proof_issuer: 'Head office',
  proof_date: '2026-01-02',
});

const exit = () => ({
  intent_id: randomUUID(),
  effective_at: new Date(Date.now() + 86_400_000).toISOString(),
  reason: 'End of contract',
  expected_version: 1,
});

describe('AS-EC-AC1 from a staff record and no employment to a scheduled exit', () => {
  it('the holder picks, records and reads; another holder ends it', async () => {
    grantAll(PERSON, [
      'hr.employment.create',
      'hr.employment.read',
      'hr.exit.schedule',
    ]);
    grantAll(ENDER, ['hr.exit.schedule']);
    const before = await get('/hr/employment-choices').expect(200);
    expect(before.body.data).toEqual([
      expect.objectContaining({
        staff_id: STAFF,
        organization_id: SCHOOL,
        display_name: 'Ada Otieno',
        employment: null,
      }),
    ]);

    const created = await post('/hr/employments', employment()).expect(201);
    const id = created.body.employment.id as string;
    const after = await get('/hr/employment-choices').expect(200);
    expect(after.body.data[0].employment).toMatchObject({
      id,
      current_version: 1,
      exit: null,
    });
    const list = await get('/hr/employments').expect(200);
    expect(list.body.data).toHaveLength(1);
    await get(`/hr/employments/${id}`).expect(200);

    reauthed(PERSON);
    await post(`/hr/employments/${id}/exit`, exit()).expect(403);
    expect(world.rows('hr_exit_transitions')).toHaveLength(0);

    // One body for the refusal and the retry: the refused intent stays usable.
    const ending = exit();
    await post(`/hr/employments/${id}/exit`, ending, {
      'x-principal': ENDER,
    }).expect(403);
    reauthed(ENDER);
    await post(`/hr/employments/${id}/exit`, ending, {
      'x-principal': ENDER,
    }).expect(201);
    expect(world.rows('hr_exit_transitions')).toHaveLength(1);
  });
});

describe('AS-EC-AC2 only the stored grant of the school admits', () => {
  const routes: [string, string, string][] = [
    ['hr.employment.read', 'get', '/hr/employment-choices'],
    ['hr.employment.read', 'get', '/hr/employments'],
    ['hr.employment.read', 'get', `/hr/employments/${STAFF}`],
    ['hr.employment.create', 'post', '/hr/employments'],
    ['hr.employment.version', 'post', `/hr/employments/${STAFF}/versions`],
    ['hr.exit.schedule', 'post', `/hr/employments/${STAFF}/exit`],
    ['hr.exit.schedule', 'delete', `/hr/employments/${STAFF}/exit`],
    ['hr.linkage.read', 'get', `/hr/linkages?organization_id=${SCHOOL}`],
    [
      'hr.linkage.read',
      'get',
      `/hr/linkages/possible-duplicates?organization_id=${SCHOOL}`,
    ],
    [
      'hr.partition.health.read',
      'get',
      `/hr/staff/${STAFF}/partitions/health?purpose=review`,
    ],
  ];
  const send = (
    method: string,
    path: string,
    headers: Record<string, string> = {},
  ) =>
    request(app.getHttpServer())
      [method as 'get' | 'post' | 'delete'](path)
      .set(headers)
      .send(method === 'get' ? undefined : employment());

  it.each(routes)('%s %s %s', async (capability, method, path) => {
    for (const [name, arrange] of refusals(capability)) {
      world.rows('access_grants').length = 1;
      world.rows('access_grant_revocations').length = 0;
      arrange(world);
      const answer = await send(method, path);
      // A sibling grant narrows the request to the sibling: nothing of SCHOOL.
      if (name === 'a grant at a sibling school') {
        expect([name, answer.status]).not.toEqual([name, 201]);
        if (answer.status === 200) expect(answer.body.data).toEqual([]);
        continue;
      }
      expect([name, answer.status]).toEqual([name, 403]);
    }
    world.rows('access_grants').length = 1;
    world.rows('access_grant_revocations').length = 0;
    world.named(capability);
    expect((await send(method, path, { 'x-impersonator': ENDER })).status).toBe(
      403,
    );
    expect(
      (await send(method, path, { 'x-tenant': OTHER_TENANT })).status,
    ).toBe(403);
    expect(world.rows('hr_employments')).toHaveLength(0);
    expect(world.rows('hr_exit_transitions')).toHaveLength(0);
  });

  it('refuses a linkage record to a holder of every grant', async () => {
    grantAll(PERSON, ['hr.linkage.read', 'hr.employment.create']);
    const answer = await post('/hr/linkages', {
      intent_id: randomUUID(),
      kind: 'person_account',
      scope_kind: 'LEAF',
      organization_id: SCHOOL,
      left_ref: STAFF,
      right_ref: MEMBER,
      proof_ref: 'file 1',
      verified_by: ENDER,
    }).expect(404);
    expect(answer.body.code).toBe('RELEASE.OPERATION.DISABLED');
    expect(world.rows('hr_linkages')).toHaveLength(0);
  });
});

describe('AS-EC-AC3 step-up before any write, then once', () => {
  it('refuses without the factor and records the same intent once', async () => {
    grantAll(PERSON, ['hr.employment.create']);
    const body = employment();
    const key = { 'Idempotency-Key': body.intent_id };
    const refused = await post('/hr/employments', body, {
      ...key,
      'x-factor': 'none',
    }).expect(403);
    expect(refused.body.code).toBe('SECURITY.STEP_UP.REQUIRED');
    expect(world.rows('hr_employments')).toHaveLength(0);
    await post('/hr/employments', body, key).expect(201);
    await post('/hr/employments', body, key).expect(201);
    expect(world.rows('hr_employments')).toHaveLength(1);
  });
});
