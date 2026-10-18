import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Prisma } from '@prisma/client';
import { CreateLeaveRequestDto } from './leave/dto/create-leave-request.dto';
import {
  readAssessmentSources,
  readCriterionCodes,
  readShifts,
  readTimesheetEntries,
  readTimesheetFlags,
} from './work-and-leave-json.helper';
import { WL_CODES } from '../common/graph-work-and-leave-policy-helper';
import type { WorkLeaveException } from './dto/work-and-leave.dto';
import {
  ADMIN,
  ADMIN_X,
  O1,
  O2,
  S1,
  T,
  U1,
  actor,
  createWorld,
  intent,
  refused,
} from '../../test/support/work-and-leave-memory-db';

const period = () => ({
  staff_id: S1,
  period_start: '2026-03-02',
  period_end: '2026-03-03',
  intent_id: intent(),
});
const observation = (id: string) => ({
  id,
  tenant_id: T,
  organization_id: O1,
  staff_id: S1,
  observed_at: new Date('2026-03-02T09:00:00Z'),
  state: 'ACCEPTED',
  source: 'MANUAL',
  corrects_id: null,
});

describe('product review: stored JSON narrowing', () => {
  it('projects valid stored shapes without unchecked casts', () => {
    expect(
      readShifts([{ weekday: 1, starts_at: '08:00', ends_at: '16:00' }]),
    ).toEqual([{ weekday: 1, starts_at: '08:00', ends_at: '16:00' }]);
    expect(readCriterionCodes([{ code: 'TEACHING' }])).toEqual(['TEACHING']);
    expect(
      readAssessmentSources([
        { kind: 'TIMESHEET_VERSION', id: 'v', version: 1 },
      ]),
    ).toEqual([
      { kind: 'TIMESHEET_VERSION', id: 'v', version: 1, verified: false },
    ]);
    expect(
      readTimesheetFlags({
        disputed_entries: false,
        leave_overlap: false,
        unresolved_days: 1,
      }),
    ).toEqual({
      disputed_entries: false,
      leave_overlap: false,
      unresolved_days: 1,
    });
    const entries = [
      {
        date: '2026-03-02',
        status: 'UNRESOLVED',
        observation_ids: [],
        leave_request_id: null,
        scheduled_minutes: 0,
        proposed_minutes: 0,
        approved_minutes: null,
      },
    ];
    expect(readTimesheetEntries(entries)).toEqual(entries);
  });

  it('refuses malformed history at the policy boundary', () => {
    expect(() => readShifts([{ weekday: 'Monday' }])).toThrow(
      'Invalid stored work-and-leave JSON',
    );
    expect(() => readCriterionCodes([{}])).toThrow(
      'Invalid stored work-and-leave JSON',
    );
    expect(() =>
      readAssessmentSources([
        { kind: 'TIMESHEET_VERSION', id: 'v', version: '1' },
      ]),
    ).toThrow('Invalid stored work-and-leave JSON');
    expect(() => readTimesheetFlags({ disputed_entries: 'false' })).toThrow(
      'Invalid stored work-and-leave JSON',
    );
    expect(() =>
      readTimesheetEntries([{ status: 'INVENTED', observation_ids: [] }]),
    ).toThrow('Invalid stored work-and-leave JSON');
  });
});

