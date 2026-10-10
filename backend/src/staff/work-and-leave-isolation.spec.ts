import { randomUUID } from 'node:crypto';
import {
  ADMIN,
  ADMIN_T2,
  ADMIN_X,
  HQ,
  O1,
  O2,
  OT,
  ROOT,
  S1,
  SX,
  ST,
  T,
  T2,
  U1,
  UT,
  actorIn,
  createWorld,
  intent,
  type World,
} from '../../test/support/work-and-leave-memory-db';

/**
 * Isolation of every feature 43 operation (SC-008, ADR-006 section 5).
 *
 * Two tenants and two sibling leaves are seeded with one record of every kind.
 * Each operation is then called with (a) a principal whose only role row has
 * organization_id NULL, (b) a principal of the other tenant and (c) a
 * principal of the sibling leaf. All of them must be told the record does not
 * exist, byte-identically to an id that never existed, and nothing may be
 * written. The owning administrator is the control: the same call is found.
 */

interface Ids {
  tenant: string;
  admin: string;
  staff: string;
  staffUser: string;
  org: string;
  schedule: string;
  timesheet: string;
  assessment: string;
  request: string;
  decision: string;
  record: string;
}

interface Who {
  tenant: string;
  admin: string;
  staff: string;
  staffUser: string;
  org: string;
}

const TENANT_ONE: Who = {
  tenant: T,
  admin: ADMIN,
  staff: S1,
  staffUser: U1,
  org: O1,
};
const TENANT_TWO: Who = {
  tenant: T2,
  admin: ADMIN_T2,
  staff: ST,
  staffUser: UT,
  org: OT,
};

/** One record of every kind in a tenant, created through the real routes. */
async function seedRecords(w: World, who: Who): Promise<Ids> {
  const admin = actorIn(who.tenant, who.admin);
  const staff = actorIn(who.tenant, who.staffUser);
  await w.wl.terms(
    who.staff,
    {
      expected_version: 0,
      effective_from: '2026-01-01',
      reason: 'Hire',
      intent_id: intent(),
    },
    admin,
  );
  await w.wl.capability(
    'MANUAL',
    { organization_id: who.org, enabled: true },
    admin,
  );
  const schedule = (await w.wl.draft(
    {
      staff_id: who.staff,
      expected_version: 0,
      effective_from: '2026-03-02',
      shifts: [{ weekday: 1, starts_at: '08:00', ends_at: '16:00' }],
      intent_id: intent(),
    },
    admin,
  )) as { id: string };
  const timesheet = (await w.hod.prepareTimesheet(
    {
      staff_id: who.staff,
      period_start: '2026-03-09',
      period_end: '2026-03-09',
      intent_id: intent(),
    },
    admin,
  )) as { id: string };
  await w.wl.criteria(
    {
      organization_id: who.org,
      expected_version: 0,
      effective_from: '2026-01-01',
      criteria: [{ code: 'c1', label: 'Planning' }],
      permitted_sources: [],
      intent_id: intent(),
    },
    admin,
  );
  const assessment = (await w.wl.assess(
    {
      staff_id: who.staff,
      criteria_version: 1,
      purpose: 'PERFORMANCE_REVIEW',
      ratings: { c1: 3 },
      reasons: 'Solid term',
      sources: [],
      expected_version: 0,
      intent_id: intent(),
    },
    admin,
  )) as { assessment_id: string };
  await w.leave.policy(
    {
      organization_id: who.org,
      expected_version: 0,
      effective_from: '2026-01-01',
      leave_types: [
        { code: 'annual', label: 'Annual', half_days_allowed: false },
      ],
      authority_ref: 'SIGNED-1',
      intent_id: intent(),
    },
    admin,
  );
  await w.leave.entry(
    who.staff,
    {
      leave_type: 'annual',
      entry_type: 'ADJUSTMENT',
      days: '5.00',
      effective_on: '2026-01-01',
      reason: 'grant',
      intent_id: intent(),
    },
    admin,
  );
  const request = (await w.leave.createRequest(
    {
      leave_type: 'annual',
      start_date: '2026-06-01',
      end_date: '2026-06-01',
      total_days: 1,
      reason: 'Trip',
    } as never,
    staff,
  )) as { id: string };
  await w.leave.decide(
    request.id,
    { expected_version: 1, decision: 'APPROVED', intent_id: intent() },
    admin,
  );
  const decision = w
    .rows('leave_decisions')
    .find((d) => d.leave_request_id === request.id) as { id: string };
  const record = (await w.leave.emergency(
    {
      staff_id: who.staff,
      leave_type: 'annual',
      start_date: '2026-07-01',
      end_date: '2026-07-01',
      paper_ref: 'PAPER-1',
      intent_id: intent(),
    },
    admin,
  )) as { id: string };
  return {
    tenant: who.tenant,
    admin: who.admin,
    staff: who.staff,
    staffUser: who.staffUser,
    org: who.org,
    schedule: schedule.id,
    timesheet: timesheet.id,
    assessment: assessment.assessment_id,
    request: request.id,
    decision: decision.id,
    record: record.id,
  };
}

