import { SyncUpsertService } from './sync-upsert.service';
import { ErrorCode } from '../common/errors/error-codes';

jest.mock('../attendance/attendance-class-ownership.helper', () => ({
  assertCanMarkClass: jest.fn().mockResolvedValue(undefined),
  resolveAuthorizedAttendanceClassOrganization: jest.fn(
    async (db: {
      classes: { findFirst: () => Promise<{ organization_id: string }> };
    }) => (await db.classes.findFirst()).organization_id,
  ),
}));

const SCHOOL = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ID = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
const CLASS = 'b1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
const STUDENT = 'c1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
const TENANT = 'tenant-1';
const PAST = '2026-06-01T00:00:00.000Z';

function build(registerStatus: string) {
  const row = {
    id: ID,
    tenant_id: TENANT,
    class_id: CLASS,
    organization_id: SCHOOL,
    date: new Date('2026-06-02T00:00:00.000Z'),
    status: registerStatus,
    notes: null,
    updated_at: new Date(PAST),
  };
  const tx = {
    // The future-date bound reads the school's own calendar in the transaction.
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    attendance_records: {
      findFirst: jest.fn(() =>
        Promise.resolve({
          ...row,
          attendance_entries: [
            {
              student_id: STUDENT,
              status: 'present',
              notes: null,
              updated_at: new Date(PAST),
            },
          ],
        }),
      ),
      updateManyAndReturn: jest.fn(() => Promise.resolve([{ ...row }])),
    },
    attendance_entries: {
      findMany: jest.fn(() =>
        Promise.resolve([{ id: 'e-1', student_id: STUDENT }]),
      ),
      createMany: jest.fn(() => Promise.resolve({ count: 0 })),
      update: jest.fn(() => Promise.resolve({})),
    },
    students: {
      findMany: jest.fn(({ where }: { where: { id: { in: string[] } } }) =>
        Promise.resolve(where.id.in.map((id) => ({ id }))),
      ),
    },
    student_enrollments: {
      findMany: jest.fn(
        ({ where }: { where: { student_id: { in: string[] } } }) =>
          Promise.resolve(
            where.student_id.in.map((id) => ({ student_id: id })),
          ),
      ),
    },
  };
  const prisma = {
    tenant_lifecycle_transitions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $transaction: jest.fn((cb: (c: unknown) => unknown) => cb(tx)),
    classes: {
      findFirst: jest.fn(() =>
        Promise.resolve({ id: CLASS, organization_id: SCHOOL }),
      ),
    },
    user_roles: {
      findMany: jest.fn(() =>
        Promise.resolve([{ role: 'teacher', organization_id: SCHOOL }]),
      ),
    },
  };
  const svc = new SyncUpsertService(
    prisma as never,
    { log: jest.fn() } as never,
  );
  return { svc, tx };
}

const push = (svc: SyncUpsertService, status: string) =>
  svc.upsert(
    'attendance_records',
    {
      id: ID,
      class_id: CLASS,
      date: '2026-06-02',
      status: 'submitted',
      _base_updated_at: PAST,
      entries: [{ student_id: STUDENT, status }],
    },
    'user-1',
    TENANT,
    ['teacher'],
  );

/**
 * attendance-9, offline path: an offline replay carries no correction reason, so
 * it cannot overwrite an existing mark on a committed register; it surfaces as
 * a sync conflict and leaves the mark untouched.
 */
describe('attendance-9: offline replay of a changed mark', () => {
  it('conflicts on a completed register and writes no entry', async () => {
    const { svc, tx } = build('completed');
    await expect(push(svc, 'absent')).rejects.toMatchObject({
      code: ErrorCode.SYNC_CONFLICT,
    });
    expect(tx.attendance_entries.update).not.toHaveBeenCalled();
    expect(tx.attendance_entries.createMany).not.toHaveBeenCalled();
  });

  it('still overwrites in place on a draft register', async () => {
    const { svc, tx } = build('draft');
    await push(svc, 'absent');
    expect(tx.attendance_entries.update).toHaveBeenCalledTimes(1);
  });

  it('an unchanged mark on a completed register is not a correction', async () => {
    const { svc, tx } = build('completed');
    await push(svc, 'present');
    expect(tx.attendance_entries.update).toHaveBeenCalledTimes(1);
  });
});
