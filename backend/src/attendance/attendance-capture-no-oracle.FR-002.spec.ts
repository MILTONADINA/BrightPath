import { Logger } from '@nestjs/common';
import { AttendanceRecordsService } from './attendance-records.service';
import { AttendanceBulkService } from './attendance-bulk.service';
import { AttendanceSessionsService } from './attendance-sessions.service';
import { AttendanceService } from './attendance.service';
import { AttendanceWriteController } from './attendance-write.controller';
import { AttendanceSessionsController } from './attendance-sessions.controller';
import { AttendanceController } from './attendance.controller';
import { captureGrantStore } from './attendance-capture-grant.spec-helper';

/**
 * Independent verification of feature 01 FR-002 (BP-ATTENDANCE-CAPTURE-001)
 * on the legacy /attendance write routes: "Attendance capture ... are
 * separate capabilities; none implies another; a role label or rank ...
 * grants none" (feature 01 line 282), and backend/AGENTS.md: authorization
 * denials are logged "without exposing protected identifiers or payloads".
 *
 * A caller WITHOUT the capture grant must get one answer for every target,
 * whether the register, the learner, the class or the class section exists
 * or not: otherwise the refusal is an existence oracle for in-tenant ids.
 * Each case below sends the same request twice, once naming rows that exist
 * in the caller's tenant and once naming fresh ids, and compares the status
 * and the response body byte for byte. Nothing is written in either case.
 */
const T = 'tenant-A';
const USER = 'u-no-grant';
const REGISTER = 'd0000000-0000-4000-8000-000000000001';
const LEARNER = 'e0000000-0000-4000-8000-000000000001';
const CLASS = 'c0000000-0000-4000-8000-0000000000a1';
const SECTION = 'b0000000-0000-4000-8000-0000000000a1';
const MISSING = 'f0000000-0000-4000-8000-00000000ffff';
const DAY = '2026-08-14';

type Where = Record<string, unknown>;

function idIn(where: Where, id: string): boolean {
  const want = where.id;
  if (want && typeof want === 'object' && 'in' in want) {
    return (want as { in: unknown[] }).in.includes(id);
  }
  return want === id;
}

function world() {
  const register = {
    id: REGISTER,
    tenant_id: T,
    class_id: CLASS,
    organization_id: 'org-A',
    status: 'draft',
  };
  const writes = {
    records: jest.fn(),
    entries: jest.fn(),
  };
  const prisma = {
    // The caller holds no BP-ATTENDANCE-CAPTURE-001 grant anywhere.
    ...captureGrantStore([]),
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: T }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    user_roles: {
      findMany: jest.fn().mockResolvedValue([
        {
          tenant_id: T,
          user_id: USER,
          role: 'teacher',
          organization_id: 'org-A',
        },
      ]),
    },
    attendance_records: {
      findMany: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(
          where.tenant_id === T && idIn(where, REGISTER) ? [register] : [],
        ),
      ),
      findFirst: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(
          where.tenant_id === T && idIn(where, REGISTER) ? register : null,
        ),
      ),
      create: writes.records,
      updateMany: writes.records,
      deleteMany: writes.records,
    },
    attendance_entries: { upsert: writes.entries, update: writes.entries },
    students: {
      findMany: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(
          where.tenant_id === T && idIn(where, LEARNER)
            ? [{ id: LEARNER }]
            : [],
        ),
      ),
    },
    classes: {
      findFirst: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(
          where.tenant_id === T && idIn(where, CLASS)
            ? {
                id: CLASS,
                tenant_id: T,
                organization_id: 'org-A',
                class_teacher_id: null,
              }
            : null,
        ),
      ),
    },
    class_sections: {
      findFirst: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(
          where.tenant_id === T && idIn(where, SECTION)
            ? { id: SECTION, name: '7A', class_id: CLASS }
            : null,
        ),
      ),
    },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation(
    (work: (tx: unknown) => Promise<unknown>) => work(prisma),
  );
  const facade = new AttendanceService(
    new AttendanceRecordsService(prisma as never),
    new AttendanceBulkService(prisma as never),
    {} as never,
    {} as never,
    {} as never,
    new AttendanceSessionsService(prisma as never),
  );
  return {
    writes,
    direct: new AttendanceWriteController(facade),
    sessions: new AttendanceSessionsController(facade),
    records: new AttendanceController(facade),
  };
}

