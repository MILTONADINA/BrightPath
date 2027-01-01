/**
 * Feature 43 D43-GRANTS, whole way for staff leave (J097): the real
 * /staff/leave routes and guard chain over the stored named school grants.
 * Replaced: the database, authentication, the audit writer, the HR prototype
 * containment (admitted here only: dev admits no leave route) and, where a case
 * says so, the conflict check (dev has no adapter, so it answers unknown).
 */
import {
  type ExecutionContext,
  Global,
  type INestApplication,
  Logger,
  Module,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AuditService } from '../../audit/audit.service';
import {
  grantWorld,
  OTHER_TENANT,
  PERSON,
  refusals,
  SCHOOL,
  SIBLING,
  table,
  TENANT,
  type GrantWorld,
  type Row,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { policySnapshotFor } from '../../learner-membership/testing/progression-policy-world';
import { PrismaService } from '../../prisma/prisma.service';
import * as containment from '../hr-prototype-containment.catalogue';
import {
  WORK_LEAVE_PORTS,
  UNCONFIGURED_WORK_LEAVE_PORTS,
} from './work-leave-ports';
import { StoredWorkLeaveGrantSource } from './work-leave-stored-grants';
import { LeaveController } from '../leave/leave.controller';
import {
  decisionReplayView,
  ownRequestReplayView,
} from './work-leave-replay.helper';
import { WorkLeaveModule } from './work-leave.module';

jest.setTimeout(300_000);

const DECIDE = 'employment.leave.decide';
const EMPLOYEE = '30000000-0000-4000-8000-000000000009';
const STAFF = '40000000-0000-4000-8000-000000000001';
const OWN_STAFF = '40000000-0000-4000-8000-000000000002';
const REQUEST = '50000000-0000-4000-8000-000000000001';
const POLICY = '60000000-0000-4000-8000-000000000001';

const audit = { logAwait: jest.fn(() => Promise.resolve()) };
/** The application-wide services WorkLeaveModule takes from the root. */
const globals = (db: unknown) => {
  @Global()
  @Module({
    providers: [
      { provide: AuditService, useValue: audit },
      { provide: PrismaService, useValue: db },
    ],
    exports: [AuditService, PrismaService],
  })
  class Root {}
  return Root;
};

interface Caller {
  actingAt?: string;
  user?: Row;
  conflicted?: boolean | null;
}

let app: INestApplication | undefined;
let world: GrantWorld;

const staff = (id: string, user_id: string, over: Row = {}): Row => ({
  id,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  user_id,
  deleted_at: null,
  ...over,
});

const leaveRequest = (over: Row = {}): Row => ({
  id: REQUEST,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  staff_id: STAFF,
  requester_user_id: EMPLOYEE,
  policy_version_id: POLICY,
  leave_type_code: 'ANNUAL',
  category: 'ANNUAL',
  start_date: new Date('2027-03-01'),
  end_date: new Date('2027-03-02'),
  days: new Prisma.Decimal(2),
  state: 'REQUESTED',
  version: 1,
  ...over,
});

function seed() {
  world = grantWorld({
    staff: [staff(STAFF, EMPLOYEE)],
    leave_requests: [leaveRequest()],
    leave_policy_versions: [
      {
        id: POLICY,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        effective_from: new Date('2026-01-01'),
        leave_types: [
          {
            code: 'ANNUAL',
            category: 'ANNUAL',
            accrual_days: '21',
            half_days_allowed: true,
            notice_days: 0,
          },
        ],
      },
    ],
  });
  world.db.leave_balance_ledger = Object.assign(table(), {
    aggregate: () =>
      Promise.resolve({ _sum: { days: new Prisma.Decimal(10) } }),
  });
}

async function start({
  actingAt = SCHOOL,
  user,
  conflicted = false,
}: Caller = {}) {
  let builder = Test.createTestingModule({
    imports: [globals(world.db), WorkLeaveModule],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{ user: object }>();
        attachSnapshot(
          req,
          policySnapshotFor({
            id: PERSON,
            tenantId: TENANT,
            schoolId: actingAt,
          }),
        );
        req.user = { sub: PERSON, tenant_id: TENANT, ...user };
        return true;
      },
    });
  if (conflicted !== null)
    builder = builder.overrideProvider(WORK_LEAVE_PORTS).useValue({
      ...UNCONFIGURED_WORK_LEAVE_PORTS,
      conflicts: { isConflicted: () => Promise.resolve(conflicted) },
    });
  const built = await builder.useMocker(() => ({})).compile();
  app = built.createNestApplication();
  await app.init();
  return request(app.getHttpServer() as Parameters<typeof request>[0]);
}

