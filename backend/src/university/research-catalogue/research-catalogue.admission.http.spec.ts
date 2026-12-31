/**
 * Feature 77 FR-029 (and FR-025) over the real guard chain: the shipped module,
 * RolesGuard and NamedApproverService, with a nomination written through its
 * product route. Only the session guard, the database and the audit writer are
 * doubled, and no `user_roles` row exists for anyone.
 */
import { randomUUID } from 'node:crypto';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  ADMIN,
  END,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { ApproverGrantsHttpModule } from '../../approver-grants/approver-grants-http.module';
import { RoleGrantsModule } from '../../auth/role-grants/role-grants.module';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { PrismaModule } from '../../prisma/prisma.module';
import { PrismaService } from '../../prisma/prisma.service';
import { stagingDutiesOf } from '../../ux-journeys/route-admission-publication.helper';
import { ResearchCatalogueModule } from './research-catalogue.module';
import { FakeDb, intent } from './research-catalogue.spec-helper';

jest.mock('../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(() => Promise.resolve({})),
}));

const FAMILY = 'university.research_catalogue';
const DUTY = 'BP-BLUEPRINT-0595-001:APPROVE';
const routeOf = (school: string) =>
  `/university/research-catalogue/${school}/activations`;
const BODY = {
  family: 'BP-RESEARCH-001',
  profile_version: '2027.1',
  reason: 'Board resolution 4',
  intent_id: intent(1),
};

let app: INestApplication;
let w: ReturnType<typeof world>;
let research: FakeDb;
let session: { sub: string; actorSub?: string };

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

beforeEach(async () => {
  w = world();
  research = new FakeDb();
  w.db.user_roles.rows.splice(0);
  const grantsQuery = w.db.$queryRaw.getMockImplementation();
  w.db.$queryRaw.mockImplementation((query) =>
    Array.isArray(query) && query.join('').includes('clock_timestamp()')
      ? (Promise.resolve([{ now: research.now }]) as never)
      : grantsQuery!(query),
  );
  Object.assign(w.db, {
    research_family_activations: research.research_family_activations,
    research_family_activation_revocations:
      research.research_family_activation_revocations,
    session_reauth_proofs: {
      findFirst: jest.fn(() =>
        Promise.resolve({ authenticated_at: new Date(), method: 'password' }),
      ),
    },
  });
  session = { sub: ADMIN };
  const moduleRef = await Test.createTestingModule({
    imports: [
      PrismaModule,
      ApproverGrantsHttpModule,
      RoleGrantsModule,
      ResearchCatalogueModule,
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          ...session,
          tenant_id: TENANT,
          sessionId: 'session-fresh',
        };
        return true;
      },
    })
    .compile();
  app = moduleRef.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
});
afterEach(() => app.close());

const http = () => request(app.getHttpServer());
const write = (path: string, body: object) =>
  http()
    .post(path)
    .set('Idempotency-Key', randomUUID())
    .send({ intent_id: randomUUID(), ...body });

/** The nominee joins the school and is named, each through its product route. */
async function name(): Promise<void> {
  session = { sub: ADMIN };
  await write('/access/role-grants', {
    principal_id: PERSON,
    role: 'teacher',
    organization_id: SCHOOL,
  }).expect(201);
  w.clock.now = new Date(Date.now() + 1000);
  await write(`/access/schools/${SCHOOL}/approvers`, {
    family: FAMILY,
    person_id: PERSON,
    effective_to: END.toISOString(),
    reason: 'Appointed by the school board',
  }).expect(201);
  w.clock.now = new Date(Date.now() + 2000);
}

async function statuses(school: string): Promise<number[]> {
  return [
    (await http().get(routeOf(school))).status,
    (await http().post(routeOf(school)).send(BODY)).status,
    (
      await http()
        .post(`${routeOf(school)}/${intent(5)}/revoke`)
        .send({ reason: 'No longer offered', intent_id: intent(2) })
    ).status,
  ];
}

describe('feature 77 FR-029 the school-named research catalogue approver', () => {
  it('the person the school named activates, reads and withdraws at that school', async () => {
    await name();
    session = { sub: PERSON };
    const created = await http().post(routeOf(SCHOOL)).send(BODY).expect(201);
    const id = (created.body as { id: string }).id;
    const page = await http().get(routeOf(SCHOOL)).expect(200);
    expect((page.body as { items: { id: string }[] }).items).toEqual([
      expect.objectContaining({ id }),
    ]);
    await http()
      .post(`${routeOf(SCHOOL)}/${id}/revoke`)
      .send({ reason: 'No longer offered', intent_id: intent(2) })
      .expect(201);
    await expect(
      stagingDutiesOf(w.prisma as never, TENANT, SCHOOL, PERSON),
    ).resolves.toContain(DUTY);
    expect(w.db.user_roles.rows).toHaveLength(0);
  });

  it.each([
    ['a person the school did not name', { sub: OTHER }, SCHOOL],
    ['the administrator who named them', { sub: ADMIN }, SCHOOL],
    ['the named person at another school', { sub: PERSON }, SIBLING],
    ['a support session', { sub: PERSON, actorSub: ADMIN }, SCHOOL],
  ])('refuses %s and writes nothing', async (_who, asked, school) => {
    await name();
    session = asked;
    await expect(statuses(school)).resolves.toEqual([403, 403, 403]);
    expect(research.activations).toEqual([]);
  });

  it('refuses the same person before the school has named them', async () => {
    session = { sub: PERSON };
    await expect(statuses(SCHOOL)).resolves.toEqual([403, 403, 403]);
    await expect(
      stagingDutiesOf(w.prisma as never, TENANT, SCHOOL, PERSON),
    ).resolves.not.toContain(DUTY);
  });

  it('does not answer the menu id at another school', async () => {
    await name();
    await expect(
      stagingDutiesOf(w.prisma as never, TENANT, SIBLING, PERSON),
    ).resolves.not.toContain(DUTY);
  });
});