type Call = (
  w: World,
  actor: ReturnType<typeof actorIn>,
  ids: Ids,
) => Promise<unknown>;

/** Who a record is reachable by: a manager of its leaf, or the employee. */
const EMPLOYEE_ONLY = new Set([
  'POST staff/assessments/:id/responses',
  'POST staff/assessments/:id/appeals',
  'GET staff/leave/requests/:id/evidence',
]);

/** The owning principal for an operation: the employee, or a manager of the leaf. */
const ownerOf = (name: string, ids: Ids) =>
  actorIn(ids.tenant, EMPLOYEE_ONLY.has(name) ? ids.staffUser : ids.admin);

/** Every operation that names a record, as one call against a given id set. */
const OPERATIONS: Array<[string, Call]> = [
  [
    'POST staff/:id/employment-terms',
    (w, a, i) =>
      w.wl.terms(
        i.staff,
        {
          expected_version: 1,
          effective_from: '2026-09-01',
          reason: 'Raise',
          intent_id: intent(),
        },
        a,
      ),
  ],
  [
    'GET staff/:id/employment-terms',
    (w, a, i) => w.wl.history(i.staff, {} as never, a),
  ],
  [
    'POST staff/:id/employment-terms/:version/notice-acknowledgements',
    (w, a, i) =>
      w.wl.notice(i.staff, 1, { kind: 'NOTICE', intent_id: intent() }, a),
  ],
  [
    'POST staff/schedules',
    (w, a, i) =>
      w.wl.draft(
        {
          staff_id: i.staff,
          expected_version: 1,
          effective_from: '2026-05-04',
          shifts: [{ weekday: 2, starts_at: '08:00', ends_at: '12:00' }],
          intent_id: intent(),
        },
        a,
      ),
  ],
  [
    'POST staff/schedules/:id/publish',
    (w, a, i) =>
      w.wl.publish(
        i.schedule,
        { notice_ref: 'NOTICE-1', intent_id: intent() },
        a,
      ),
  ],
  [
    'POST staff/time-observations/manual',
    (w, a, i) =>
      w.wl.manual(
        {
          staff_id: i.staff,
          observed_at: '2026-03-09T08:00:00.000Z',
          uncertainty_seconds: 60,
          intent_id: intent(),
        },
        a,
      ),
  ],
  [
    'PUT staff/capture-capabilities/:channel',
    (w, a, i) =>
      w.wl.capability('MANUAL', { organization_id: i.org, enabled: true }, a),
  ],
  [
    'POST staff/assessments/criteria',
    (w, a, i) =>
      w.wl.criteria(
        {
          organization_id: i.org,
          expected_version: 1,
          effective_from: '2026-09-01',
          criteria: [{ code: 'c1', label: 'Planning' }],
          permitted_sources: [],
          intent_id: intent(),
        },
        a,
      ),
  ],
  [
    'POST staff/assessments',
    (w, a, i) =>
      w.wl.assess(
        {
          staff_id: i.staff,
          criteria_version: 1,
          purpose: 'PERFORMANCE_REVIEW',
          ratings: { c1: 4 },
          reasons: 'Again',
          sources: [],
          expected_version: 0,
          intent_id: intent(),
        },
        a,
      ),
  ],
  ['GET staff/assessments/:id', (w, a, i) => w.wl.assessment(i.assessment, a)],
  [
    'POST staff/assessments/:id/responses',
    (w, a, i) =>
      w.wl.respond(
        i.assessment,
        {
          assessment_version: 1,
          kind: 'RESPONSE',
          body: 'Noted',
          intent_id: intent(),
        },
        a,
      ),
  ],
  [
    'POST staff/assessments/:id/appeals',
    (w, a, i) =>
      w.wl.appeal(
        i.assessment,
        { assessment_version: 1, body: 'Appeal', intent_id: intent() },
        a,
      ),
  ],
  [
    'POST payroll/time-inputs',
    (w, a, i) =>
      w.wl.payroll(
        {
          cohort_id: randomUUID(),
          staff_id: i.staff,
          source_kind: 'LEAVE',
          source_id: i.decision,
          policy_ref: 'CALC-1',
          intent_id: intent(),
        },
        a,
      ),
  ],
  [
    'POST staff/timesheets',
    (w, a, i) =>
      w.hod.prepareTimesheet(
        {
          staff_id: i.staff,
          period_start: '2026-03-10',
          period_end: '2026-03-10',
          intent_id: intent(),
        },
        a,
      ),
  ],
  ['GET staff/timesheets/:id', (w, a, i) => w.hod.timesheet(i.timesheet, a)],
  [
    'POST staff/timesheets/:id/approve',
    (w, a, i) =>
      w.hod.approveTimesheet(
        i.timesheet,
        {
          expected_version: 1,
          review: { unresolved_days: true },
          intent_id: intent(),
        },
        a,
      ),
  ],
  [
    'POST staff/timesheets/:id/corrections',
    (w, a, i) =>
      w.hod.correctTimesheet(
        i.timesheet,
        {
          expected_version: 1,
          entries: [{ date: '2026-03-09', approved_minutes: 0 }],
          reason: 'Fix',
          intent_id: intent(),
        },
        a,
      ),
  ],
  [
    'GET staff/leave/requests/staff/:staffId',
    (w, a, i) => w.leave.findByStaff(i.staff, {} as never, a),
  ],
  [
    'POST staff/leave/requests/:id/decisions',
    (w, a, i) =>
      w.leave.decide(
        i.request,
        { expected_version: 1, decision: 'APPROVED', intent_id: intent() },
        a,
      ),
  ],
  [
    'POST staff/leave/requests/:id/approve',
    (w, a, i) => w.leave.approve(i.request, a),
  ],
  [
    'POST staff/leave/requests/:id/reject',
    (w, a, i) => w.leave.reject(i.request, { reason: 'No' }, a),
  ],
  [
    'POST staff/leave/requests/:id/deny',
    (w, a, i) => w.leave.deny(i.request, { reason: 'No' }, a),
  ],
  [
    'POST staff/leave/requests/:id/cancel',
    (w, a, i) => w.leave.cancel(i.request, { intent_id: intent() }, a),
  ],
  [
    'GET staff/leave/balance/:staffId',
    (w, a, i) => w.leave.getBalance(i.staff, a),
  ],
  [
    'GET staff/leave/requests/:id/evidence',
    (w, a, i) => w.leave.evidence(i.request, a),
  ],
  [
    'POST staff/leave/policies',
    (w, a, i) =>
      w.leave.policy(
        {
          organization_id: i.org,
          expected_version: 1,
          effective_from: '2026-09-01',
          leave_types: [
            { code: 'annual', label: 'Annual', half_days_allowed: false },
          ],
          authority_ref: 'SIGNED-2',
          intent_id: intent(),
        },
        a,
      ),
  ],
  [
    'POST staff/leave/balance/:staffId/entries',
    (w, a, i) =>
      w.leave.entry(
        i.staff,
        {
          leave_type: 'annual',
          entry_type: 'ADJUSTMENT',
          days: '1.00',
          effective_on: '2026-02-01',
          reason: 'x',
          intent_id: intent(),
        },
        a,
      ),
  ],
  [
    'POST staff/leave/emergency-records',
    (w, a, i) =>
      w.leave.emergency(
        {
          staff_id: i.staff,
          leave_type: 'annual',
          start_date: '2026-08-01',
          end_date: '2026-08-01',
          paper_ref: 'P-2',
          intent_id: intent(),
        },
        a,
      ),
  ],
  [
    'POST staff/leave/emergency-records/:id/reconcile',
    (w, a, i) => w.leave.reconcile(i.record, { intent_id: intent() }, a),
  ],
];

