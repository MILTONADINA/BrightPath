import { randomUUID } from 'node:crypto';
import { NotFoundException } from '@nestjs/common';
import * as D from './dto/work-and-leave.dto';
import { WL_CODES } from '../common/graph-work-and-leave-policy-helper';
import {
  ADMIN,
  ADMIN_X,
  HOD,
  O1,
  O2,
  S1,
  S2,
  T,
  U1,
  actor,
  createWorld,
  intent,
  refused,
  type World,
} from '../../test/support/work-and-leave-memory-db';

/**
 * Consistent with ADR-006 SCHOOL-SCOPE-AC-008 (ADR-006 has no staff-transfer
 * clause; the transfer rule is this feature's, pending an owner ADR): a
 * school's employment terms, schedules and leave ledger are
 * school-confidential. Every row keeps the leaf it was written under; version
 * numbers, balances and the database ledger guard all key on
 * (tenant, leaf, staff[, type]). After a transfer the new school starts its own
 * sequence at version 1 and never reads the old school's rows. Cross-leaf
 * history visibility is NOT granted here and needs an ADR.
 */
const transfer = (w: World, staffId: string, to: string) => {
  const staff = w.rows('staff').find((r) => r.id === staffId);
  if (!staff) throw new Error('seeded staff row missing');
  staff.organization_id = to;
};

const notFoundMessage = async (call: () => Promise<unknown>) => {
  try {
    await call();
  } catch (error) {
    expect(error).toBeInstanceOf(NotFoundException);
    return (error as NotFoundException).message;
  }
  throw new Error('expected a 404');
};

/** School A writes terms, a schedule and a 21-day ledger, then S1 moves to B. */
const transferredWorld = async () => {
  const w = createWorld();
  await w.helper.createTermVersion(actor(ADMIN), S1, {
    expected_version: 0,
    effective_from: '2026-01-01',
    reason: 'Hire',
    intent_id: intent(),
  });
  await w.helper.draftSchedule(actor(ADMIN), {
    staff_id: S1,
    expected_version: 0,
    effective_from: '2026-03-02',
    shifts: [{ weekday: 1, starts_at: '08:00', ends_at: '16:00' }],
    intent_id: intent(),
  });
  await w.balance.postEntry(T, S1, ADMIN, {
    leave_type: 'annual',
    entry_type: 'ADJUSTMENT',
    days: '21',
    effective_on: '2026-02-01',
    reason: 'grant',
    intent_id: intent(),
  });
  transfer(w, S1, O2);
  return w;
};

describe("school B cannot read school A's history after a transfer", () => {
  it('term versions: B sees an empty history, never the version A wrote', async () => {
    const w = await transferredWorld();

    const page = await w.helper.listTermVersions(actor(ADMIN_X), S1, {});

    expect(page.data).toEqual([]);
    expect(
      w.rows('employment_term_versions').find((r) => r.version === 1),
    ).toMatchObject({ organization_id: O1 });
  });

  it('balance: B sees no entitlement, not the 21 days A granted', async () => {
    const w = await transferredWorld();

    await expect(
      w.leaveService.getBalance(actor(ADMIN_X), S1),
    ).resolves.toEqual([]);
    await expect(
      w.ledger.balance(w.prisma as never, T, O2, S1, 'annual'),
    ).resolves.toEqual({ hundredths: 0, days: '0.00' });
  });

  it("ledger: B's divergence and balance reads never include A's entries", async () => {
    const w = await transferredWorld();

    await expect(
      w.ledger.balances(w.prisma as never, T, O2, S1),
    ).resolves.toEqual([]);
    await expect(
      w.ledger.divergence(w.prisma as never, T, O2, S1),
    ).resolves.toEqual([]);
  });

  it("schedule: B's draft starts at version 1 and does not see A's sequence", async () => {
    const w = await transferredWorld();

    const draft = await w.helper.draftSchedule(actor(ADMIN_X), {
      staff_id: S1,
      expected_version: 0,
      effective_from: '2026-09-07',
      shifts: [{ weekday: 2, starts_at: '09:00', ends_at: '15:00' }],
      intent_id: intent(),
    });

    expect(draft).toMatchObject({ version: 1 });
  });

  it("a school A manager no longer reaches the transferred employee: the uniform 404, not B's rows", async () => {
    const w = await transferredWorld();
    const missing = await notFoundMessage(() =>
      w.leaveService.getBalance(actor(ADMIN), randomUUID()),
    );

    expect(
      await notFoundMessage(() => w.leaveService.getBalance(actor(ADMIN), S1)),
    ).toBe(missing);
  });
});