describe('product review: complete reads and school scope', () => {
  it('refuses observation overflow before writing a truncated timesheet', async () => {
    const w = createWorld();
    w.rows('time_observations').push(
      ...Array.from({ length: 501 }, (_, i) => observation(`observation-${i}`)),
    );
    await expect(
      w.helper.prepareTimesheet(actor(ADMIN), period()),
    ).rejects.toThrow('500-row ceiling');
    expect(w.rows('timesheets')).toHaveLength(0);
    expect(w.rows('timesheet_versions')).toHaveLength(0);
  });

  it('accepts exactly the observation ceiling and orders equal timestamps by id', async () => {
    const w = createWorld();
    w.rows('time_observations').push(
      ...Array.from({ length: 500 }, (_, i) =>
        observation(`observation-${String(499 - i).padStart(3, '0')}`),
      ),
    );
    const queries: unknown[] = [];
    w.db.intercept = (call) => {
      if (call.table === 'time_observations' && call.op === 'findMany')
        queries.push(call.args.orderBy);
      return undefined;
    };
    await w.helper.prepareTimesheet(actor(ADMIN), period());
    expect(queries).toEqual([[{ observed_at: 'asc' }, { id: 'asc' }]]);
    expect(w.rows('timesheets')).toHaveLength(1);
  });

  it.each([
    ['leave_decisions', 501, '500-row ceiling'],
    ['leave_balance_ledger', 1001, '1000-row ceiling'],
  ])(
    'refuses %s overflow instead of reporting a partial divergence',
    async (table, count, message) => {
      const w = createWorld();
      w.rows('leave_decisions').push({
        id: 'decision',
        tenant_id: T,
        organization_id: O1,
        staff_id: S1,
        decision: 'APPROVED',
        leave_request_version_id: 'version',
        approved_days: new Prisma.Decimal('1'),
      });
      w.rows(String(table)).push(
        ...Array.from({ length: Number(count) }, (_, i) => ({
          id: `extra-${i}`,
          tenant_id: T,
          organization_id: O1,
          staff_id: S1,
          decision: 'APPROVED',
          entry_type: 'DEBIT',
          leave_request_version_id: `version-${i}`,
          approved_days: new Prisma.Decimal('1'),
          days: new Prisma.Decimal('-1'),
        })),
      );
      await expect(
        w.ledger.divergence(w.helper.kernel.prisma, T, O1, S1),
      ).rejects.toThrow(String(message));
    },
  );

  it('uses deterministic ordering for both divergence inputs', async () => {
    const w = createWorld();
    w.rows('leave_decisions').push({
      id: 'decision',
      tenant_id: T,
      organization_id: O1,
      staff_id: S1,
      decision: 'APPROVED',
      leave_request_version_id: 'version',
      approved_days: new Prisma.Decimal('1'),
    });
    const orders: unknown[] = [];
    w.db.intercept = (call) => {
      if (
        ['leave_decisions', 'leave_balance_ledger'].includes(call.table) &&
        call.op === 'findMany'
      )
        orders.push(call.args.orderBy);
      return undefined;
    };
    await expect(
      w.ledger.divergence(w.helper.kernel.prisma, T, O1, S1),
    ).resolves.toEqual(['version']);
    expect(orders).toEqual([{ id: 'asc' }, { id: 'asc' }]);
  });

  it('predicates timesheet leave reads by the leaf school and excludes sibling leave', async () => {
    const w = createWorld();
    w.rows('staff_leave_requests').push({
      id: 'sibling-leave',
      tenant_id: T,
      organization_id: O2,
      staff_id: S1,
      status: 'approved',
      start_date: new Date('2026-03-02'),
      end_date: new Date('2026-03-03'),
    });
    const predicates: unknown[] = [];
    w.db.intercept = (call) => {
      if (call.table === 'staff_leave_requests' && call.op === 'findMany')
        predicates.push(call.args.where);
      return undefined;
    };
    await w.helper.prepareTimesheet(actor(ADMIN), period());
    expect(predicates).toEqual([
      expect.objectContaining({
        tenant_id: T,
        organization_id: O1,
        staff_id: S1,
      }),
    ]);
    expect(w.rows('timesheet_versions')[0].entries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ leave_request_id: null }),
      ]),
    );
  });
});

describe('product review: timesheet leave evidence fails closed', () => {
  it('refuses a covering leave row with no recorded state instead of reading it as empty', async () => {
    const w = createWorld();
    w.db.intercept = (call) =>
      call.table === 'staff_leave_requests' && call.op === 'findMany'
        ? [
            {
              id: 'stateless-leave',
              status: null,
              start_date: new Date('2026-03-02'),
              end_date: new Date('2026-03-03'),
            },
          ]
        : undefined;

    const refusal = await w.helper
      .prepareTimesheet(actor(ADMIN), period())
      .catch((e: WorkLeaveException) => e);

    expect(refusal).toMatchObject({
      code: WL_CODES.LEAVE_DECISION_INVALID,
      details: { request_id: 'stateless-leave' },
    });
    expect((refusal as WorkLeaveException).getStatus()).toBe(409);
    expect(w.rows('timesheets')).toEqual([]);
  });
});