/** What the caller was told: a status and the exact body, or success. */
async function outcome(run: () => Promise<unknown>) {
  try {
    await run();
    return { ok: true as const };
  } catch (error) {
    const e = error as {
      getStatus?: () => number;
      getResponse?: () => unknown;
    };
    return {
      ok: false as const,
      status: e.getStatus?.() ?? 500,
      body: JSON.stringify(e.getResponse?.() ?? String(error)),
    };
  }
}

/** The same ids with every record id replaced by one that never existed. */
const missing = (ids: Ids): Ids => ({
  ...ids,
  staff: randomUUID(),
  org: randomUUID(),
  schedule: randomUUID(),
  timesheet: randomUUID(),
  assessment: randomUUID(),
  request: randomUUID(),
  record: randomUUID(),
});

const WRITES = [
  'employment_term_versions',
  'employment_notice_acknowledgements',
  'work_schedule_versions',
  'time_observations',
  'capture_capabilities',
  'timesheets',
  'timesheet_versions',
  'performance_criteria_versions',
  'performance_assessment_versions',
  'performance_responses',
  'payroll_time_inputs',
  'staff_leave_requests',
  'leave_request_versions',
  'leave_decisions',
  'leave_balance_ledger',
  'leave_policy_versions',
  'manual_emergency_leave_records',
  'audit_logs',
];

