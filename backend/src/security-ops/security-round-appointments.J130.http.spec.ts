/**
 * J130 (feature 33 FR-019, FR-025): a guard round is assigned and revoked over
 * HTTP only by a person the school NAMED, through the product's own naming
 * route. The naming and round routes run their real guards over the module's
 * real binding (roundApproversFrom over NamedApproverService); only the session
 * guard is stood in for, and one in-memory store holds grants and assignments.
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
import {
  ADMIN,
  at,
  END,
  NOW,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { GovernedFakeDb } from '../common/security-content/governed-fake-db.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityOpsModule } from './security-ops.module';

const FAMILY = 'security.round_assignments';
const SIBLING_ADMIN = '30000000-0000-4000-8000-0000000000a1';
const SIBLING_APPROVER = '30000000-0000-4000-8000-0000000000a2';
const SECOND = '30000000-0000-4000-8000-0000000000a3';
const SESSION = 'session-fresh';
const ROUNDS = '/security-ops/round-appointments';
const ROUND = '80000000-0000-4000-8000-000000000001';
const ROUND_TABLES = new Set<string | symbol>([
  'security_rounds',
  'security_round_assignments',
  'security_round_assignment_revocations',
  'audit_facts',
]);

let app: INestApplication;
let w: ReturnType<typeof world>;
let records: GovernedFakeDb;
let caller: string;

/** People of two schools; a role row is a label, never a nomination. */
function seedPeople() {
  const profiles = w.db.profiles.rows as Record<string, unknown>[];
  for (const row of profiles) row.organization_id = SCHOOL;
  const member = (id: string, school: string, role: string) => {
    profiles.push({
      id,
      tenant_id: TENANT,
      organization_id: school,
      status: 'active',
    });
    w.db.user_roles.rows.push({
      id: randomUUID(),
      user_id: id,
      tenant_id: TENANT,
      organization_id: school,
      role,
    });
  };
  member(SECOND, SCHOOL, 'teacher');
  member(SIBLING_ADMIN, SIBLING, 'school_administrator');
  member(SIBLING_APPROVER, SIBLING, 'teacher');
  w.seed({ principal_id: SIBLING_ADMIN, organization_id: SIBLING });
}

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

