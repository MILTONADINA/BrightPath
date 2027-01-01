/**
 * J097: governed school leave, over HTTP with the real guard chain and grant
 * door. Only the session is stubbed; every person holds one stored grant and no
 * role row of their own beyond the shared world's teacher row.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import { AuditService } from '../../audit/audit.service';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import {
  grantWorld,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  table,
  TENANT,
  type GrantWorld,
  type Row,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { idempotencyKeyStore } from '../../common/testing/idempotency-key-store.spec-helper';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { policySnapshotFor } from '../../learner-membership/testing/progression-policy-world';
import { SchoolLeaveModule } from './school-leave.module';
import { leaveGlobals } from './school-leave.spec-helper';

const uuid = (n: number) =>
  `50000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const AUTHOR = PERSON;
const PUBLISHER = uuid(2);
const STAFF = uuid(3);
const DECIDER = uuid(4);
const DRAFT = 'employment.leave.policy.draft';
const PUBLISH = 'employment.leave.policy.publish';
const REQUEST = 'employment.leave.request';
const DECIDE = 'employment.leave.decide';
const PEOPLE = [AUTHOR, PUBLISHER, STAFF, DECIDER];

interface Caller {
  who: string;
  tenant?: string;
  school?: string;
  factor?: boolean;
  support?: boolean;
}

let world: GrantWorld;
let app: INestApplication;
let caller: Caller;
/** Set to end a grant while the writer waits for its lock. */
let onLock: (() => void) | null;

/** School membership is a role row; it carries none of the leave grants. */
const member = (who: string) =>
  world.grant({ principal_id: who, role: 'teacher', operations: [] });

const staffOf = (who: string): Row => ({
  id: `staff-${who}`,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  user_id: who,
  deleted_at: null,
});

beforeEach(async () => {
  onLock = null;
  world = grantWorld({
    staff: PEOPLE.map(staffOf),
    profiles: PEOPLE.map((id) => ({
      id,
      tenant_id: TENANT,
      status: 'active',
      archived_at: null,
      full_name: `Person ${id.slice(-1)}`,
    })),
  });
  for (const [who, capability] of [
    [AUTHOR, DRAFT],
    [PUBLISHER, PUBLISH],
    [STAFF, REQUEST],
    [DECIDER, DECIDE],
  ]) {
    world.named(capability, { principal_id: who });
    member(who);
  }
  const db = world.db as Record<string, unknown>;
  db.idempotency_keys = idempotencyKeyStore();
  db.$executeRaw = () => {
    onLock?.();
    return Promise.resolve(1);
  };
  db.$queryRaw = () =>
    Promise.resolve(
      caller.factor === false
        ? []
        : [
            {
              factor_id: 'factor',
              elevated_at: new Date(),
              principal_epoch: 1,
            },
          ],
    );
  // The shared double orders by id only; these reads take the newest number.
  for (const [name, column] of [
    ['leave_policy_drafts', 'revision'],
    ['leave_policy_versions', 'version'],
  ]) {
    const rows = world.db[name] as ReturnType<typeof table>;
    const byId = rows.findMany;
    const newestFirst = async (query?: { where?: Row }) =>
      (await byId({ where: query?.where })).sort(
        (a, b) => Number(b[column]) - Number(a[column]),
      );
    rows.findMany = newestFirst;
    rows.findFirst = async (query?: { where?: Row }) =>
      (await newestFirst(query))[0] ?? null;
  }
  const ledger = world.db.leave_balance_ledger as ReturnType<typeof table>;
  Object.assign(ledger, {
    aggregate: ({ where }: { where: { leave_request_id: { in: string[] } } }) =>
      Promise.resolve({
        _sum: {
          days: ledger.rows
            .filter((r) =>
              where.leave_request_id.in.includes(r.leave_request_id as string),
            )
            .reduce(
              (sum, r) => sum.plus(r.days as Prisma.Decimal),
              new Prisma.Decimal(0),
            ),
        },
      }),
  });
  const moduleRef = await Test.createTestingModule({
    imports: [leaveGlobals(world.db), SchoolLeaveModule],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{
          user: object;
          impersonation?: object;
        }>();
        const tenantId = caller.tenant ?? TENANT;
        attachSnapshot(
          req as never,
          policySnapshotFor({
            id: caller.who,
            tenantId,
            schoolId: caller.school ?? SCHOOL,
            proofUntil: caller.factor === false ? 0 : Date.now() + 60_000,
          }),
        );
        req.user = {
          sub: caller.who,
          tenant_id: tenantId,
          sessionId: 'session-1',
          ...(caller.support ? { actorSub: uuid(99) } : {}),
        };
        return true;
      },
    })
    .useMocker((token) =>
      token === AuditService ? { logAwait: () => Promise.resolve() } : {},
    )
    .compile();
  app = moduleRef.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
});
afterEach(() => app.close());

