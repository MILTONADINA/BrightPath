/**
 * J129 / J131 (feature 33 FR-029, FR-030): the entry procedure and retention
 * policy routes admit people who hold only stored grants. The capability is
 * granted and the publisher named over the product's own routes; the real
 * governance module (stored grant source, named-approver adapter) decides.
 * Only the session guard is stood in for.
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
  PERSON,
  SCHOOL,
  TENANT,
  type GrantWorld,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { GovernedFakeDb } from '../common/security-content/governed-fake-db.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { SchoolCapabilityGrantsModule } from '../school-capability-grants/school-capability-grants.module';
import { SecurityGovernanceModule } from './security-governance.module';

const RECORD_TABLES = new Set<string | symbol>([
  'security_entry_procedure_drafts',
  'security_entry_procedures',
  'security_retention_policy_drafts',
  'security_retention_policies',
  'audit_facts',
]);

const FAMILIES = [
  {
    job: 'J129',
    base: '/security-ops/entry-procedures',
    family: 'security.entry_procedures',
    published: 'security_entry_procedures',
    body: {
      reason: 'gate review',
      required_fields: ['phone'],
      retention_class: 'visitor-standard',
      day_boundary_minutes: 0,
    },
  },
  {
    job: 'J131',
    base: '/security-ops/retention-policies',
    family: 'security.retention_policy',
    published: 'security_retention_policies',
    body: {
      reason: 'counsel advice',
      record_kind: 'visitor_entry',
      retention_class: 'class-a',
      period_days: 7,
    },
  },
];

const ADMIN = '30000000-0000-4000-8000-000000000002';
const OTHER = '30000000-0000-4000-8000-000000000003';
const DAY = 86_400_000;
// The database clock the doubled store answers, to the second.
const NOW = new Date(Math.floor(Date.now() / 1000) * 1000);
const END = new Date(NOW.getTime() + DAY);

let app: INestApplication;
let w: GrantWorld;
let records: GovernedFakeDb;
let caller: string;

/** PERSON drafts, OTHER publishes: stored grants only, no role label row. */
function seedPeople() {
  w.rows('profiles').splice(
    0,
    w.rows('profiles').length,
    ...[ADMIN, PERSON, OTHER].map((id) => ({
      id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      status: 'active',
      archived_at: null,
    })),
  );
  w.grant({
    principal_id: ADMIN,
    role: 'school_administrator',
    operations: [...ROLE_CAPABILITIES.school_administrator],
  });
  w.grant({
    principal_id: OTHER,
    role: 'teacher',
    operations: [...ROLE_CAPABILITIES.teacher],
  });
}

/** The double compares arrays by reference; a nomination has one operation. */
function nominationAware(world: GrantWorld): object {
  const grants = world.db.access_grants as {
    findMany: (query?: { where?: Record<string, unknown> }) => unknown;
  };
  return {
    ...grants,
    findMany: (query?: { where?: Record<string, unknown> }) => {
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
  const prisma: object = new Proxy(w.db, {
    get(target, property) {
      if (property === 'access_grants') return nominationAware(w);
      if (RECORD_TABLES.has(property))
        return Reflect.get(records.client, property) as unknown;
      if (property === '$transaction')
        return (work: (tx: unknown) => unknown) =>
          Promise.resolve(work(prisma));
      // A tagged template is a published-rule read: none is published here.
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
    imports: [
      PrismaModule,
      ApproverGrantsHttpModule,
      SchoolCapabilityGrantsModule,
      SecurityGovernanceModule,
    ],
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

/** The school administrator grants the drafting capability (FR-086). */
async function grantVisitorRecord(person: string): Promise<string> {
  caller = ADMIN;
  const answer = await http()
    .post(`/access/schools/${SCHOOL}/capabilities`)
    .set('Idempotency-Key', randomUUID())
    .send({
      intent_id: randomUUID(),
      capability: 'security.visitor.record',
      person_id: person,
      effective_to: END.toISOString(),
      reason: 'Gate duty',
    })
    .expect(201);
  return (answer.body as { id: string }).id;
}

async function nameApprover(person: string, family: string): Promise<void> {
  caller = ADMIN;
  await http()
    .post(`/access/schools/${SCHOOL}/approvers`)
    .set('Idempotency-Key', randomUUID())
    .send({
      intent_id: randomUUID(),
      family,
      person_id: person,
      effective_from: NOW.toISOString(),
      effective_to: END.toISOString(),
      reason: 'Appointed by the school board',
    })
    .expect(201);
}

const publication = () => ({ intent_id: randomUUID(), reason: 'approved' });

describe.each(FAMILIES)(
  '$job routes for holders of stored grants only',
  ({ base, family, body, published }) => {
    const draft = (by: string) => {
      caller = by;
      return http()
        .post(`${base}/drafts`)
        .send({ ...body, intent_id: randomUUID() });
    };

    it('drafts only once granted and publishes only once named', async () => {
      await draft(PERSON).expect(403);
      await grantVisitorRecord(PERSON);
      const made = await draft(PERSON).expect(201);
      const url = `${base}/drafts/${(made.body as { id: string }).id}/publish`;
      caller = OTHER;
      await http().post(url).send(publication()).expect(403);
      expect(records.rows(published)).toEqual([]);
      await nameApprover(OTHER, family);
      caller = OTHER;
      await http().post(url).send(publication()).expect(201);
      expect(records.rows(published)).toEqual([
        expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
        }),
      ]);
      const listed = await http().get(`${base}/drafts`).expect(200);
      expect((listed.body as { data: unknown[] }).data).toHaveLength(1);
    });

    it('stops admitting the drafter when the grant is withdrawn', async () => {
      const grant = await grantVisitorRecord(PERSON);
      await draft(PERSON).expect(201);
      caller = ADMIN;
      await http()
        .post(`/access/schools/${SCHOOL}/capabilities/${grant}/withdrawals`)
        .set('Idempotency-Key', randomUUID())
        .send({ intent_id: randomUUID(), reason: 'Duty over' })
        .expect(201);
      await draft(PERSON).expect(403);
    });
  },
);
