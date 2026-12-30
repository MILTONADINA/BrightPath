import { AuditService } from '../audit/audit.service';
import { ErrorCode } from '../common/errors/error-codes';
import { timestampMatchesVersion } from '../common/timestamp-version';
import { PrismaService } from '../prisma/prisma.service';
import { SyncPushAttendanceDto } from './dto/sync-push-attendance.dto';
import { upsertAttendance } from './sync-upsert.runners';
import {
  capturingTeacher,
  ORGANIZATION_1_TEACHER_CAPTURE,
} from '../attendance/attendance-capture-grant.spec-helper';

/**
 * FR-014 (BP-OFFLINE-SEND-001): kill-point matrix for an offline attendance
 * log. The durable store survives the simulated process death; each
 * transaction works on a copy that is published only on commit, so a process
 * killed before commit leaves nothing and a commit whose acknowledgement is
 * lost leaves exactly one record for the client to reconcile by version.
 */
describe('FR-014 offline attendance kill-point matrix', () => {
  const TENANT = '11111111-1111-4111-8111-111111111111';
  const USER = '22222222-2222-4222-8222-222222222222';
  const CLASS = '33333333-3333-4333-8333-333333333333';
  const RECORD = '44444444-4444-4444-8444-444444444444';
  const STUDENT = '55555555-5555-4555-8555-555555555555';
  const STUDENT_2 = '77777777-7777-4777-8777-777777777777';
  const DATE = '2026-08-24';

  type Entry = {
    id: string;
    attendance_record_id: string;
    student_id: string;
    tenant_id: string;
    status: string;
    notes: string | null;
    updated_at: Date;
  };
  type Row = {
    id: string;
    tenant_id: string;
    class_id: string;
    date: Date;
    status: string;
    notes: string | null;
    updated_at: Date;
  };
  type Store = { record: Row | null; entries: Entry[] };
  type Mode = { killBeforeCommit?: boolean; loseAckAfterCommit?: boolean };

  function intent(overrides: Partial<SyncPushAttendanceDto> = {}) {
    return {
      id: RECORD,
      class_id: CLASS,
      date: DATE,
      status: 'submitted',
      entries: [{ student_id: STUDENT, status: 'absent' }],
      ...overrides,
    } as SyncPushAttendanceDto;
  }

  /** A device connection to the shared durable store, in one process run. */
  function connect(store: { committed: Store }, mode: Mode = {}) {
    let working: Store = store.committed;

    const tx = {
      ...capturingTeacher(ORGANIZATION_1_TEACHER_CAPTURE),
      attendance_records: {
        findFirst: jest.fn(async ({ where, include }: any) => {
          const r = working.record;
          if (!r) return null;
          if (where.id && where.id !== r.id) return null;
          if (where.tenant_id !== r.tenant_id) return null;
          if (where.class_id && where.class_id !== r.class_id) return null;
          if (where.date && where.date.getTime() !== r.date.getTime()) {
            return null;
          }
          const row = { ...r };
          return include
            ? {
                ...row,
                attendance_entries: working.entries.map((e) => ({ ...e })),
              }
            : row;
        }),
        create: jest.fn(async ({ data }: any) => {
          if (working.record) throw new Error('duplicate attendance record');
          working.record = { ...data, updated_at: new Date(data.updated_at) };
          return { ...working.record };
        }),
        updateManyAndReturn: jest.fn(async ({ where, data }: any) => {
          const r = working.record;
          if (!r) return [];
          const matches =
            where.id === r.id &&
            where.tenant_id === r.tenant_id &&
            where.class_id === r.class_id &&
            where.date.getTime() === r.date.getTime() &&
            (where.updated_at === undefined ||
              timestampMatchesVersion(r.updated_at, where.updated_at)) &&
            (where.status?.not === undefined || r.status !== where.status.not);
          if (!matches) return [];
          Object.assign(r, data);
          return [{ ...r }];
        }),
      },
      attendance_entries: {
        findMany: jest.fn(async ({ where }: any) =>
          working.entries
            .filter(
              (e) =>
                e.attendance_record_id === where.attendance_record_id &&
                e.tenant_id === where.tenant_id &&
                where.student_id.in.includes(e.student_id),
            )
            .map((e) => ({ id: e.id, student_id: e.student_id })),
        ),
        update: jest.fn(async ({ where, data }: any) => {
          const e = working.entries.find((x) => x.id === where.id);
          if (!e) throw new Error('entry not found');
          Object.assign(e, data);
          return { ...e };
        }),
        createMany: jest.fn(async ({ data }: any) => {
          for (const row of data) {
            working.entries.push({
              id: `entry-${working.entries.length + 1}`,
              notes: null,
              updated_at: new Date(),
              ...row,
            });
          }
          return { count: data.length };
        }),
      },
      students: {
        findMany: jest.fn(async ({ where }: any) =>
          [STUDENT, STUDENT_2]
            .filter((id) => where.id.in.includes(id))
            .map((id) => ({ id })),
        ),
      },
      student_enrollments: {
        findMany: jest.fn(async ({ where }: any) =>
          where.student_id.in.map((student_id: string) => ({ student_id })),
        ),
      },
    };

    const prisma = {
      ...capturingTeacher(ORGANIZATION_1_TEACHER_CAPTURE),
      ...tx,
      classes: {
        findFirst: jest.fn(async () => ({
          id: CLASS,
          class_teacher_id: null,
          organization_id: 'organization-1',
        })),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      $transaction: jest.fn(async (callback: (c: typeof tx) => unknown) => {
        working = structuredClone(store.committed);
        const out = await callback(tx);
        if (mode.killBeforeCommit) {
          throw new Error('process killed before local commit');
        }
        store.committed = working;
        if (mode.loseAckAfterCommit) {
          throw new Error('acknowledgement lost after commit');
        }
        return out;
      }),
    } as unknown as PrismaService;

    const audit = { log: jest.fn() } as unknown as AuditService;
    return (body: SyncPushAttendanceDto) =>
      upsertAttendance(prisma, audit, body, USER, TENANT, ['admin']);
  }

  const emptyStore = (): { committed: Store } => ({
    committed: { record: null, entries: [] },
  });

  it('FR-014 kill before local commit leaves no record; the retry creates exactly one', async () => {
    const store = emptyStore();

    await expect(
      connect(store, { killBeforeCommit: true })(intent()),
    ).rejects.toThrow('killed before local commit');
    expect(store.committed.record).toBeNull();
    expect(store.committed.entries).toHaveLength(0);

    const result = await connect(store)(intent());
    expect(result).toMatchObject({ success: true, created: true });
    expect(store.committed.entries).toHaveLength(1);
  });

  it('FR-014 lost ack after commit: same-intent retry is an explicit conflict, one record', async () => {
    const store = emptyStore();

    await expect(
      connect(store, { loseAckAfterCommit: true })(intent()),
    ).rejects.toThrow('acknowledgement lost');
    expect(store.committed.record).toMatchObject({
      id: RECORD,
      status: 'submitted',
    });
    expect(store.committed.entries).toHaveLength(1);

    // The device never saw the server version, so it replays without a base.
    await expect(connect(store)(intent())).rejects.toMatchObject({
      code: ErrorCode.SYNC_CONFLICT,
      details: { server_record: expect.objectContaining({ id: RECORD }) },
    });
    expect(store.committed.entries).toHaveLength(1);
  });

  it('FR-014 duplicate replay carrying the stale base version is a conflict, not a second write', async () => {
    const store = emptyStore();
    // attendance-9: a mark is overwritten in place only before commit, so the
    // register under edit is a draft; after commit the same edit is a correction.
    await connect(store)(intent({ status: 'draft' }));
    const serverVersion = store.committed.record!.updated_at.toISOString();

    // Accepted once against the current version.
    await connect(store)(
      intent({
        status: 'draft',
        _base_updated_at: serverVersion,
        entries: [{ student_id: STUDENT, status: 'late' }],
      }),
    );
    const afterFirst = structuredClone(store.committed);

    // Duplicate of the same gesture still carries the now-stale base.
    await expect(
      connect(store)(
        intent({
          status: 'draft',
          _base_updated_at: serverVersion,
          entries: [{ student_id: STUDENT, status: 'late' }],
        }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_CONFLICT });
    expect(store.committed).toEqual(afterFirst);
    expect(store.committed.entries).toHaveLength(1);
  });

  it('FR-014 out-of-order replay of an older base version is refused, not applied', async () => {
    const store = emptyStore();
    await connect(store)(intent());
    const older = new Date(
      store.committed.record!.updated_at.getTime() - 60_000,
    ).toISOString();

    await expect(
      connect(store)(
        intent({
          _base_updated_at: older,
          entries: [{ student_id: STUDENT_2, status: 'present' }],
        }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_CONFLICT });
    expect(store.committed.entries.map((e) => e.student_id)).toEqual([STUDENT]);
  });
});
