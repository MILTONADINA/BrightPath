import type { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  batch,
  database,
  scope,
  session,
} from './tertiary-attendance-prisma-components.spec-helper';
import { PrismaTertiaryAttendanceHistory } from './tertiary-attendance-prisma-history.helper';
import { PrismaTertiaryAttendanceNfc } from './tertiary-attendance-prisma-nfc.helper';
import { PrismaTertiaryAttendancePublication } from './tertiary-attendance-prisma-publication.helper';

/**
 * features/feature-85, "Assigned-lecturer binding inside the write". The database
 * is a double: each case answers the locked lecturer read and asserts that the
 * refusal comes from inside the transaction, before anything is written.
 */
const REFUSED = { code: ErrorCode.TERTIARY_ATTENDANCE_CAPABILITY_REQUIRED };
const CALLER = 'actor-1';
const MINE = '77777777-7777-4777-8777-777777777777';
const THEIRS = '7a7a7a7a-7777-4777-8777-777777777777';

const next = {
  sessionId: 'session-1',
  version: 2,
  state: 'corrected' as const,
  supersedesVersion: 1,
  changedBy: CALLER,
  reason: 'Correct the session',
  changedAtIso: '2027-02-01T10:00:00.000Z',
};

const stored = batch.sessions[0] as { version: object };

const sqlOf = (mock: jest.Mock): string[] =>
  mock.mock.calls.map(([query]) => (query as Prisma.Sql).sql);

describe('assignment recheck inside the correction write', () => {
  it('an assignment ended after the service check: nothing is written', async () => {
    const tx = {
      $executeRaw: jest.fn().mockResolvedValue(0),
      $queryRaw: jest.fn().mockResolvedValue([]),
      course_sessions: {
        findFirst: jest.fn().mockResolvedValue({ id: 'session-1' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      course_session_versions: {
        findMany: jest.fn(),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      audit_logs: { create: jest.fn() },
    };
    const db = { ...tx, $transaction: jest.fn(async (run) => run(tx)) };
    const store = new PrismaTertiaryAttendanceHistory(db as never);

    await expect(
      store.appendSessionVersion(scope, 'session-1', next, 1),
    ).rejects.toMatchObject(REFUSED);
    expect(sqlOf(tx.$queryRaw)[0]).toContain('FOR SHARE OF a, st');
    expect(tx.course_sessions.updateMany).not.toHaveBeenCalled();
    expect(tx.course_session_versions.create).not.toHaveBeenCalled();
  });
});

describe('assignment recheck inside the NFC batch write', () => {
  it('an assignment ended after the service check: no batch and no receipt', async () => {
    const db = database();
    const raw = jest.fn((query: Prisma.Sql) =>
      Promise.resolve(
        query.sql.includes('tertiary_lecturer_assignments')
          ? []
          : [{ id: 'row' }],
      ),
    );
    jest.mocked(db.$queryRaw).mockImplementation(raw as never);
    const receipt = jest.spyOn(db.course_attendance_receipts, 'findFirst');
    const stored = jest.spyOn(db.attendance_nfc_batches, 'create');

    await expect(
      new PrismaTertiaryAttendanceNfc(db).appendNfcBatch(
        scope,
        'reader-1',
        {
          readerId: 'reader-1',
          tenantId: scope.tenantId,
          schoolId: scope.organizationId,
          sessionId: session.id,
          tamperEvident: true,
          signals: [],
        },
        { intentId: 'n1', idempotencyKey: 'key-00001', submittedBy: CALLER },
      ),
    ).rejects.toMatchObject(REFUSED);
    expect(sqlOf(raw).join('\n')).toContain('FOR SHARE OF a, st');
    expect(receipt).not.toHaveBeenCalled();
    expect(stored).not.toHaveBeenCalled();
  });
});

const draft = (staffAssignmentId: string) => ({
  sessionKind: 'lecture',
  startsAtIso: '2027-02-01T08:00:00.000Z',
  endsAtIso: '2027-02-01T10:00:00.000Z',
  timezone: 'Africa/Nairobi',
  calendarVersion: 'cal-1',
  staffAssignmentId,
  version: stored.version,
});

/**
 * The caller holds MINE. `current` lists the assignments still open, with their
 * user; an ended assignment is absent from it.
 */
function publication(
  current: { id: string; user_id: string }[],
  liveAssignment: string,
) {
  const db = database();
  jest.mocked(db.$queryRaw).mockImplementation(((query: Prisma.Sql) => {
    if (query.sql.includes('course_session_batches'))
      return Promise.resolve([{ offering_id: 'offering-1' }]);
    return Promise.resolve(
      current.filter(
        (row) =>
          query.values.includes(row.id) &&
          (!query.sql.includes('st.user_id =') ||
            query.values.includes(row.user_id)),
      ),
    );
  }) as never);
  const live = {
    batchId: 'live-batch',
    version: 1,
    status: 'published',
    deliveryByRecipient: {},
  };
  jest
    .spyOn(db.course_session_batches, 'findFirst')
    .mockImplementation(((args: { where: { id?: string } }) =>
      Promise.resolve(
        args.where.id
          ? {
              id: 'batch-2',
              offering_id: 'offering-1',
              period_id: 'period-1',
              publication_version: null,
              sessions: [draft(MINE)],
            }
          : {
              id: 'live-batch',
              publication_version: 1,
              publication_data: [live],
              sessions: [draft(liveAssignment)],
            },
      )) as never);
  jest
    .spyOn(db.course_attendance_receipts, 'findFirst')
    .mockResolvedValue(null);
  const written = jest.spyOn(db.course_session_batches, 'updateMany');
  const commit = () =>
    new PrismaTertiaryAttendancePublication(db).commitPublication(
      scope,
      'batch-2',
      {
        idempotencyKey: 'key-00001',
        intentId: 'i1',
        payloadDigest: 'd',
        publisherId: CALLER,
        versions: [],
        expectedLiveVersion: 1,
      },
    );
  return { db, commit, written };
}

describe('assignment recheck inside the publication write', () => {
  it('an assignment ended after the service check: refused before the receipt is read', async () => {
    const p = publication([], MINE);
    const receipt = jest.spyOn(p.db.course_attendance_receipts, 'findFirst');
    await expect(p.commit()).rejects.toMatchObject(REFUSED);
    expect(receipt).not.toHaveBeenCalled();
    expect(p.written).not.toHaveBeenCalled();
  });

  it("superseding another lecturer's live sessions is refused", async () => {
    const p = publication(
      [
        { id: MINE, user_id: CALLER },
        { id: THEIRS, user_id: 'actor-2' },
      ],
      THEIRS,
    );
    await expect(p.commit()).rejects.toMatchObject(REFUSED);
    expect(p.written).not.toHaveBeenCalled();
  });

  it('an ended assignment in the live publication does not block its replacement (control)', async () => {
    const p = publication([{ id: MINE, user_id: CALLER }], THEIRS);
    // Passes both refusals and stops at the next check the double fails.
    await expect(p.commit()).rejects.not.toMatchObject(REFUSED);
  });
});
