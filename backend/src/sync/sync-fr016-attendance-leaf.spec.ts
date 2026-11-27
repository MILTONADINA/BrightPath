import { ForbiddenException } from '@nestjs/common';
import { SyncUpsertService } from './sync-upsert.service';
import { ATTENDANCE_LEAF_MISMATCH } from '../attendance/attendance-leaf-scope.helper';

// Class authorization is not under test: the mark gate only reports the
// class's own school leaf (FR-016), read from the classes double below.
jest.mock('../attendance/attendance-class-ownership.helper', () => ({
  assertCanMarkClass: jest.fn().mockResolvedValue(undefined),
  resolveAuthorizedAttendanceClassOrganization: jest.fn(
    async (db: {
      classes: { findFirst: () => Promise<{ organization_id: string }> };
    }) => (await db.classes.findFirst()).organization_id,
  ),
}));

const TENANT = 'tenant-1';
const USER = 'teacher-a';
const RECORD = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
const CLASS = 'b1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
const STUDENT = 'c1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SCHOOL_B = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const BASE = '2026-06-01T00:00:00.000Z';

/**
 * One tenant, two schools. The class belongs to school A, but the EXISTING
 * register the push resolves to is stamped with sibling school B. Every write
 * method is a spy so the test can prove nothing was written.
 */
function foreignRegisterDb() {
  const register = {
    id: RECORD,
    tenant_id: TENANT,
    organization_id: SCHOOL_B,
    class_id: CLASS,
    date: new Date('2026-06-02T00:00:00.000Z'),
    status: 'draft',
    notes: null,
    updated_at: new Date(BASE),
    attendance_entries: [],
  };
  const tx = {
    attendance_records: {
      findFirst: jest.fn(async () => ({ ...register })),
      create: jest.fn(),
      updateManyAndReturn: jest.fn(async () => [{ ...register }]),
    },
    attendance_entries: {
      findMany: jest.fn(async () => []),
      createMany: jest.fn(async () => ({ count: 1 })),
      update: jest.fn(),
    },
    students: {
      findMany: jest.fn(async () => [{ id: STUDENT }]),
    },
    student_enrollments: {
      findMany: jest.fn(async () => [{ student_id: STUDENT }]),
    },
  };
  const prisma = {
    tenant_lifecycle_transitions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $transaction: jest.fn(async (cb: (c: unknown) => unknown) => cb(tx)),
    classes: {
      findFirst: jest.fn(async () => ({
        id: CLASS,
        organization_id: SCHOOL_A,
      })),
    },
    user_roles: {
      findMany: jest.fn(async () => [
        { role: 'teacher', organization_id: SCHOOL_A },
      ]),
    },
  };
  const audit = { log: jest.fn() };
  return {
    tx,
    audit,
    svc: new SyncUpsertService(prisma as never, audit as never),
  };
}

describe('INV-TENANCY-001 FR-016 sync upsert of an existing attendance register', () => {
  it('INV-TENANCY-001 FR-016: an existing register stamped with another school is refused (ForbiddenException, ATTENDANCE_LEAF_MISMATCH) and nothing is written', async () => {
    const { tx, audit, svc } = foreignRegisterDb();
    await expect(
      svc.upsert(
        'attendance_records',
        {
          id: RECORD,
          class_id: CLASS,
          date: '2026-06-02',
          status: 'submitted',
          notes: 'hijack',
          _base_updated_at: BASE,
          entries: [{ student_id: STUDENT, status: 'present' }],
        },
        USER,
        TENANT,
        ['teacher'],
      ),
    ).rejects.toThrow(new ForbiddenException(ATTENDANCE_LEAF_MISMATCH));
    expect(tx.attendance_records.updateManyAndReturn).not.toHaveBeenCalled();
    expect(tx.attendance_records.create).not.toHaveBeenCalled();
    expect(tx.attendance_entries.createMany).not.toHaveBeenCalled();
    expect(tx.attendance_entries.update).not.toHaveBeenCalled();
    expect(audit.log).not.toHaveBeenCalled();
  });
});