const decision = (intent: string = randomUUID()) => ({
  intent_id: intent,
  expected_version: 1,
  outcome: 'APPROVED',
  reason: 'Cover is arranged',
});
const decide = async (caller: Caller = {}, body = decision()) =>
  (await start(caller))
    .post(`/staff/leave/requests/${REQUEST}/decisions`)
    .send(body);

const unchanged = () => {
  expect(world.rows('leave_decisions')).toEqual([]);
  expect(world.rows('leave_balance_ledger')).toEqual([]);
  expect(world.rows('leave_requests')[0]).toMatchObject({ state: 'REQUESTED' });
};

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
beforeEach(() => {
  seed();
  jest
    .spyOn(containment, 'isHrPrototypeOperationAdmitted')
    .mockReturnValue(true);
});
afterEach(async () => {
  await app?.close();
  app = undefined;
});
afterAll(() => jest.restoreAllMocks());

/** The replay view is handed the execution context of the repeating request. */
const contextOf = (req: unknown) =>
  ({ switchToHttp: () => ({ getRequest: () => req }) }) as never;

describe('J097 the decision by somebody else', () => {
  it('a holder of the stored grant alone approves, and the ledger is debited', async () => {
    world.rows('user_roles').length = 0;
    world.named(DECIDE);
    const response = await decide();
    expect(response.status).toBe(201);
    expect(world.rows('leave_decisions')).toEqual([
      expect.objectContaining({ decided_by: PERSON, outcome: 'APPROVED' }),
    ]);
    expect(world.rows('leave_balance_ledger')).toHaveLength(1);
  });

  it.each(refusals(DECIDE))('%s is refused', async (_case, arrange) => {
    arrange(world);
    const response = await decide();
    expect([403, 404]).toContain(response.status);
    unchanged();
  });

  it('a support session is lent no grant', async () => {
    world.named(DECIDE);
    const response = await decide({ user: { actorSub: 'support' } });
    expect(response.status).toBe(403);
    unchanged();
  });

  it('a holder at two schools decides only in the school they act in', async () => {
    world.named(DECIDE);
    world.named(DECIDE, { organization_id: SIBLING });
    world.grant({ role: 'teacher', organization_id: SIBLING });
    const response = await decide({ actingAt: SIBLING });
    expect(response.status).toBe(404);
    unchanged();
  });

  it('a request of another tenant is not found', async () => {
    world.named(DECIDE);
    world.rows('leave_requests')[0].tenant_id = OTHER_TENANT;
    expect((await decide()).status).toBe(404);
    expect(world.rows('leave_decisions')).toEqual([]);
  });

  it.each([
    [
      'filed it',
      () => (world.rows('leave_requests')[0].requester_user_id = PERSON),
    ],
    ['is the staff member', () => (world.rows('staff')[0].user_id = PERSON)],
  ])('the person who %s never decides it', async (_who, arrange) => {
    world.named(DECIDE);
    arrange();
    const response = await decide();
    expect(response.status).toBe(403);
    unchanged();
  });

  it('a grant revoked while the decision waits for the lock writes nothing', async () => {
    const grant = world.named(DECIDE);
    world.db.$executeRaw = () => {
      world.revoke(grant);
      return Promise.resolve(1);
    };
    const response = await decide();
    expect(response.status).toBe(403);
    unchanged();
  });

  it('refuses while no conflict check can answer, as dev ships it', async () => {
    world.named(DECIDE);
    const response = await decide({ conflicted: null });
    expect(response.status).toBe(409);
    unchanged();
  });

  it('another person cannot read a stored decision by repeating its intent', async () => {
    world.named(DECIDE);
    const body = decision();
    const first = await (
      await start()
    )
      .post(`/staff/leave/requests/${REQUEST}/decisions`)
      .send(body);
    expect(first.status).toBe(201);
    world.rows('leave_decisions')[0].decided_by = EMPLOYEE;
    const second = await request(
      app!.getHttpServer() as Parameters<typeof request>[0],
    )
      .post(`/staff/leave/requests/${REQUEST}/decisions`)
      .send(body);
    expect(second.status).toBe(409);
  });

  it('a stored answer is not replayed once the grant is gone', async () => {
    const grant = world.named(DECIDE);
    const req = { user: { sub: PERSON, tenant_id: TENANT } } as never;
    attachSnapshot(
      req,
      policySnapshotFor({ id: PERSON, tenantId: TENANT, schoolId: SCHOOL }),
    );
    const cached = { leave_request_id: REQUEST };
    const prisma = world.db as never;
    await expect(decisionReplayView(prisma, TENANT, cached, contextOf(req))).resolves.toBe(
      cached,
    );
    world.revoke(grant);
    await expect(
      decisionReplayView(prisma, TENANT, cached, contextOf(req)),
    ).rejects.toMatchObject({ status: 403 });
  });
});