const server = () => app.getHttpServer() as Parameters<typeof request>[0];
const get = (who: Caller, path: string) => {
  caller = who;
  return request(server()).get(`/school-leave/${path}`);
};
const post = (who: Caller, path: string, body: object, key?: string) => {
  caller = who;
  const call = request(server()).post(`/school-leave/${path}`).send(body);
  return key ? call.set('X-Idempotency-Key', key) : call;
};

const kinds = [
  {
    code: 'ANNUAL',
    category: 'ANNUAL',
    days_per_year: '10',
    notice_days: 7,
    half_days_allowed: false,
  },
];
const year = new Date().getUTCFullYear() + 1;
const day = (n: number) => `${year}-03-${String(n).padStart(2, '0')}`;
const draftBody = () => ({
  intent_id: randomUUID(),
  effective_from: '2020-01-01',
  kinds,
});
const leaveBody = (from = 1, to = 3) => ({
  intent_id: randomUUID(),
  leave_type_code: 'ANNUAL',
  start_date: day(from),
  end_date: day(to),
});
const approve = (version = 1) => ({
  intent_id: randomUUID(),
  expected_version: version,
  outcome: 'APPROVED',
  reason: 'Cover is arranged',
});

async function publishPolicy() {
  const drafted = await post({ who: AUTHOR }, 'policy/drafts', draftBody());
  expect(drafted.status).toBe(201);
  const { id, revision } = (
    drafted.body as { draft: { id: string; revision: number } }
  ).draft;
  const body = { intent_id: randomUUID(), draft_id: id, revision };
  const published = await post({ who: PUBLISHER }, 'policy/versions', body);
  expect(published.status).toBe(201);
  return body;
}
async function ask(body = leaveBody()) {
  const response = await post({ who: STAFF }, 'requests', body);
  expect(response.status).toBe(201);
  return (response.body as { id: string }).id;
}
const stored = (name: string) => world.rows(name).length;

describe('J097 an empty school to a decided request', () => {
  it('refuses a request with the reason while no policy is published', async () => {
    const mine = await get({ who: STAFF }, 'mine');
    expect(mine.body).toMatchObject({ policy_published: false });
    const refused = await post({ who: STAFF }, 'requests', leaveBody());
    expect(refused.status).toBe(409);
    expect(JSON.stringify(refused.body)).toContain('POLICY');
    expect(stored('leave_requests')).toBe(0);
  });

  it('drafts, publishes, asks, is approved, and shows the balance', async () => {
    await publishPolicy();
    const id = await ask();
    const pending = await get({ who: DECIDER }, 'decisions/pending');
    expect(pending.body).toMatchObject({
      items: [{ id, staff_name: 'Person 3', days: '3.00' }],
    });
    const decided = await post(
      { who: DECIDER },
      `requests/${id}/decisions`,
      approve(),
    );
    expect(decided.status).toBe(201);
    const mine = await get({ who: STAFF }, 'mine');
    expect(mine.body).toMatchObject({
      balances: [{ leave_type_code: 'ANNUAL', days_left: '10.00' }],
      requests: [{ id, state: 'APPROVED' }],
    });
  });

  it('refuses more days than a year has, and short notice', async () => {
    await publishPolicy();
    const id = await ask(leaveBody(1, 12));
    const over = await post(
      { who: DECIDER },
      `requests/${id}/decisions`,
      approve(),
    );
    expect(over.status).toBe(409);
    const today = new Date().toISOString().slice(0, 10);
    const short = await post({ who: STAFF }, 'requests', {
      ...leaveBody(),
      start_date: today,
      end_date: today,
    });
    expect(short.status).toBe(422);
  });

  it('cancels and appeals once each, known from the stored intent', async () => {
    await publishPolicy();
    const id = await ask();
    await post({ who: DECIDER }, `requests/${id}/decisions`, {
      ...approve(),
      outcome: 'REJECTED',
    });
    const appeal = {
      intent_id: randomUUID(),
      expected_version: 2,
      grounds: 'Family event',
    };
    for (let n = 0; n < 2; n++) {
      const sent = await post({ who: STAFF }, `requests/${id}/appeals`, appeal);
      expect(sent.body).toMatchObject({ state: 'APPEALED', version: 3 });
    }
    const pending = await get({ who: DECIDER }, 'decisions/pending');
    expect(pending.body).toMatchObject({
      items: [{ appeal_grounds: 'Family event' }],
    });
    const same = await post(
      { who: DECIDER },
      `requests/${id}/decisions`,
      approve(3),
    );
    expect(same.status).toBe(403);
    const other = await post({ who: STAFF }, `requests/${id}/cancel`, {
      intent_id: appeal.intent_id,
      expected_version: 3,
    });
    expect(other.status).toBe(409);
    const cancel = { intent_id: randomUUID(), expected_version: 3 };
    for (let n = 0; n < 2; n++) {
      const sent = await post({ who: STAFF }, `requests/${id}/cancel`, cancel);
      expect(sent.status).toBe(200);
      expect(sent.body).toMatchObject({ state: 'CANCELLED' });
    }
  });

  it('answers a repeated key from the store only after the live read', async () => {
    await publishPolicy();
    const body = leaveBody();
    const key = randomUUID();
    const first = await post({ who: STAFF }, 'requests', body, key);
    const again = await post({ who: STAFF }, 'requests', body, key);
    expect(again.status).toBe(201);
    expect(again.body).toEqual(first.body);
    const grant = world
      .rows('access_grants')
      .find((g) => g.principal_id === STAFF && g.role === null) as Row;
    world.revoke(grant);
    const after = await post({ who: STAFF }, 'requests', body, key);
    expect(after.status).toBe(403);
    expect(stored('leave_requests')).toBe(1);
    expect(stored('leave_intents')).toBe(3);
  });
});