const req = () =>
  ({ user: { sub: USER, tenant_id: T }, userRoles: ['teacher'] }) as never;

/** The full answer a client sees: HTTP status and response body. */
async function answer(work: () => unknown): Promise<string> {
  try {
    await work();
    return 'admitted';
  } catch (error) {
    const e = error as {
      getStatus?: () => number;
      getResponse?: () => unknown;
    };
    return JSON.stringify({
      status: e.getStatus?.(),
      body: e.getResponse?.(),
    });
  }
}

let warn: jest.SpyInstance;
beforeEach(() => {
  warn = jest
    .spyOn(Logger.prototype, 'warn')
    .mockImplementation(() => undefined);
});
afterEach(() => warn.mockRestore());

/** [route, request naming existing rows, the same request naming fresh ids] */
const PROBES: Array<
  [
    string,
    (w: ReturnType<typeof world>) => unknown,
    (w: ReturnType<typeof world>) => unknown,
  ]
> = [
  [
    'POST /attendance/entries',
    (w) =>
      w.direct.upsertEntry(
        {
          attendance_record_id: REGISTER,
          student_id: LEARNER,
          status: 'present',
        } as never,
        req(),
      ),
    (w) =>
      w.direct.upsertEntry(
        {
          attendance_record_id: MISSING,
          student_id: MISSING,
          status: 'present',
        } as never,
        req(),
      ),
  ],
  [
    'POST /attendance/entries/bulk',
    (w) =>
      w.direct.bulkUpsertEntries(
        [
          {
            attendance_record_id: REGISTER,
            student_id: LEARNER,
            status: 'present',
          },
        ] as never,
        req(),
      ),
    (w) =>
      w.direct.bulkUpsertEntries(
        [
          {
            attendance_record_id: MISSING,
            student_id: MISSING,
            status: 'present',
          },
        ] as never,
        req(),
      ),
  ],
  [
    'POST /attendance/sessions',
    (w) =>
      w.sessions.createSession(req(), {
        class_section_id: SECTION,
        date: DAY,
      } as never),
    (w) =>
      w.sessions.createSession(req(), {
        class_section_id: MISSING,
        date: DAY,
      } as never),
  ],
  [
    'POST /attendance/records',
    (w) =>
      w.direct.createRecord(req(), { class_id: CLASS, date: DAY } as never),
    (w) =>
      w.direct.createRecord(req(), { class_id: MISSING, date: DAY } as never),
  ],
];

describe('FR-002 (feature 01) BP-ATTENDANCE-CAPTURE-001: a caller without the capture grant learns nothing about which ids exist', () => {
  it.each(PROBES)(
    '%s: an existing and a fresh target get the byte-identical refusal, and nothing is written',
    async (_route, existing, fresh) => {
      const a = world();
      const onExisting = await answer(() => existing(a));
      const b = world();
      const onFresh = await answer(() => fresh(b));
      expect(onExisting).not.toBe('admitted');
      expect(onFresh).toBe(onExisting);
      expect(JSON.parse(onExisting)).toMatchObject({ status: 403 });
      for (const w of [a, b]) {
        expect(w.writes.records).not.toHaveBeenCalled();
        expect(w.writes.entries).not.toHaveBeenCalled();
      }
    },
  );

  it('PATCH and DELETE /attendance/records/:id: an existing and a fresh register get the byte-identical refusal', async () => {
    for (const call of [
      (w: ReturnType<typeof world>, id: string) =>
        w.records.updateRecord(id, { notes: 'x' } as never, req()),
      (w: ReturnType<typeof world>, id: string) =>
        w.records.removeRecord(id, req()),
    ]) {
      const a = world();
      const b = world();
      const onExisting = await answer(() => call(a, REGISTER));
      expect(onExisting).not.toBe('admitted');
      expect(await answer(() => call(b, MISSING))).toBe(onExisting);
      expect(a.writes.records).not.toHaveBeenCalled();
    }
  });

  it('the denial is logged with the capability only: no principal, tenant, register, learner, class or section id', async () => {
    for (const [, existing] of PROBES) {
      await answer(() => existing(world()));
    }
    const lines = warn.mock.calls.map((c) => c.map(String).join(' '));
    expect(lines).toContain('denied capability=BP-ATTENDANCE-CAPTURE-001');
    for (const line of lines) {
      expect(line).not.toMatch(
        /u-no-grant|tenant-A|org-A|[0-9a-f]{8}-0000-4000/,
      );
    }
  });
});