describe('product review: durable leave intent', () => {
  it('requires a UUID intent on create', async () => {
    for (const intent_id of [undefined, null, 'not-a-uuid']) {
      const errors = await validate(
        plainToInstance(CreateLeaveRequestDto, { intent_id }),
      );
      expect(
        errors.find((error) => error.property === 'intent_id')?.constraints,
      ).toHaveProperty('isUuid');
    }
  });

  it('replays create and deprecated approval without a second effect', async () => {
    const w = createWorld();
    await w.leave.entry(
      S1,
      {
        leave_type: 'annual',
        entry_type: 'ADJUSTMENT',
        days: '10',
        effective_on: '2026-01-01',
        reason: 'Opening adjustment',
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    const dto = plainToInstance(CreateLeaveRequestDto, {
      leave_type: 'annual',
      start_date: '2026-06-01',
      end_date: '2026-06-02',
      total_days: 2,
      reason: 'Trip',
      intent_id: intent(),
    });
    const head = await w.leave.createRequest(dto, actor(U1));
    await w.leave.createRequest(dto, actor(U1));
    expect(w.rows('staff_leave_requests')).toHaveLength(1);
    expect(w.rows('leave_request_versions')).toHaveLength(1);
    expect(w.rows('staff_leave_requests')[0].intent_id).toBe(dto.intent_id);
    const decision = { intent_id: intent() };
    await w.leave.approve(String(head.id), decision, actor(ADMIN));
    await w.leave.approve(String(head.id), decision, actor(ADMIN));
    expect(w.rows('leave_decisions')).toHaveLength(1);
    expect(w.rows('leave_decisions')[0].intent_id).toBe(decision.intent_id);
    expect(
      w
        .rows('leave_balance_ledger')
        .filter((row) => row.entry_type === 'DEBIT'),
    ).toHaveLength(1);
    expect(w.rows('leave_request_versions')).toHaveLength(2);
  });

  it('replays deprecated rejection without a second decision', async () => {
    const w = createWorld();
    await w.leave.entry(
      S1,
      {
        leave_type: 'annual',
        entry_type: 'ADJUSTMENT',
        days: '10',
        effective_on: '2026-01-01',
        reason: 'Opening adjustment',
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    const head = await w.leave.createRequest(
      plainToInstance(CreateLeaveRequestDto, {
        leave_type: 'annual',
        start_date: '2026-06-01',
        end_date: '2026-06-02',
        total_days: 2,
        reason: 'Trip',
        intent_id: intent(),
      }),
      actor(U1),
    );
    const decision = { reason: 'Coverage unavailable', intent_id: intent() };
    await w.leave.reject(String(head.id), decision, actor(ADMIN));
    await w.leave.reject(String(head.id), decision, actor(ADMIN));
    expect(w.rows('leave_decisions')).toHaveLength(1);
    expect(w.rows('leave_decisions')[0].intent_id).toBe(decision.intent_id);
    expect(w.rows('leave_request_versions')).toHaveLength(2);
  });

  it('passes the reconcile intent all the way to the one durable request', async () => {
    const w = createWorld();
    const record = await w.leave.emergency(
      {
        staff_id: S1,
        leave_type: 'annual',
        start_date: '2026-06-01',
        end_date: '2026-06-02',
        paper_ref: 'PAPER-REVIEW',
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    const dto = { intent_id: intent() };
    const first = await w.leave.reconcile(record.id, dto, actor(ADMIN));
    await expect(
      w.leave.reconcile(record.id, dto, actor(ADMIN)),
    ).resolves.toEqual({ request_id: first.request_id, replayed: true });
    expect(w.rows('staff_leave_requests')).toHaveLength(1);
    expect(w.rows('staff_leave_requests')[0].intent_id).toBe(dto.intent_id);
    expect(w.rows('leave_request_versions')).toHaveLength(1);
  });
});

describe('product review: a timesheet is read under the school that stores it', () => {
  it('keeps the old school as the reader after a staff transfer, and refuses the new school', async () => {
    const w = createWorld();
    const sheet = await w.helper.prepareTimesheet(actor(ADMIN), period());
    const staff = w.rows('staff').find((r) => r.id === S1);
    if (!staff) throw new Error('seeded staff row missing');
    staff.organization_id = O2;

    await expect(
      w.helper.getTimesheet(actor(ADMIN), sheet.id),
    ).resolves.toMatchObject({ id: sheet.id });
    await refused(() => w.helper.getTimesheet(actor(ADMIN_X), sheet.id), 404);
    await expect(
      w.helper.getTimesheet(actor(U1), sheet.id),
    ).resolves.toMatchObject({ id: sheet.id });
  });
});
