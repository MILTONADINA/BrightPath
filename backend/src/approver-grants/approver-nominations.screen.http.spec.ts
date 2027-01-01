import { randomUUID } from 'node:crypto';
import {
  Logger,
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { APPROVER_FAMILIES } from './approver-families';
import { NamedApproverService } from './named-approver.service';
import { ApproverGrantsHttpModule } from './approver-grants-http.module';
import {
  ADMIN,
  END,
  FAMILY,
  FOREIGN,
  PERSON,
  SCHOOL,
  TENANT,
  world,
} from './approver-grants.spec-helper';

/** Feature 30 FR-073: what the Approvers tab does, over the real guard chain
 * with only the session guard stood in. Nobody has a role label row: the
 * administrator's grant is seeded as the operator issues it, and the nominee is
 * a teacher by a role grant issued through its route.
 */
let app: INestApplication;
let w: ReturnType<typeof world>;

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

beforeEach(async () => {
  w = world();
  w.db.user_roles.rows.splice(0);
  Object.assign(w.db, {
    session_reauth_proofs: {
      findFirst: jest.fn(() =>
        Promise.resolve({
          authenticated_at: new Date(),
          method: 'password',
        }),
      ),
    },
  });
  const moduleRef = await Test.createTestingModule({
    imports: [PrismaModule, ApproverGrantsHttpModule, RoleGrantsModule],
  })
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: ADMIN,
          tenant_id: TENANT,
          sessionId: 'session-fresh',
        };
        return true;
      },
    })
    .compile();
  app = moduleRef.createNestApplication({ logger: false });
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

const BASE = `/access/schools/${SCHOOL}/approvers`;
const list = () => request(app.getHttpServer()).get(BASE).expect(200);
const write = (path: string, body: Record<string, unknown>) =>
  request(app.getHttpServer())
    .post(path)
    .set('Idempotency-Key', randomUUID())
    .send({ intent_id: randomUUID(), ...body });

/** The nominee's only staff membership: a teacher grant through its route. */
async function hire() {
  await request(app.getHttpServer())
    .post('/access/role-grants')
    .send({
      intent_id: randomUUID(),
      principal_id: PERSON,
      role: 'teacher',
      organization_id: SCHOOL,
    })
    .expect(201);
  w.clock.now = new Date(Date.now() + 1000);
}

describe('the approvers screen over HTTP (FR-073)', () => {
  it('FR-073 (BP-GRANT-ISSUE-001, BP-GRANT-REVOKE-001): a grant-only administrator names a grant-only person, reads them by name beside the closed family list, and withdraws them', async () => {
    const profile = w.db.profiles.rows.find((row) => row.id === PERSON);
    if (!profile) throw new Error('the world has no PERSON profile');
    profile.full_name = 'Amina Nominee';
    // First in the table, so a read without the tenant predicate meets it first.
    w.db.profiles.rows.unshift({
      id: PERSON,
      tenant_id: FOREIGN,
      full_name: 'Another Tenant Name',
      status: 'active',
    });
    await hire();
    expect(w.db.user_roles.rows).toHaveLength(0);

    const before = await list();
    expect(before.body.families).toEqual([...APPROVER_FAMILIES]);
    expect(before.body.items).toEqual([]);

    const made = await write(BASE, {
      family: FAMILY,
      person_id: PERSON,
      effective_to: END.toISOString(),
      reason: 'Appointed by the school board',
    }).expect(201);
    expect(made.body.person_name).toBe('Amina Nominee');
    const named = await list();
    expect(named.body.items).toEqual([
      expect.objectContaining({
        id: made.body.id,
        person_name: 'Amina Nominee',
        state: 'ACTIVE',
      }),
    ]);

    await write(`${BASE}/${made.body.id}/withdrawals`, {
      family: FAMILY,
      reason: 'Left the board',
    }).expect(201);
    const after = await list();
    expect(after.body.items).toEqual([
      expect.objectContaining({ id: made.body.id, state: 'WITHDRAWN' }),
    ]);
  });

  it('shows a nomination as not active while its person holds no live staff grant', async () => {
    await hire();
    const made = await write(BASE, {
      family: FAMILY,
      person_id: PERSON,
      effective_to: END.toISOString(),
      reason: 'Appointed by the school board',
    }).expect(201);
    const check = new NamedApproverService(w.prisma, {
      user: { tenant_id: TENANT },
    });
    const states = async () =>
      ((await list()).body.items as { state: string }[]).map((n) => n.state);
    const grant = w.db.access_grants.rows.find((row) => row.role === 'teacher');
    if (!grant) throw new Error('the teacher grant was not written');

    await request(app.getHttpServer())
      .post(`/access/role-grants/${String(grant.id)}/revocations`)
      .send({
        intent_id: randomUUID(),
        reason: 'Contract over',
      })
      .expect(201);
    expect(await states()).toEqual(['NOT_ACTIVE']);
    await expect(
      check.requireNamedApprover(SCHOOL, FAMILY, PERSON),
    ).rejects.toMatchObject({
      response: { code: 'APPROVER_NOT_NAMED' },
    });

    await hire();
    expect(await states()).toEqual(['ACTIVE']);
    await expect(
      check.requireNamedApprover(SCHOOL, FAMILY, PERSON),
    ).resolves.toBeUndefined();
    expect(made.body.state).toBe('ACTIVE');
  });
});
