import { Logger } from '@nestjs/common';
import { AttendanceRecordsService } from './attendance-records.service';
import { AttendanceBulkService } from './attendance-bulk.service';
import { AttendanceSessionsService } from './attendance-sessions.service';
import { AttendanceService } from './attendance.service';
import { AttendanceController } from './attendance.controller';
import { SyncDeleteAuthzService } from '../sync/sync-delete-authz.service';
import {
  CaptureGrantHolder,
  captureGrantStore,
} from './attendance-capture-grant.spec-helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

/**
 * F-5 of docs/evidence/verify-attendance-sync-authority-20261128.md: a caller
 * who HOLDS BP-ATTENDANCE-CAPTURE-001 in the school but is not assigned to
 * the class got 403 "You can only mark attendance for a class you are
 * assigned to" for an existing register and 404 RESOURCE.NOT_FOUND for a
 * missing one, on DELETE /attendance/records/:id and the sync delete (the
 * same helper, resolveMutableAttendanceRecordLeaf). That told existing ids
 * from missing ones.
 *
 *   features/feature-01-academic-publication.md (Data Ownership, Cross-scope
 *   access): "Wrong tenant, wrong leaf, unknown id and unauthorized resource
 *   answer an identical not-found/denied body (INV-AUTHZ-025)."
 *
 * Now every register the caller may not mutate (missing, unassigned class,
 * sibling school) gets the one refusal a caller with no grant gets, byte for
 * byte, and the denial log line is the same capability-only line.
 */
const T = 'tenant-A';
const USER = 'u-grant-holder';
const REGISTER = 'd0000000-0000-4000-8000-000000000001';
const SIBLING_REGISTER = 'd0000000-0000-4000-8000-000000000002';
const CLASS = 'c0000000-0000-4000-8000-0000000000a1';
const SIBLING_CLASS = 'c0000000-0000-4000-8000-0000000000b1';
const MISSING = 'f0000000-0000-4000-8000-00000000ffff';

type Where = Record<string, unknown>;

const REGISTERS: Record<string, Record<string, unknown>> = {
  [REGISTER]: {
    id: REGISTER,
    tenant_id: T,
    class_id: CLASS,
    organization_id: 'org-A',
    date: new Date('2026-08-14T00:00:00.000Z'),
    status: 'draft',
  },
  [SIBLING_REGISTER]: {
    id: SIBLING_REGISTER,
    tenant_id: T,
    class_id: SIBLING_CLASS,
    organization_id: 'org-B',
    date: new Date('2026-08-14T00:00:00.000Z'),
    status: 'draft',
  },
};
const CLASSES: Record<string, Record<string, unknown>> = {
  [CLASS]: { id: CLASS, organization_id: 'org-A', class_teacher_id: null },
  [SIBLING_CLASS]: {
    id: SIBLING_CLASS,
    organization_id: 'org-B',
    class_teacher_id: null,
  },
};

function world(grants: CaptureGrantHolder[], assigned: boolean) {
  const writes = jest.fn().mockResolvedValue({ count: 1 });
  const prisma = staffedAt(
    {
      ...captureGrantStore(grants),
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      tenant_lifecycle_transitions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'teacher', organization_id: 'org-A' }]),
      },
      attendance_records: {
        findFirst: jest.fn(({ where }: { where: Where }) =>
          Promise.resolve(
            where.tenant_id === T
              ? (REGISTERS[String(where.id)] ?? null)
              : null,
          ),
        ),
        updateMany: writes,
        deleteMany: writes,
      },
      classes: {
        findFirst: jest.fn(({ where }: { where: Where }) =>
          Promise.resolve(
            where.tenant_id === T ? (CLASSES[String(where.id)] ?? null) : null,
          ),
        ),
      },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      class_sections: { findMany: jest.fn().mockResolvedValue([]) },
      class_subjects: {
        findFirst: jest
          .fn()
          .mockResolvedValue(assigned ? { id: 'assignment-1' } : null),
      },
      $transaction: jest.fn(),
    },
    'org-A',
    'org-B',
  );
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
    records: new AttendanceController(facade),
    syncDelete: new SyncDeleteAuthzService(prisma as never),
  };
}

const SCHOOL_A_GRANT: CaptureGrantHolder[] = [{ organizationId: 'org-A' }];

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
    return JSON.stringify({ status: e.getStatus?.(), body: e.getResponse?.() });
  }
}

type World = ReturnType<typeof world>;
const CALLS: Array<[string, (w: World, id: string) => unknown]> = [
  [
    'DELETE /attendance/records/:id',
    (w, id) => w.records.removeRecord(id, req()),
  ],
  [
    'PATCH /attendance/records/:id',
    (w, id) => w.records.updateRecord(id, { notes: 'x' } as never, req()),
  ],
  [
    'sync attendance_records.delete',
    (w, id) =>
      w.syncDelete.assertCanDelete('attendance_records', id, T, USER, [
        'teacher',
      ]),
  ],
];

let warn: jest.SpyInstance;
beforeEach(() => {
  warn = jest
    .spyOn(Logger.prototype, 'warn')
    .mockImplementation(() => undefined);
});
afterEach(() => warn.mockRestore());

describe('F-5 / INV-AUTHZ-025: a same-school capture-grant holder not assigned to the class cannot tell an existing register from a missing one', () => {
  it.each(CALLS)(
    '%s: existing (unassigned class), sibling-school and missing registers get the no-grant refusal, byte for byte; nothing is written',
    async (_route, call) => {
      const noGrant = world([], false);
      const reference = await answer(() => call(noGrant, REGISTER));
      expect(JSON.parse(reference)).toMatchObject({
        status: 403,
        body: { message: 'The capability for this operation is not granted.' },
      });
      for (const id of [REGISTER, SIBLING_REGISTER, MISSING]) {
        const w = world(SCHOOL_A_GRANT, false);
        expect(await answer(() => call(w, id))).toBe(reference);
        expect(w.writes).not.toHaveBeenCalled();
      }
    },
  );

  it('the denial is logged with the capability only, the same line as a no-grant caller', async () => {
    for (const [, call] of CALLS) {
      for (const id of [REGISTER, MISSING]) {
        await answer(() => call(world(SCHOOL_A_GRANT, false), id));
      }
    }
    const lines = warn.mock.calls.map((c) => c.map(String).join(' '));
    expect(lines.length).toBeGreaterThanOrEqual(6);
    for (const line of lines) {
      expect(line).toBe('denied capability=BP-ATTENDANCE-CAPTURE-001');
    }
  });

  it.each(CALLS)(
    'control, %s: the assigned teacher holding the grant is still admitted for the existing register',
    async (_route, call) => {
      const w = world(SCHOOL_A_GRANT, true);
      expect(await answer(() => call(w, REGISTER))).toBe('admitted');
    },
  );
});
