/**
 * US-14.5 (feature 14): withdraw a learner without losing history.
 * BP-PROGRESSION-WITHDRAW-AC-001, BP-BLUEPRINT-0034-R01-AC-001,
 * BP-BLUEPRINT-0557-AC-001. A learner with settled fees, published grades, an
 * open library loan and audit history is withdrawn; a before/after snapshot of
 * every financial, academic, obligation and audit row is byte-identical, only
 * the enrolment, bed and transport memberships close, and a correction appends
 * a linked fact without editing the prior exit.
 */
import { EnrolmentExitService } from './enrolment-exit.service';
import { planEnrolmentExitCorrection } from './enrolment-exit-correction.helper';
import type { WithdrawEnrollmentDto } from './dto/withdraw-enrollment.dto';

const TENANT = '00000000-0000-4000-8000-0000000014a1';
const SCHOOL = '00000000-0000-4000-8000-0000000014b1';
const ENROLMENT = '00000000-0000-4000-8000-0000000014c1';
const STUDENT = '00000000-0000-4000-8000-0000000014d1';
const ACTOR = '00000000-0000-4000-8000-0000000014e1';
const INTENT = '00000000-0000-4000-8000-0000000014f1';
jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual('../auth/role-grants/school-capability-grants.helper'),
  schoolCapabilityGrants: jest.fn(async () => [
    { organizationId: SCHOOL, capability: 'BP-PROGRESSION-WITHDRAW-001' },
  ]),
}));

const actor = {
  tenantId: TENANT,
  actorId: ACTOR,
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
};

const dto: WithdrawEnrollmentDto = {
  effective_at: '2026-11-02T09:00:00+03:00',
  reason_code: 'VOLUNTARY',
  intent_id: INTENT,
};

type Row = Record<string, unknown>;

function historyStore() {
  const learner = { tenant_id: TENANT, student_id: STUDENT };
  return {
    invoices: [
      {
        id: 'inv-1',
        ...learner,
        amount: '1500.00',
        currency: 'KES',
        status: 'paid',
      },
    ],
    payments: [
      {
        id: 'pay-1',
        ...learner,
        amount: '1500.00',
        currency: 'KES',
        invoice_id: 'inv-1',
      },
    ],
    grades: [{ id: 'grade-1', ...learner, score: '78.50', published: true }],
    report_cards: [{ id: 'rc-1', ...learner, status: 'published' }],
    attendance_records: [{ id: 'att-1', ...learner, status: 'present' }],
    library_loans: [{ id: 'loan-1', ...learner, status: 'on_loan' }],
    audit_logs: [
      {
        id: 'audit-1',
        tenant_id: TENANT,
        resource_id: ENROLMENT,
        action: 'create',
      },
    ],
  } as Record<string, Row[]>;
}

/** A delegate that records every call and refuses any mutation. */
function guardedDelegate(table: string, rows: Row[], mutations: string[]) {
  const refuse = (op: string) =>
    jest.fn(async () => {
      mutations.push(`${table}.${op}`);
      throw new Error(`withdrawal must not ${op} ${table}`);
    });
  return {
    findMany: jest.fn(async () => rows),
    findFirst: jest.fn(async () => rows[0] ?? null),
    update: refuse('update'),
    updateMany: refuse('updateMany'),
    delete: refuse('delete'),
    deleteMany: refuse('deleteMany'),
    create: refuse('create'),
    upsert: refuse('upsert'),
  };
}