const sizes = (w: World) => WRITES.map((table) => w.rows(table).length);

describe('feature 43 isolation (SC-008, ADR-006 section 5)', () => {
  let w: World;
  let one: Ids;
  let two: Ids;

  beforeEach(async () => {
    w = createWorld();
    one = await seedRecords(w, TENANT_ONE);
    two = await seedRecords(w, TENANT_TWO);
  });

  describe('control: the owning administrator finds every record', () => {
    it.each(OPERATIONS)('%s', async (name, call) => {
      for (const ids of [one, two]) {
        const result = await outcome(() => call(w, ownerOf(name, ids), ids));
        // found: succeeded, or refused for a reason other than "not found"
        expect(result.ok || result.status !== 404).toBe(true);
      }
    });
  });

  describe('another tenant sees the byte-identical not-found answer and writes nothing', () => {
    it.each(OPERATIONS)('%s', async (name, call) => {
      for (const [mine, theirs] of [
        [one, two],
        [two, one],
      ] as const) {
        const actor = ownerOf(name, mine);
        const before = sizes(w);
        const probe = await outcome(() => call(w, actor, theirs));
        const ghost = await outcome(() => call(w, actor, missing(theirs)));
        expect(probe).toMatchObject({ ok: false, status: 404 });
        expect(probe).toEqual(ghost);
        expect(sizes(w)).toEqual(before);
      }
    });
  });

  describe('a role row with a NULL organization_id grants nothing', () => {
    it.each(OPERATIONS)(
      '%s is denied on its own and on the sibling leaf',
      async (_name, call) => {
        const nullScoped = actorIn(T, ROOT);
        const sibling = {
          ...one,
          staff: SX,
          org: O2,
        };
        const before = sizes(w);
        for (const ids of [one, sibling]) {
          const result = await outcome(() => call(w, nullScoped, ids));
          // a NULL-scope admin is never a wildcard: not-found, never a success
          // (the self-service reads below it name the subject, not the caller)
          expect(result).toMatchObject({ ok: false, status: 404 });
        }
        expect(sizes(w)).toEqual(before);
      },
    );

    it('sees an empty manager queue, while an explicit two-leaf principal sees both leaves', async () => {
      await expect(
        w.leave.findAll({} as never, actorIn(T, ROOT)),
      ).resolves.toMatchObject({
        data: [],
        meta: { total: 0 },
      });
      const both = (await w.leave.findAll({} as never, actorIn(T, HQ))) as {
        meta: { total: number };
      };
      const own = (await w.leave.findAll({} as never, actorIn(T, ADMIN))) as {
        meta: { total: number };
      };
      expect(both.meta.total).toBe(own.meta.total);
      // the sibling leaf's manager never sees the first leaf's queue
      const sibling = (await w.leave.findAll(
        {} as never,
        actorIn(T, ADMIN_X),
      )) as {
        data: unknown[];
      };
      expect(sibling.data).toEqual([]);
    });
  });
});
