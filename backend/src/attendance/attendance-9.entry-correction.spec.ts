import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { upsertAttendanceEntriesInTransaction } from './attendance-entry-transaction.helper';
import { upsertSingleAttendanceEntryWithVersion } from './attendance-record-version.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '66666666-6666-4666-8666-666666666666';
const RECORD = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const STUDENT = '44444444-4444-4444-8444-444444444444';
const ENTRY = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const ACTOR = '99999999-9999-4999-8999-999999999999';
const VERSION = new Date('2026-08-24T07:00:00.000Z');

interface Entry {
  id: string;
  tenant_id: string;
  organization_id: string;
  attendance_record_id: string;
  student_id: string;
  status: string;
  notes: string | null;
  arrival_time: Date | null;
}

/** A stateful fake of one register + its entries; a throw rolls everything back. */
function world(registerStatus: string, priorStatus = 'present') {
  const entries: Entry[] = [
    {
      id: ENTRY,
      tenant_id: TENANT,
      organization_id: ORG,
      attendance_record_id: RECORD,
      student_id: STUDENT,
      status: priorStatus,
      notes: null,
      arrival_time: null,
    },
  ];
  const audit: Array<Record<string, unknown>> = [];
  const writes: Array<Record<string, unknown>> = [];
  const tx = {
    attendance_records: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: RECORD,
          organization_id: ORG,
          status: registerStatus,
          updated_at: VERSION,
        },
      ]),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    attendance_entries: {
      findMany: jest.fn(() => Promise.resolve(entries.map((e) => ({ ...e })))),
      findFirst: jest.fn(() =>
        Promise.resolve(entries[0] ? { ...entries[0] } : null),
      ),
      update: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        writes.push(data);
        Object.assign(entries[0], data);
        return Promise.resolve({ ...entries[0] });
      }),
      upsert: jest.fn(
        ({
          create,
          update,
        }: {
          create: Record<string, unknown>;
          update: Record<string, unknown>;
        }) => {
          writes.push(entries[0] ? update : create);
          if (entries[0]) Object.assign(entries[0], update);
          return Promise.resolve({ ...entries[0] });
        },
      ),
    },
    audit_logs: {
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        audit.push(data);
        return Promise.resolve(data);
      }),
    },
  };
  return {
    tx: tx as unknown as Prisma.TransactionClient,
    entries,
    audit,
    writes,
  };
}

const input = (extra: Record<string, unknown> = {}) =>
  ({
    tenant_id: TENANT,
    attendance_record_id: RECORD,
    student_id: STUDENT,
    status: 'absent',
    ...extra,
  }) as Prisma.attendance_entriesUncheckedCreateInput;

type Writer = (
  w: ReturnType<typeof world>,
  extra?: Record<string, unknown>,
) => Promise<unknown>;
const WRITERS: Array<[string, Writer]> = [
  [
    'single entry',
    (w, extra) =>
      upsertSingleAttendanceEntryWithVersion(w.tx, input(extra), TENANT, ACTOR),
  ],
  [
    'entry batch',
    (w, extra) =>
      upsertAttendanceEntriesInTransaction(
        w.tx,
        [input(extra)],
        TENANT,
        undefined,
        ACTOR,
      ),
  ],
];

/**
 * attendance-9: before a register is committed a mark is overwritten in place;
 * after commit a change to an existing mark is a correction with a reason that
 * keeps the prior value.
 */
describe.each(WRITERS)('attendance-9: %s', (_name, write) => {
  it('overwrites in place on a draft register: no reason, no correction fact', async () => {
    const w = world('draft');
    await write(w);
    expect(w.entries[0].status).toBe('absent');
    expect(w.audit).toHaveLength(0);
  });

  it.each(['submitted', 'completed'])(
    'refuses to change an existing mark on a %s register without a reason, leaving it untouched',
    async (status) => {
      const w = world(status);
      await expect(write(w)).rejects.toBeInstanceOf(ConflictException);
      expect(w.entries[0].status).toBe('present');
      expect(w.writes).toHaveLength(0);
      expect(w.audit).toHaveLength(0);
    },
  );

  it('with a reason, corrects the mark and keeps the prior value in the same transaction', async () => {
    const w = world('completed');
    await write(w, { correction_reason: 'Marked the wrong learner' });
    expect(w.entries[0].status).toBe('absent');
    expect(w.audit).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        user_id: ACTOR,
        school_id: ORG,
        action: 'UPDATE',
        resource_type: 'AttendanceEntry',
        resource_id: ENTRY,
        status: 'success',
        changes: expect.objectContaining({
          reason: 'Marked the wrong learner',
          attendance_record_id: RECORD,
          student_id: STUDENT,
          prior: expect.objectContaining({ status: 'present' }),
          next: expect.objectContaining({ status: 'absent' }),
        }),
      }),
    ]);
  });

  it('never sends the correction_reason field to the entries table', async () => {
    const w = world('completed');
    await write(w, { correction_reason: 'Marked the wrong learner' });
    expect(w.writes).toHaveLength(1);
    for (const data of w.writes)
      expect(data).not.toHaveProperty('correction_reason');
  });

  it('a resend of the same mark on a committed register needs no reason and writes no fact', async () => {
    const w = world('completed', 'absent');
    await write(w);
    expect(w.audit).toHaveLength(0);
  });
});
