import { ForbiddenException } from '@nestjs/common';
import { AttendanceRecordsService } from './attendance-records.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ATTENDANCE_APPROVER_ROLES,
  ATTENDANCE_WRITE_ROLES,
} from './attendance-access';

// INV-AUTHZ-037: approving a register is a school-leadership act. These tests
// go through the public service only, so they describe behaviour, not helpers.
jest.mock('./attendance-record-authz.helper', () => ({
  assertAttendanceRecordUpdatable: jest.fn().mockResolvedValue(undefined),
  assertAttendanceRecordMutable: jest.fn().mockResolvedValue(undefined),
  // FR-016: the mutability gate returns the register's school leaf, which is
  // its class's school here.
  resolveUpdatableAttendanceRecordLeaf: jest.fn(
    async (db: { classes: { findFirst: () => Promise<any> } }) =>
      (await db.classes.findFirst()).organization_id,
  ),
  resolveMutableAttendanceRecordLeaf: jest.fn(
    async (db: { classes: { findFirst: () => Promise<any> } }) =>
      (await db.classes.findFirst()).organization_id,
  ),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const RECORD = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SCHOOL_B = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const ALL_AT_A = [
  'admin',
  'school_admin',
  'principal',
  'teacher',
  'class_teacher',
  'hod',
].map((role) => ({ role, organization_id: SCHOOL_A }));

function makeRegister(
  status = 'draft',
  scope: {
    classSchool?: string;
    actorRows?: { role: string; organization_id: string | null }[];
  } = {},
) {
  const row = {
    id: RECORD,
    tenant_id: TENANT,
    status,
    notes: null as string | null,
  };
  const prisma = {
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    attendance_records: {
      updateMany: jest.fn(async ({ where, data }: any) => {
        if (
          where.id !== row.id ||
          where.tenant_id !== row.tenant_id ||
          where.organization_id !== (scope.classSchool ?? SCHOOL_A)
        ) {
          return { count: 0 };
        }
        if (
          where.status?.not !== undefined &&
          row.status === where.status.not
        ) {
          return { count: 0 };
        }
        Object.assign(row, data);
        return { count: 1 };
      }),
      findFirst: jest.fn(async () => ({
        ...row,
        class_id: 'class-1',
        classes: null,
        attendance_entries: [],
      })),
    },
    classes: {
      findFirst: jest.fn(async () => ({
        organization_id: scope.classSchool ?? SCHOOL_A,
      })),
    },
    user_roles: { findMany: jest.fn(async () => scope.actorRows ?? ALL_AT_A) },
  };
  return { prisma, row };
}

describe('F1 (INV-AUTHZ-037): PATCH may set status approved only for an approver', () => {
  it.each([['teacher'], ['class_teacher'], ['hod']])(
    'role %s approving a draft register is refused 403 and nothing is written',
    async (role) => {
      const { prisma, row } = makeRegister('draft');
      const svc = new AttendanceRecordsService(
        prisma as unknown as PrismaService,
      );
      await expect(
        svc.updateRecord(RECORD, { status: 'approved' }, TENANT, 'user-1', [
          role,
        ]),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.attendance_records.updateMany).not.toHaveBeenCalled();
      expect(row.status).toBe('draft');
    },
  );

  it.each([['admin'], ['school_admin'], ['principal']])(
    'approver role %s may approve a draft register',
    async (role) => {
      const { prisma, row } = makeRegister('draft');
      const svc = new AttendanceRecordsService(
        prisma as unknown as PrismaService,
      );
      await svc.updateRecord(RECORD, { status: 'approved' }, TENANT, 'user-1', [
        role,
      ]);
      expect(row.status).toBe('approved');
    },
  );

  it('a teacher may still edit notes and move a register between draft and submitted', async () => {
    const { prisma, row } = makeRegister('draft');
    const svc = new AttendanceRecordsService(
      prisma as unknown as PrismaService,
    );
    await svc.updateRecord(
      RECORD,
      { notes: 'checked', status: 'submitted' },
      TENANT,
      'user-1',
      ['teacher'],
    );
    expect(row).toMatchObject({ status: 'submitted', notes: 'checked' });
  });
});

describe('INV-AUTHZ-037 approver roles reach the write routes', () => {
  it('every approver role is also an attendance write role', () => {
    // PATCH and the sync push are gated by ATTENDANCE_WRITE_ROLES, so an
    // approver outside that set could never approve (detector #361 run 3, D1-1).
    const outside = ATTENDANCE_APPROVER_ROLES.filter(
      (role) => !ATTENDANCE_WRITE_ROLES.includes(role),
    );
    expect(outside).toEqual([]);
  });
});

describe('INV-AUTHZ-037 PATCH approval is scoped to the register school', () => {
  it('principal@school-A plus teacher@school-B cannot approve a school-B register', async () => {
    const { prisma, row } = makeRegister('draft', {
      classSchool: SCHOOL_B,
      actorRows: [
        { role: 'principal', organization_id: SCHOOL_A },
        { role: 'teacher', organization_id: SCHOOL_B },
      ],
    });
    const svc = new AttendanceRecordsService(
      prisma as unknown as PrismaService,
    );
    await expect(
      svc.updateRecord(RECORD, { status: 'approved' }, TENANT, 'user-1', [
        'principal',
        'teacher',
      ]),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.attendance_records.updateMany).not.toHaveBeenCalled();
    expect(row.status).toBe('draft');
  });

  it('a tenant-wide principal (no school on the role row) may approve any school register', async () => {
    const { prisma, row } = makeRegister('draft', {
      classSchool: SCHOOL_B,
      actorRows: [{ role: 'principal', organization_id: null }],
    });
    const svc = new AttendanceRecordsService(
      prisma as unknown as PrismaService,
    );
    await svc.updateRecord(RECORD, { status: 'approved' }, TENANT, 'user-1', [
      'principal',
    ]);
    expect(row.status).toBe('approved');
  });
});
