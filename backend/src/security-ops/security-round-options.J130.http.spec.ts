/**
 * J130 (feature 33 FR-019): the officers and rounds a named approver picks
 * from, over the real route. The naming is made through the product route; only
 * the session guard is stood in for. The approver's own membership here rests
 * on a role-label row (a role-label case).
 */
import { randomUUID } from 'node:crypto';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ApproverGrantsHttpModule } from '../approver-grants/approver-grants-http.module';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import {
  grantWorld,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { GovernedFakeDb } from '../common/security-content/governed-fake-db.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityOpsModule } from './security-ops.module';

const ADMIN = '30000000-0000-4000-8000-000000000002';
const OFFICER = '30000000-0000-4000-8000-000000000003';
const NO_GRANT = '30000000-0000-4000-8000-000000000004';
const ELSEWHERE = '30000000-0000-4000-8000-000000000005';
const ROUND_A = '80000000-0000-4000-8000-000000000001';
const ROUND_B = '80000000-0000-4000-8000-000000000002';
const OPTIONS = '/security-ops/round-appointment-options';
const NOW = new Date(Math.floor(Date.now() / 1000) * 1000);
const END = new Date(NOW.getTime() + 86_400_000);

let app: INestApplication;
let w: GrantWorld;
let records: GovernedFakeDb;
let caller: string;

function seedPeople() {
  const profile = (id: string, school: string, full_name: string | null) => ({
    id,
    tenant_id: TENANT,
    organization_id: school,
    status: 'active',
    archived_at: null,
    full_name,
  });
  const rows = w.rows('profiles');
  rows.splice(
    0,
    rows.length,
    profile(ADMIN, SCHOOL, 'Admin Person'),
    profile(PERSON, SCHOOL, 'Approver Person'),
    profile(OFFICER, SCHOOL, 'Officer Person'),
    profile(NO_GRANT, SCHOOL, 'No Grant Person'),
    profile(ELSEWHERE, SIBLING, 'Sibling Officer'),
  );
  w.grant({
    principal_id: ADMIN,
    role: 'school_administrator',
    operations: [...ROLE_CAPABILITIES.school_administrator],
  });
  for (const principal_id of [OFFICER, NO_GRANT])
    w.grant({
      principal_id,
      role: 'teacher',
      operations: [...ROLE_CAPABILITIES.teacher],
    });
  w.grant({
    principal_id: ELSEWHERE,
    organization_id: SIBLING,
    role: 'teacher',
    operations: [...ROLE_CAPABILITIES.teacher],
  });
  w.named('security.round.record', { principal_id: OFFICER });
  w.named('security.round.record', {
    principal_id: ELSEWHERE,
    organization_id: SIBLING,
  });
  w.rows('user_roles').push({
    id: randomUUID(),
    user_id: PERSON,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    role: 'teacher',
  });
}

function seedRounds() {
  const assignment = (
    round_id: string,
    organization_id: string,
    checkpoint: string,
    tenant_id = TENANT,
  ) =>
    records.seed('security_round_assignments', {
      id: randomUUID(),
      tenant_id,
      organization_id,
      round_id,
      officer_id: OFFICER,
      required_checkpoints: [checkpoint],
      window_start: NOW,
      window_end: END,
      created_at: NOW,
    });
  assignment(ROUND_A, SCHOOL, 'Gate A');
  assignment(ROUND_B, SCHOOL, 'Library');
  assignment(randomUUID(), SIBLING, 'Sibling gate');
  assignment(randomUUID(), SCHOOL, 'Foreign gate', OTHER_TENANT);
}

/** The double compares arrays by reference; a nomination has one operation. */
function nominationAware(world: GrantWorld): object {
  type Query = { where?: Record<string, unknown> };
  const grants = world.db.access_grants as {
    findMany: (query?: Query) => Promise<Record<string, unknown>[]>;
  };
  return {
    ...grants,
    findMany: (query?: Query) => {
      const operations = query?.where?.operations as
        { equals?: string[] } | undefined;
      return grants.findMany(
        operations?.equals
          ? {
              ...query,
              where: {
                ...query?.where,
                operations: { has: operations.equals[0] },
              },
            }
          : query,
      );
    },
  };
}

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

beforeEach(async () => {
  w = grantWorld();
  records = new GovernedFakeDb();
  seedPeople();
  seedRounds();
  const prisma: object = new Proxy(w.db, {
    get(target, property) {
      if (property === 'access_grants') return nominationAware(w);
      if (
        property === 'security_round_assignments' ||
        property === 'audit_facts'
      )
        return Reflect.get(records.client, property) as unknown;
      if (property === '$transaction')
        return (work: (tx: unknown) => unknown) =>
          Promise.resolve(work(prisma));
      if (property === '$queryRaw')
        return (query: unknown) =>
          Promise.resolve(
            Array.isArray(query)
              ? []
              : [{ epoch_ms: NOW.getTime(), isolation: 'read committed' }],
          );
      if (property === 'session_reauth_proofs')
        return {
          findFirst: () =>
            Promise.resolve({
              authenticated_at: new Date(),
              method: 'password',
            }),
        };
      return Reflect.get(target, property) as unknown;
    },
  });
  const moduleRef = await Test.createTestingModule({
    imports: [PrismaModule, ApproverGrantsHttpModule, SecurityOpsModule],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: caller,
          tenant_id: TENANT,
          sessionId: 'session-fresh',
        };
        return true;
      },
    })
    .compile();
  app = moduleRef.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
});
afterEach(() => app.close());

const http = () => request(app.getHttpServer());

async function nameApprover(person: string): Promise<void> {
  caller = ADMIN;
  await http()
    .post(`/access/schools/${SCHOOL}/approvers`)
    .set('Idempotency-Key', randomUUID())
    .send({
      intent_id: randomUUID(),
      family: 'security.round_assignments',
      person_id: person,
      effective_from: NOW.toISOString(),
      effective_to: END.toISOString(),
      reason: 'Appointed by the school board',
    })
    .expect(201);
}

type Page = {
  data: { id: string; label: string }[];
  has_more: boolean;
  next_cursor: string | null;
};
const read = (query: string) => {
  caller = PERSON;
  return http().get(`${OPTIONS}?${query}`);
};

describe('J130 appointment options', () => {
  it('refuses until the school has named the caller', async () => {
    await read('kind=officer').expect(403);
    await nameApprover(PERSON);
    await read('kind=officer').expect(200);
    caller = ADMIN;
    await http().get(`${OPTIONS}?kind=round`).expect(403);
  });

  it('lists only recording-grant holders of this school, by name', async () => {
    await nameApprover(PERSON);
    const page = (await read('kind=officer').expect(200)).body as Page;
    expect(page.data).toEqual([{ id: OFFICER, label: 'Officer Person' }]);
    expect(page.has_more).toBe(false);
  });

  it('pages the rounds of this school only', async () => {
    await nameApprover(PERSON);
    const first = (await read('kind=round&limit=1').expect(200)).body as Page;
    expect(first.data.map((r) => r.id)).toEqual([ROUND_A]);
    expect(first.data[0].label).toContain('Gate A');
    const second = (
      await read(`kind=round&limit=1&cursor=${first.next_cursor}`).expect(200)
    ).body as Page;
    expect(second.data.map((r) => r.id)).toEqual([ROUND_B]);
    expect(second.has_more).toBe(false);
  });

  it.each([
    'kind=learner',
    '',
    'kind=round&limit=101',
    'kind=round&cursor=x',
    `kind=round&organization_id=${SCHOOL}`,
  ])('refuses the query %s', async (query) => {
    await read(query).expect(400);
  });
});