describe('J097 who may not write', () => {
  /** One write per row: the act, who may do it, and the table it must not grow. */
  const writes = [
    ['draft', AUTHOR, DRAFT, 'leave_policy_drafts'],
    ['publish', PUBLISHER, PUBLISH, 'leave_policy_versions'],
    ['request', STAFF, REQUEST, 'leave_requests'],
    ['cancel', STAFF, REQUEST, 'leave_intents'],
    ['appeal', STAFF, REQUEST, 'leave_intents'],
    ['decide', DECIDER, DECIDE, 'leave_decisions'],
  ] as const;

  /** Bring the school to the point where the act would succeed. */
  async function ready(act: (typeof writes)[number][0]) {
    if (act === 'draft') return { path: 'policy/drafts', body: draftBody() };
    if (act === 'publish') {
      const drafted = await post({ who: AUTHOR }, 'policy/drafts', draftBody());
      const draft = (drafted.body as { draft: { id: string } }).draft;
      return {
        path: 'policy/versions',
        body: { intent_id: randomUUID(), draft_id: draft.id, revision: 1 },
      };
    }
    await publishPolicy();
    if (act === 'request') return { path: 'requests', body: leaveBody() };
    const id = await ask();
    if (act === 'decide')
      return { path: `requests/${id}/decisions`, body: approve() };
    const versioned = { intent_id: randomUUID(), expected_version: 1 };
    if (act === 'cancel')
      return { path: `requests/${id}/cancel`, body: versioned };
    await post({ who: DECIDER }, `requests/${id}/decisions`, {
      ...approve(),
      outcome: 'REJECTED',
    });
    return {
      path: `requests/${id}/appeals`,
      body: { ...versioned, expected_version: 2, grounds: 'Family event' },
    };
  }

  const grantOf = (who: string) =>
    world
      .rows('access_grants')
      .find((g) => g.principal_id === who && g.role === null) as Row;

  describe.each(writes)('%s', (act, who, capability, grows) => {
    const refused = async (
      change: () => void,
      as: Partial<Caller> = {},
    ): Promise<number> => {
      const call = await ready(act);
      const before = stored(grows);
      change();
      const response = await post({ who, ...as }, call.path, call.body);
      expect(stored(grows)).toBe(before);
      return response.status;
    };

    it('with a role label only', async () => {
      expect(
        await refused(() => {
          Object.assign(grantOf(who), { operations: [], role: 'principal' });
        }),
      ).toBe(403);
    });

    it("with another school's grant", async () => {
      expect(
        await refused(() => {
          grantOf(who).organization_id = SIBLING;
        }),
      ).toBeGreaterThanOrEqual(403);
    });

    it('from another tenant', async () => {
      expect(await refused(() => {}, { tenant: OTHER_TENANT })).toBe(403);
    });

    it('without a second factor', async () => {
      expect(await refused(() => {}, { factor: false })).toBe(403);
    });

    it('in a support session', async () => {
      expect(await refused(() => {}, { support: true })).toBe(403);
    });

    it('when the grant ends while waiting for the lock', async () => {
      expect(
        await refused(() => {
          onLock = () => {
            onLock = null;
            world.revoke(grantOf(who));
          };
        }),
      ).toBe(403);
    });

    it('with an intent another person used', async () => {
      const call = await ready(act);
      expect((await post({ who }, call.path, call.body)).status).toBeLessThan(
        300,
      );
      const other = uuid(50);
      world.rows('staff').push(staffOf(other));
      world.named(capability, { principal_id: other });
      member(other);
      const again = await post({ who: other }, call.path, call.body);
      expect(again.status).toBeGreaterThanOrEqual(403);
    });
  });

  it('the author publishing their own draft, or a draft no longer newest', async () => {
    world.named(PUBLISH, { principal_id: AUTHOR });
    world.named(DRAFT, { principal_id: PUBLISHER });
    const first = await post({ who: AUTHOR }, 'policy/drafts', draftBody());
    const one = (first.body as { draft: { id: string } }).draft;
    const publish = { intent_id: randomUUID(), draft_id: one.id, revision: 1 };
    const own = await post({ who: AUTHOR }, 'policy/versions', publish);
    expect(own.status).toBe(403);
    const second = await post({ who: PUBLISHER }, 'policy/drafts', draftBody());
    const stale = await post({ who: PUBLISHER }, 'policy/versions', publish);
    expect(stale.status).toBe(409);
    // The publisher now drafted too: neither author of this round may publish.
    const two = (second.body as { draft: { id: string } }).draft;
    const either = await post({ who: PUBLISHER }, 'policy/versions', {
      intent_id: randomUUID(),
      draft_id: two.id,
      revision: 2,
    });
    expect(either.status).toBe(403);
    expect(stored('leave_policy_versions')).toBe(0);
  });

  it('deciding their own leave', async () => {
    await publishPolicy();
    const id = await ask();
    world.named(DECIDE, { principal_id: STAFF });
    const own = await post(
      { who: STAFF },
      `requests/${id}/decisions`,
      approve(),
    );
    expect(own.status).toBe(403);
    expect(stored('leave_decisions')).toBe(0);
  });

  const complaint = (complainant: string, investigated: string) => () => {
    world.rows('employment_complaints').push({
      id: 'case-1',
      tenant_id: TENANT,
      complainant_staff_id: `staff-${complainant}`,
    });
    world.rows('employment_investigations').push({
      id: 'inv-1',
      tenant_id: TENANT,
      complaint_id: 'case-1',
      staff_id: `staff-${investigated}`,
    });
  };
  const coGuardians = () => {
    for (const who of [DECIDER, STAFF]) {
      world
        .rows('guardians')
        .push({ id: `g-${who}`, tenant_id: TENANT, user_id: who });
      world.rows('student_guardians').push({
        id: `sg-${who}`,
        tenant_id: TENANT,
        guardian_id: `g-${who}`,
        student_id: 'learner-1',
      });
    }
  };

  it.each([
    ['complained about them', complaint(DECIDER, STAFF)],
    ['was complained about by them', complaint(STAFF, DECIDER)],
    ['is a guardian of the same learner', coGuardians],
  ])('deciding for a person who %s', async (_label, record) => {
    await publishPolicy();
    const id = await ask();
    record();
    const refused = await post(
      { who: DECIDER },
      `requests/${id}/decisions`,
      approve(),
    );
    expect(refused.status).toBe(409);
    expect(JSON.stringify(refused.body)).toContain('CONFLICT');
    expect(stored('leave_decisions')).toBe(0);
  });

  it('deciding when the relationship read fails', async () => {
    await publishPolicy();
    const id = await ask();
    (world.db as Record<string, unknown>).guardians = {
      findMany: () => Promise.reject(new Error('read failed')),
    };
    const refused = await post(
      { who: DECIDER },
      `requests/${id}/decisions`,
      approve(),
    );
    expect(refused.status).toBeGreaterThanOrEqual(403);
    expect(stored('leave_decisions')).toBe(0);
  });
});
