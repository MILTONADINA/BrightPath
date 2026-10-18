import { randomUUID } from 'node:crypto';
import { NotFoundException } from '@nestjs/common';
import * as D from './dto/work-and-leave.dto';
import {
  ADMIN,
  ADMIN_X,
  HOD,
  O1,
  O2,
  S1,
  T,
  U1,
  actor,
  createWorld,
  intent,
  refused,
  type World,
} from '../../test/support/work-and-leave-memory-db';

/**
 * Round-1 pre-merge findings. History rows keep the leaf they were written
 * under, but their unique keys and the database ledger guard are per
 * (tenant, staff): after a transfer the new leaf must still see and extend the
 * employee's history, and an out-of-leaf lookup must be answered exactly like
 * a missing one.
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

describe('a transferred employee keeps their history', () => {
  it('extends the employment terms from the version written under the old leaf', async () => {
    const w = createWorld();
    await w.helper.createTermVersion(actor(ADMIN), S1, {
      expected_version: 0,
      effective_from: '2026-01-01',
      reason: 'Hire',
      intent_id: intent(),
    });
    transfer(w, S1, O2);

    const next = await w.helper.createTermVersion(actor(ADMIN_X), S1, {
      expected_version: 1,
      effective_from: '2026-06-01',
      reason: 'Transfer',
      intent_id: intent(),
    });

    expect(next).toMatchObject({ version: 2 });
    const page = await w.helper.listTermVersions(actor(ADMIN_X), S1, {});
    expect(page.data.map((r) => r.version)).toEqual([2, 1]);
    expect(
      w.rows('employment_term_versions').find((r) => r.version === 1),
    ).toMatchObject({ organization_id: O1, effective_to: expect.anything() });
  });

  it('extends the work schedule from the version written under the old leaf', async () => {
    const w = createWorld();
    const shifts = [{ weekday: 1, starts_at: '08:00', ends_at: '16:00' }];
    await w.helper.draftSchedule(actor(ADMIN), {
      staff_id: S1,
      expected_version: 0,
      effective_from: '2026-03-02',
      shifts,
      intent_id: intent(),
    });
    transfer(w, S1, O2);

    const next = await w.helper.draftSchedule(actor(ADMIN_X), {
      staff_id: S1,
      expected_version: 1,
      effective_from: '2026-09-07',
      shifts,
      intent_id: intent(),
    });

    expect(next).toMatchObject({ version: 2 });
  });

  it('keeps the leave earned under the old leaf spendable after the transfer', async () => {
    const w = createWorld();
    await w.balance.postEntry(T, S1, ADMIN, {
      leave_type: 'annual',
      entry_type: 'ADJUSTMENT',
      days: '21',
      effective_on: '2026-02-01',
      reason: 'grant',
      intent_id: intent(),
    });
    transfer(w, S1, O2);

    await expect(
      w.leaveService.getBalance(actor(ADMIN_X), S1),
    ).resolves.toEqual([expect.objectContaining({ remaining_days: '21.00' })]);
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
  it('returns the version stored under the old leaf instead of failing', async () => {
    const w = createWorld();
    const dto = {
      staff_id: S1,
      period_start: '2026-03-02',
      period_end: '2026-03-03',
      intent_id: intent(),
    };
    const first = await w.helper.prepareTimesheet(actor(ADMIN), dto);
    transfer(w, S1, O2);

    await expect(
      w.helper.prepareTimesheet(actor(ADMIN_X), dto),
    ).resolves.toMatchObject({ id: first.id, replayed: true });
  });
});