beforeEach(async () => {
  w = world();
  records = new GovernedFakeDb();
  records.rows('security_rounds').push({
    id: ROUND,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    created_at: new Date(),
  });
  seedPeople();
  const prisma: object = new Proxy(w.db, {
    get(target, property) {
      if (ROUND_TABLES.has(property))
        return Reflect.get(records.client, property) as unknown;
      if (property === '$transaction')
        return (work: (tx: unknown) => unknown) =>
          Promise.resolve(work(prisma));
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
          sessionId: SESSION,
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
const approvers = (school: string) => `/access/schools/${school}/approvers`;

/** The school administrator names a person, on the product's own route. */
async function nameApprover(
  person: string,
  by = ADMIN,
  school = SCHOOL,
  until = END,
): Promise<string> {
  caller = by;
  const answer = await http()
    .post(approvers(school))
    .set('Idempotency-Key', randomUUID())
    .send({
      intent_id: randomUUID(),
      family: FAMILY,
      person_id: person,
      effective_from: NOW.toISOString(),
      effective_to: until.toISOString(),
      reason: 'Appointed by the school board',
    })
    .expect(201);
  return (answer.body as { id: string }).id;
}

async function withdraw(nomination: string): Promise<void> {
  caller = ADMIN;
  await http()
    .post(`${approvers(SCHOOL)}/${nomination}/withdrawals`)
    .set('Idempotency-Key', randomUUID())
    .send({
      intent_id: randomUUID(),
      family: FAMILY,
      reason: 'Appointment over',
    })
    .expect(201);
}

function issue(by: string, officer = OTHER, id = randomUUID()) {
  caller = by;
  return http()
    .post(ROUNDS)
    .send({
      id,
      round_id: ROUND,
      officer_id: officer,
      window_start: at(0).toISOString(),
      window_end: at(1).toISOString(),
      required_checkpoints: ['Gate A'],
      require_location_fix: true,
      require_capture_in_window: true,
      allow_late: false,
      reason_reference: 'plan-1',
      evidence_reference: 'evidence-1',
    });
}

function revoke(by: string, assignment: string) {
  caller = by;
  return http().post(`${ROUNDS}/${assignment}/revoke`).send({
    id: randomUUID(),
    reason_reference: 'revoke-1',
    evidence_reference: 'evidence-2',
  });
}

const assignments = () => records.rows('security_round_assignments');
const revocations = () => records.rows('security_round_assignment_revocations');
const codeOf = (body: unknown) =>
  (body as { error: { code: string } }).error.code;

describe('J130 round assignment admitted by a stored nomination', () => {
  it('admits a holder of stored grants only: no role label anywhere', async () => {
    (w.db.user_roles.rows as unknown[]).length = 0;
    for (const person of [PERSON, OTHER])
      w.seed({
        principal_id: person,
        organization_id: SCHOOL,
        role: 'teacher',
      });
    await nameApprover(PERSON);
    const made = await issue(PERSON).expect(201);
    await revoke(PERSON, (made.body as { id: string }).id).expect(200);
    expect(assignments()).toHaveLength(1);
    expect(revocations()).toHaveLength(1);
    expect(w.db.user_roles.rows).toEqual([]);
  });

  it('assigns and revokes once the school named the person', async () => {
    await issue(PERSON).expect(403);
    expect(assignments()).toEqual([]);
    await nameApprover(PERSON);
    const made = await issue(PERSON).expect(201);
    const id = (made.body as { id: string }).id;
    expect(assignments()).toEqual([
      expect.objectContaining({
        id,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        officer_id: OTHER,
        created_by: PERSON,
      }),
    ]);
    await revoke(PERSON, id).expect(200);
    expect(revocations()).toEqual([
      expect.objectContaining({ assignment_id: id, revoked_by: PERSON }),
    ]);
  });

  it('refuses an approver of the sibling school, for both acts', async () => {
    await nameApprover(PERSON);
    await nameApprover(SIBLING_APPROVER, SIBLING_ADMIN, SIBLING);
    const made = await issue(PERSON).expect(201);
    const id = (made.body as { id: string }).id;
    await issue(SIBLING_APPROVER, SECOND).expect(403);
    const refused = await revoke(SIBLING_APPROVER, id).expect(404);
    expect(codeOf(refused.body)).toBe('SECURITY.RECORD.NOT_FOUND');
    expect(assignments()).toHaveLength(1);
    expect(revocations()).toEqual([]);
  });

  // A second approver stays named, so the refusal is about the caller and not
  // about a school that has named nobody.
  it('refuses a withdrawn nomination', async () => {
    await nameApprover(SECOND);
    const nomination = await nameApprover(PERSON);
    const made = await issue(PERSON).expect(201);
    await withdraw(nomination);
    await issue(PERSON, ADMIN).expect(403);
    await revoke(PERSON, (made.body as { id: string }).id).expect(403);
    expect(assignments()).toHaveLength(1);
    expect(revocations()).toEqual([]);
  });

  it('refuses an ended nomination', async () => {
    await nameApprover(SECOND, ADMIN, SCHOOL, at(5));
    await nameApprover(PERSON);
    const made = await issue(PERSON).expect(201);
    w.clock.now = at(2);
    await issue(PERSON, ADMIN).expect(403);
    await revoke(PERSON, (made.body as { id: string }).id).expect(403);
    expect(assignments()).toHaveLength(1);
    expect(revocations()).toEqual([]);
  });

  it('refuses a person who has a role but no nomination', async () => {
    await nameApprover(PERSON);
    const made = await issue(PERSON).expect(201);
    // The school administrator, and a member with a role row: neither is named.
    for (const labelled of [ADMIN, SECOND]) {
      await issue(labelled, OTHER).expect(403);
      await revoke(labelled, (made.body as { id: string }).id).expect(403);
    }
    expect(assignments()).toHaveLength(1);
    expect(revocations()).toEqual([]);
  });

  it('refuses the named approver on their own assignment', async () => {
    await nameApprover(PERSON);
    await nameApprover(SECOND);
    await issue(PERSON, PERSON).expect(403);
    expect(assignments()).toEqual([]);
    const made = await issue(SECOND, PERSON).expect(201);
    await revoke(PERSON, (made.body as { id: string }).id).expect(403);
    expect(revocations()).toEqual([]);
  });
});