function harness() {
  const store = historyStore();
  const mutations: string[] = [];
  const exits: Row[] = [];
  const events: Row[] = [];
  const memberships = {
    enrolment: { status: 'active' },
    bed: { id: 'bed-1', status: 'occupied' },
    seat: { id: 'seat-1', is_active: true },
  };
  const tx: Record<string, unknown> = {
    student_enrollments: {
      count: jest.fn().mockResolvedValue(0),
      updateMany: jest.fn(async () => {
        memberships.enrolment.status = 'withdrawn';
        return { count: 1 };
      }),
      findFirst: jest.fn().mockResolvedValue({ id: ENROLMENT }),
    },
    bed_allocations: {
      findMany: jest.fn(async () => [{ id: memberships.bed.id }]),
      updateMany: jest.fn(async () => {
        memberships.bed.status = 'vacated';
        return { count: 1 };
      }),
    },
    transport_assignments: {
      findMany: jest.fn(async () => [{ id: memberships.seat.id }]),
      updateMany: jest.fn(async () => {
        memberships.seat.is_active = false;
        return { count: 1 };
      }),
    },
    enrolment_exits: {
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = {
          id: 'exit-14',
          created_at: new Date('2026-11-02T06:00:00Z'),
          ...data,
        };
        exits.push(row);
        return row;
      }),
    },
    membership_end_events: {
      createMany: jest.fn(async ({ data }: { data: Row[] }) => {
        events.push(...data);
        return { count: data.length };
      }),
    },
  };
  for (const [table, rows] of Object.entries(store)) {
    tx[table] = guardedDelegate(table, rows, mutations);
  }
  const prisma = {
    student_enrollments: {
      findFirst: jest.fn().mockResolvedValue({
        id: ENROLMENT,
        student_id: STUDENT,
        students: { organization_id: SCHOOL },
      }),
    },
    enrolment_exits: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          exits.find((e) =>
            Object.entries(where).every(([k, v]) => e[k] === v),
          ) ?? null,
      ),
    },
    membership_end_events: {
      findMany: jest.fn(async () =>
        events.map((e) => ({
          membership_kind: e.membership_kind,
          membership_id: e.membership_id,
          ended_at: e.ended_at,
        })),
      ),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
  };
  const auditRows: Row[] = [];
  const audit = {
    logAwait: jest.fn(async (params: Row) => {
      auditRows.push(params);
    }),
  };
  const service = new EnrolmentExitService(prisma as never, audit as never);
  return { service, store, mutations, memberships, exits, auditRows };
}

describe('US-14.5 withdraw a learner without losing history', () => {
  it('BP-PROGRESSION-WITHDRAW-AC-001: financial, academic, obligation and audit rows are unchanged', async () => {
    const h = harness();
    const before = JSON.stringify(h.store);
    const view = await h.service.withdraw(actor, ENROLMENT, dto);
    const after = JSON.stringify(h.store);
    expect(after).toBe(before);
    expect(h.mutations).toEqual([]);
    expect(view.retained_history).toEqual(
      expect.arrayContaining(['financial', 'academic', 'audit', 'obligations']),
    );
  });

  it('BP-BLUEPRINT-0034-R01-AC-001: only active operational memberships close', async () => {
    const h = harness();
    const view = await h.service.withdraw(actor, ENROLMENT, dto);
    expect(h.memberships.enrolment.status).toBe('withdrawn');
    expect(h.memberships.bed.status).toBe('vacated');
    expect(h.memberships.seat.is_active).toBe(false);
    expect(
      view.closed_memberships.map((m) => m.membership_kind).sort(),
    ).toEqual(['bed', 'enrolment', 'transport']);
    // The official-record audit row is APPENDED; prior audit facts are intact.
    expect(h.auditRows).toHaveLength(1);
    expect(h.store.audit_logs).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0557-AC-001: open obligations survive and no transcript is implied', async () => {
    const h = harness();
    const view = await h.service.withdraw(actor, ENROLMENT, dto);
    expect(h.store.library_loans[0].status).toBe('on_loan');
    expect(h.store.invoices[0].status).toBe('paid');
    expect(Object.keys(view)).not.toContain('transcript');
    expect(view.implied_decisions).toEqual([]);
    expect(view.exit_kind).toBe('VOLUNTARY_WITHDRAWAL');
  });

  it('a correction appends a linked fact and leaves the prior exit unchanged', async () => {
    const h = harness();
    const view = await h.service.withdraw(actor, ENROLMENT, dto);
    const storedBefore = JSON.stringify(h.exits);
    const { prior, correction } = planEnrolmentExitCorrection(
      {
        exit_id: view.exit_id,
        enrolment_id: view.enrolment_id,
        effective_at: view.effective_at,
        reason_code: view.reason_code,
        reason_text: view.reason_text,
      },
      { effective_at: '2026-11-01T09:00:00+03:00' },
    );
    expect(correction.corrects_exit_id).toBe(view.exit_id);
    expect(prior.effective_at).toBe(view.effective_at);
    expect(Object.isFrozen(prior)).toBe(true);
    expect(JSON.stringify(h.exits)).toBe(storedBefore);
    expect(() => planEnrolmentExitCorrection(prior, {})).toThrow();
  });
});