describe('the first term version at school B', () => {
  it('is version 1 and creates without a unique violation', async () => {
    const w = await transferredWorld();

    const first = await w.helper.createTermVersion(actor(ADMIN_X), S1, {
      expected_version: 0,
      effective_from: '2026-06-01',
      reason: 'Transfer in',
      intent_id: intent(),
    });

    expect(first).toMatchObject({ version: 1 });
    expect(
      w
        .rows('employment_term_versions')
        .map((r) => [r.organization_id, r.version]),
    ).toEqual([
      [O1, 1],
      [O2, 1],
    ]);
    const page = await w.helper.listTermVersions(actor(ADMIN_X), S1, {});
    expect(page.data.map((r) => r.version)).toEqual([1]);
  });

  it('stays unique within one school: version 1 cannot be written twice at B', async () => {
    const w = await transferredWorld();
    await w.helper.createTermVersion(actor(ADMIN_X), S1, {
      expected_version: 0,
      effective_from: '2026-06-01',
      reason: 'Transfer in',
      intent_id: intent(),
    });

    await expect(
      w.prisma.employment_term_versions.create({
        data: {
          ...w
            .rows('employment_term_versions')
            .find((r) => r.organization_id === O2),
          id: randomUUID(),
          intent_id: randomUUID(),
        },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });
});

describe('the Prisma balance and the database ledger guard use one key', () => {
  it('a debit at B is refused when only A holds the days, exactly as balance() reports', async () => {
    const w = await transferredWorld();
    const debit = (organizationId: string) => ({
      tenantId: T,
      organizationId,
      staffId: S1,
      leaveType: 'annual',
      entryType: 'ADJUSTMENT' as const,
      days: '-5.00',
      provenance: 'MANUAL' as const,
      effectiveOn: '2026-03-02',
      intentId: randomUUID(),
      createdBy: ADMIN,
    });

    await expect(
      w.ledger.balance(w.prisma as never, T, O2, S1, 'annual'),
    ).resolves.toEqual({ hundredths: 0, days: '0.00' });
    await expect(w.ledger.post(w.prisma as never, debit(O2))).rejects.toThrow(
      'leave balance would become negative',
    );
    await expect(
      w.ledger.balance(w.prisma as never, T, O1, S1, 'annual'),
    ).resolves.toEqual({ hundredths: 2100, days: '21.00' });
    await w.ledger.post(w.prisma as never, debit(O1));
    await expect(
      w.ledger.balance(w.prisma as never, T, O1, S1, 'annual'),
    ).resolves.toEqual({ hundredths: 1600, days: '16.00' });
  });
});

describe("school A's own history is intact", () => {
  it("A's rows keep their leaf and A's balance still reads 21 days", async () => {
    const w = await transferredWorld();

    expect(
      w
        .rows('employment_term_versions')
        .filter((r) => r.organization_id === O1),
    ).toHaveLength(1);
    await expect(
      w.ledger.balance(w.prisma as never, T, O1, S1, 'annual'),
    ).resolves.toEqual({ hundredths: 2100, days: '21.00' });
  });

  it("A's manager still reads A's term history and balance of an employee who has not moved", async () => {
    const w = createWorld();
    await w.helper.createTermVersion(actor(ADMIN), S2, {
      expected_version: 0,
      effective_from: '2026-01-01',
      reason: 'Hire',
      intent_id: intent(),
    });
    await w.balance.postEntry(T, S2, ADMIN, {
      leave_type: 'annual',
      entry_type: 'ADJUSTMENT',
      days: '10',
      effective_on: '2026-02-01',
      reason: 'grant',
      intent_id: intent(),
    });

    const page = await w.helper.listTermVersions(actor(ADMIN), S2, {});

    expect(page.data.map((r) => r.version)).toEqual([1]);
    await expect(w.leaveService.getBalance(actor(ADMIN), S2)).resolves.toEqual([
      expect.objectContaining({ remaining_days: '10.00' }),
    ]);
  });
});

describe('an out-of-leaf lookup is answered like a missing one', () => {
  it('per-staff reads: another leaf manager and an unknown id get the same 404', async () => {
    const w = createWorld();
    const missing = await notFoundMessage(() =>
      w.leaveService.getBalance(actor(ADMIN), randomUUID()),
    );
    const outOfLeaf = await notFoundMessage(() =>
      w.leaveService.getBalance(actor(ADMIN_X), S1),
    );
    expect(outOfLeaf).toBe(missing);
  });

  it('ledger posting and outage records: same 404 for another leaf and an unknown staff id', async () => {
    const w = createWorld();
    const entry = (): D.LedgerEntryDto => ({
      leave_type: 'annual',
      entry_type: 'ADJUSTMENT',
      days: '1',
      effective_on: '2026-02-01',
      reason: 'grant',
      intent_id: intent(),
    });
    const post = (staffId: string, by: string) => () =>
      w.balance.postEntry(T, staffId, by, entry());
    const missingPost = await notFoundMessage(post(randomUUID(), ADMIN_X));
    expect(await notFoundMessage(post(S1, ADMIN_X))).toBe(missingPost);

    const record = (staffId: string, by: string) => () =>
      w.balance.recordEmergency(T, by, {
        staff_id: staffId,
        leave_type: 'annual',
        start_date: '2026-08-03',
        end_date: '2026-08-04',
        paper_ref: 'PAPER-1',
        intent_id: intent(),
      });
    const missingRecord = await notFoundMessage(record(randomUUID(), ADMIN_X));
    expect(await notFoundMessage(record(S1, ADMIN_X))).toBe(missingRecord);
  });

  it('emergency reconcile: another leaf and an unknown record get the same 404', async () => {
    const w = createWorld();
    const made = (await w.balance.recordEmergency(T, ADMIN, {
      staff_id: S1,
      leave_type: 'annual',
      start_date: '2026-08-03',
      end_date: '2026-08-04',
      paper_ref: 'PAPER-2',
      intent_id: intent(),
    })) as { id: string };
    const missing = await notFoundMessage(() =>
      w.balance.reconcileEmergency(T, randomUUID(), ADMIN_X, intent()),
    );
    const outOfLeaf = await notFoundMessage(() =>
      w.balance.reconcileEmergency(T, made.id, ADMIN_X, intent()),
    );
    expect(outOfLeaf).toBe(missing);
  });
});

describe('an assessment whose criteria row is gone', () => {
  it('is reported as not found, never as criteria version 0', async () => {
    const w = createWorld();
    await w.helper.publishCriteria(actor(ADMIN), {
      organization_id: O1,
      expected_version: 0,
      effective_from: '2026-01-01',
      criteria: [{ code: 'C1', label: 'Planning' }],
      permitted_sources: ['OBSERVATION_NOTES'],
      intent_id: intent(),
    });
    const made = await w.helper.recordAssessment(actor(HOD), {
      staff_id: S1,
      criteria_version: 1,
      purpose: 'PERFORMANCE_REVIEW',
      ratings: { C1: 3 },
      reasons: 'Observed three lessons',
      sources: [],
      expected_version: 0,
      intent_id: intent(),
    });
    await expect(
      w.helper.getAssessment(actor(U1), made.assessment_id),
    ).resolves.toMatchObject({ criteria_version: 1 });

    const rows = w.rows('performance_criteria_versions');
    rows.splice(0, rows.length);

    await refused(
      () => w.helper.getAssessment(actor(U1), made.assessment_id),
      404,
    );
  });
});

describe('a timesheet intent replayed after a transfer', () => {
  it("is answered with the uniform 404 at B, never A's stored version", async () => {
    const w = createWorld();
    const dto = {
      staff_id: S1,
      period_start: '2026-03-02',
      period_end: '2026-03-03',
      intent_id: intent(),
    };
    const first = await w.helper.prepareTimesheet(actor(ADMIN), dto);
    transfer(w, S1, O2);

    const replay = await refused(
      () => w.helper.prepareTimesheet(actor(ADMIN_X), dto),
      404,
    );
    expect(first.id).toEqual(expect.any(String));
    // the answer is the one a genuine miss gives: same code, message and body
    const miss = await refused(
      () => w.helper.getTimesheet(actor(ADMIN_X), randomUUID()),
      404,
    );
    expect(replay.code).toBe(miss.code);
    expect(replay.message).toBe(miss.message);
    expect(replay.getResponse()).toEqual(miss.getResponse());
  });

  it("a new school's timesheet for the same period is not blocked by A's row", async () => {
    const w = createWorld();
    const period = {
      staff_id: S1,
      period_start: '2026-03-02',
      period_end: '2026-03-03',
    };
    await w.helper.prepareTimesheet(actor(ADMIN), {
      ...period,
      intent_id: intent(),
    });
    transfer(w, S1, O2);

    const second = await w.helper.prepareTimesheet(actor(ADMIN_X), {
      ...period,
      intent_id: intent(),
    });
    expect(second.id).toEqual(expect.any(String));
    expect(w.rows('timesheets')).toHaveLength(2);
    // within the new school the period is still taken
    await refused(
      () =>
        w.helper.prepareTimesheet(actor(ADMIN_X), {
          ...period,
          intent_id: intent(),
        }),
      409,
      WL_CODES.TIMESHEET_EXISTS,
    );
  });
});
