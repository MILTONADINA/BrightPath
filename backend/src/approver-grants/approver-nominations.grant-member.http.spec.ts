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
import { ApproverGrantsHttpModule } from './approver-grants-http.module';
import { NamedApproverService } from './named-approver.service';
import {
  ADMIN,
  END,
  FAMILY,
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from './approver-grants.spec-helper';

/** Feature 30 FR-022 with FR-072: a staff member by role grant, with no role
 * label row, is a school member. The nominee's staff grant and its revocation
 * go through the role-grant routes; the administrator's own grant is seeded,
 * as the platform operator issues it.
 */
const SESSION = 'session-fresh';
const OTHER_FAMILY = 'university.waivers';
type World = ReturnType<typeof world>;

let app: INestApplication;
let w: World;

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

beforeEach(async () => {
  w = world();
  // No role label row for anyone: the operator chain writes none.
  w.db.user_roles.rows.splice(0);
  // The administrator of this school administers the sibling school too.
  w.seed({ organization_id: SIBLING });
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
          sessionId: SESSION,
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

/** The database clock follows the process clock that dated the role grants. */
const tick = (aheadMs = 0) => {
  w.clock.now = new Date(Date.now() + 1000 + aheadMs);
};

/** A teacher grant issued by the school administrator, through its route. */
async function hire(over: Record<string, unknown> = {}): Promise<string> {
  const issued = await request(app.getHttpServer())
    .post('/access/role-grants')
    .send({
      intent_id: randomUUID(),
      principal_id: PERSON,
      role: 'teacher',
      organization_id: SCHOOL,
      ...over,
    })
    .expect(201);
  tick();
  return String(issued.body.id);
}

const revoke = (grantId: string) =>
  request(app.getHttpServer())
    .post(`/access/role-grants/${grantId}/revocations`)
    .send({ intent_id: randomUUID(), reason: 'Left the school' })
    .expect(201);

const name = (school: string = SCHOOL, over: Record<string, unknown> = {}) =>
  request(app.getHttpServer())
    .post(`/access/schools/${school}/approvers`)
    .set('Idempotency-Key', randomUUID())
    .send({
      intent_id: randomUUID(),
      family: FAMILY,
      person_id: PERSON,
      effective_to: END.toISOString(),
      reason: 'Appointed by the school board',
      ...over,
    });

const checker = () =>
  new NamedApproverService(w.prisma, { user: { tenant_id: TENANT } });
const admitted = () => checker().isNamedApprover(SCHOOL, FAMILY, PERSON);
/** What a colleague who is not named is told: whether anyone usable is. */
const answerToOthers = () => checker().decision(SCHOOL, FAMILY, OTHER);
const refusedAsNonMember = (response: request.Response) => {
  expect(response.status).toBe(403);
  expect(response.body.code).toBe('APPROVER_PERSON_NOT_IN_SCHOOL');
};

describe('a staff member by grant is a school member (FR-022, FR-072)', () => {
  it('names a staff member who holds only a role grant, and the approval check admits them', async () => {
    await hire();
    const made = await name().expect(201);
    expect(made.body).toMatchObject({ person_id: PERSON, state: 'ACTIVE' });
    expect(w.db.user_roles.rows).toHaveLength(0);
    expect(await admitted()).toBe(true);
    expect(await checker().isNamedApprover(SCHOOL, FAMILY, PERSON, w.tx)).toBe(
      true,
    );
    expect(await answerToOthers()).toBe('APPROVER_NOT_NAMED');
  });

  it('refuses the same person at a sibling school', async () => {
    await hire();
    refusedAsNonMember(await name(SIBLING));
    await name().expect(201);
  });

  it('refuses a staff grant of another tenant', async () => {
    const grantId = await hire();
    const grant = w.db.access_grants.rows.find((row) => row.id === grantId);
    Object.assign(grant ?? {}, { tenant_id: FOREIGN });
    refusedAsNonMember(await name());
    Object.assign(grant ?? {}, { tenant_id: TENANT });
    await name().expect(201);
  });

  it('refuses an ended staff grant', async () => {
    await hire({
      effective_to: new Date(Date.now() + 60_000).toISOString(),
    });
    await name().expect(201);
    tick(120_000);
    refusedAsNonMember(await name(SCHOOL, { family: OTHER_FAMILY }));
  });

  it('stops counting a nominee once their staff grant ends', async () => {
    await hire({
      effective_to: new Date(Date.now() + 60_000).toISOString(),
    });
    await name().expect(201);
    expect(await admitted()).toBe(true);
    tick(120_000);
    expect(await admitted()).toBe(false);
    expect(await answerToOthers()).toBe('APPROVER_NOT_NAMED_YET');
  });

  it('refuses a revoked staff grant', async () => {
    const grantId = await hire();
    await name().expect(201);
    await revoke(grantId);
    refusedAsNonMember(await name(SCHOOL, { family: OTHER_FAMILY }));
  });

  it('stops counting a nominee once their staff grant is revoked', async () => {
    const grantId = await hire();
    await name().expect(201);
    expect(await admitted()).toBe(true);
    await revoke(grantId);
    expect(await admitted()).toBe(false);
    expect(await checker().isNamedApprover(SCHOOL, FAMILY, PERSON, w.tx)).toBe(
      false,
    );
    expect(await answerToOthers()).toBe('APPROVER_NOT_NAMED_YET');
  });

  it('never lets the administrator name themself', async () => {
    const refused = await name(SCHOOL, { person_id: ADMIN }).expect(403);
    expect(refused.body.code).toBe('APPROVER_SELF_NAMING');
  });
});