describe('J097 the request by the person for themselves', () => {
  const ask = (intent: string = randomUUID()) => ({
    intent_id: intent,
    leave_type_code: 'ANNUAL',
    start_date: '2027-04-05',
    end_date: '2027-04-06',
  });
  const send = async (body = ask(), caller: Caller = {}) =>
    (await start(caller)).post('/staff/leave/requests').send(body);
  beforeEach(() => {
    world.rows('staff').push(staff(OWN_STAFF, PERSON));
  });

  it('needs no grant and is filed for the caller', async () => {
    const response = await send();
    expect(response.status).toBe(201);
    expect(world.rows('leave_requests')[1]).toMatchObject({
      staff_id: OWN_STAFF,
      requester_user_id: PERSON,
      state: 'REQUESTED',
    });
  });

  it('is refused where the school has published no leave policy', async () => {
    world.rows('leave_policy_versions').length = 0;
    const response = await send();
    expect(response.status).toBe(409);
    expect(world.rows('leave_requests')).toHaveLength(1);
  });

  it("does not answer another person's intent", async () => {
    const body = ask();
    expect((await send(body)).status).toBe(201);
    world.rows('leave_requests')[1].requester_user_id = EMPLOYEE;
    const again = await request(
      app!.getHttpServer() as Parameters<typeof request>[0],
    )
      .post('/staff/leave/requests')
      .send(body);
    expect(again.status).toBe(409);
  });

  it('stays closed in this build: the containment admits no leave route', async () => {
    jest.restoreAllMocks();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    expect((await send()).status).toBe(404);
    expect(world.rows('leave_requests')).toHaveLength(1);
  });
});

describe('J097 only the leave grants are opened', () => {
  it.each([
    'employment.terms.change',
    'employment.timesheet.approve',
    'employment.clock.manual',
    'employment.assessment.record',
    'payroll.input.admit',
  ] as const)('%s stays closed for its holder', async (capability) => {
    world.named(capability);
    const source = new StoredWorkLeaveGrantSource(world.db as never);
    await expect(
      source.scopeFor(TENANT, PERSON, capability),
    ).resolves.toBeNull();
  });
});

describe('J097 refusals and stored answers', () => {
  const caller = () => {
    const req = { user: { sub: PERSON, tenant_id: TENANT } } as never;
    attachSnapshot(
      req,
      policySnapshotFor({ id: PERSON, tenantId: TENANT, schoolId: SCHOOL }),
    );
    return req;
  };
  const controller = () =>
    new LeaveController({
      deps: {
        prisma: world.db,
        audit,
        grants: new StoredWorkLeaveGrantSource(world.db as never),
        ports: UNCONFIGURED_WORK_LEAVE_PORTS,
      },
    } as never);

  it('a refused decision proves that it wrote nothing', async () => {
    await expect(
      controller().decide(REQUEST, decision() as never, caller()),
    ).rejects.toMatchObject({ status: 403, provenNoEffect: true });
    unchanged();
  });

  it('a refused request proves that it wrote nothing', async () => {
    world.rows('staff').push(staff(OWN_STAFF, PERSON));
    world.rows('leave_policy_versions').length = 0;
    const body = {
      intent_id: randomUUID(),
      leave_type_code: 'ANNUAL',
      start_date: '2027-04-05',
      end_date: '2027-04-06',
    };
    await expect(
      controller().createRequest(body as never, caller()),
    ).rejects.toMatchObject({ status: 409, provenNoEffect: true });
    expect(world.rows('leave_requests')).toHaveLength(1);
  });

  it('a stored request is answered to its own staff member and no other', async () => {
    world.rows('staff').push(staff(OWN_STAFF, PERSON));
    const prisma = world.db as never;
    const cached = { id: REQUEST };
    await expect(
      ownRequestReplayView(prisma, TENANT, cached, contextOf(caller())),
    ).rejects.toMatchObject({ status: 404 });
    world.rows('leave_requests')[0].staff_id = OWN_STAFF;
    await expect(
      ownRequestReplayView(prisma, TENANT, cached, contextOf(caller())),
    ).resolves.toBe(cached);
  });
});
