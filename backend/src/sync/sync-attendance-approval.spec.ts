import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { SyncUpsertService } from './sync-upsert.service';
import { ErrorCode } from '../common/errors/error-codes';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { timestampMatchesVersion } from '../common/timestamp-version';

// Authorization of the class is not under test here; the sync upsert's own
// class-ownership spec covers it. INV-AUTHZ-037 governs approval below.
// The mark gate only reports the class's own school leaf (FR-016).
jest.mock('../attendance/attendance-class-ownership.helper', () => ({
  assertCanMarkClass: jest.fn().mockResolvedValue(undefined),
  resolveAuthorizedAttendanceClassOrganization: jest.fn(
    async (db: { classes: { findFirst: () => Promise<any> } }) =>
      (await db.classes.findFirst()).organization_id,
  ),
}));

const U = {
  id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  class: 'b1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  student: 'c1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  student2: 'c2b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
};
const TENANT = 'tenant-1';
const USER = 'user-1';
const PAST = '2026-06-01T00:00:00.000Z';
const TEACHER = ['teacher'];
const APPROVER = ['principal'];

type Row = {
  id: string;
  tenant_id: string;
  class_id: string;
  organization_id: string;
  date: Date;
  status: string;
  notes: string | null;
  updated_at: Date;
};

// Stateful fake of one attendance register inside the Serializable unit. The
// UPDATE honours its where clause (id, tenant, version CAS, status predicate)
// the way PostgreSQL would.
function makeTx(initial: Partial<Row> = {}) {
  const row: Row = {
    id: U.id,
    tenant_id: TENANT,
    class_id: U.class,
    organization_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    date: new Date('2026-06-02T00:00:00.000Z'),
    status: 'draft',
    notes: null,
    updated_at: new Date(PAST),
    ...initial,
  };
  const tx = {
    // The future-date bound reads the school's own calendar in the transaction.
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    attendance_records: {
      findFirst: jest.fn(async () => ({ ...row, attendance_entries: [] })),
      create: jest.fn(async ({ data }: any) => ({
        ...data,
        updated_at: new Date(),
      })),
      updateManyAndReturn: jest.fn(async ({ where, data }: any) => {
        if (
          where.id !== row.id ||
          where.tenant_id !== row.tenant_id ||
          where.organization_id !== row.organization_id ||
          !timestampMatchesVersion(row.updated_at, where.updated_at) ||
          (where.status?.not !== undefined && row.status === where.status.not)
        ) {
          return [];
        }
        Object.assign(row, data);
        return [{ ...row }];
      }),
    },
    attendance_entries: {
      findMany: jest.fn(async () => []),
      createMany: jest.fn(async () => ({ count: 0 })),
      update: jest.fn(async () => ({})),
    },
    students: {
      findMany: jest.fn(async ({ where }: any) =>
        where.id.in.map((id: string) => ({ id })),
      ),
    },
    student_enrollments: {
      findMany: jest.fn(async ({ where }: any) =>
        where.student_id.in.map((id: string) => ({ student_id: id })),
      ),
    },
  };
  return { tx, row };
}

const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SCHOOL_B = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
type RoleRow = { role: string; organization_id: string | null };
const ALL_AT_A: RoleRow[] = [
  'admin',
  'school_admin',
  'principal',
  'teacher',
  'class_teacher',
  'hod',
].map((role) => ({ role, organization_id: SCHOOL_A }));

function makeService(
  tx: unknown,
  scope: { classSchool?: string; actorRows?: RoleRow[] } = {},
) {
  const prisma = {
    // FR-011 archive gate: no lifecycle transition => tenant not archived.
    tenant_lifecycle_transitions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $transaction: jest.fn(async (cb: (c: unknown) => unknown) => cb(tx)),
    classes: {
      findFirst: jest.fn(async () => ({
        id: U.class,
        organization_id: scope.classSchool ?? SCHOOL_A,
      })),
    },
    user_roles: { findMany: jest.fn(async () => scope.actorRows ?? ALL_AT_A) },
  };
  const audit = { log: jest.fn() };
  const svc = new SyncUpsertService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
  );
  return { svc, prisma };
}

const attRaw = (extra: Record<string, unknown> = {}) => ({
  id: U.id,
  class_id: U.class,
  date: '2026-06-02',
  status: 'submitted',
  notes: 'ok',
  _base_updated_at: PAST,
  ...extra,
});

describe('F1 (INV-AUTHZ-037): a sync push may set status approved only for an approver', () => {
  it('a teacher pushing approved over a draft register is refused 403 and the register is untouched', async () => {
    const { tx, row } = makeTx({ status: 'draft' });
    const { svc } = makeService(tx);
    await expect(
      svc.upsert(
        'attendance_records',
        attRaw({ status: 'approved' }),
        USER,
        TENANT,
        TEACHER,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.attendance_records.updateManyAndReturn).not.toHaveBeenCalled();
    expect(row.status).toBe('draft');
  });

  it('an approver pushing approved over a draft register approves it', async () => {
    const { tx, row } = makeTx({ status: 'draft' });
    const { svc } = makeService(tx);
    const res = await svc.upsert(
      'attendance_records',
      attRaw({ status: 'approved' }),
      USER,
      TENANT,
      APPROVER,
    );
    expect(res.created).toBe(false);
    expect(row.status).toBe('approved');
  });
});

describe('F2 (INV-AUTHZ-037): a register cannot be created as approved', () => {
  // A teacher is stopped first by the F1 approver gate (403); an approver
  // reaches the creation refusal (400). Both leave nothing written.
  it.each([
    [['teacher'], ForbiddenException],
    [['principal'], BadRequestException],
  ])(
    'a new register pushed as approved by roles %o is refused and nothing is created',
    async (roles, expected) => {
      const { tx } = makeTx();
      tx.attendance_records.findFirst.mockResolvedValue(null);
      const { svc } = makeService(tx);
      await expect(
        svc.upsert(
          'attendance_records',
          attRaw({ status: 'approved', entries: [] }),
          USER,
          TENANT,
          roles,
        ),
      ).rejects.toBeInstanceOf(expected);
      expect(tx.attendance_records.create).not.toHaveBeenCalled();
      expect(tx.attendance_entries.createMany).not.toHaveBeenCalled();
    },
  );
});

describe('F3 (INV-AUTHZ-037): the approving push writes its entries before the status flips', () => {
  const entries = [
    { student_id: U.student, status: 'present' },
    { student_id: U.student2, status: 'absent' },
  ];

  it('the entries are written before the approval UPDATE, and the register ends approved with them', async () => {
    const { tx, row } = makeTx({ status: 'draft' });
    const { svc } = makeService(tx);
    await svc.upsert(
      'attendance_records',
      attRaw({ status: 'approved', entries }),
      USER,
      TENANT,
      APPROVER,
    );
    expect(row.status).toBe('approved');
    expect(tx.attendance_entries.createMany).toHaveBeenCalledTimes(1);
    expect(
      tx.attendance_entries.createMany.mock.invocationCallOrder[0],
    ).toBeLessThan(
      tx.attendance_records.updateManyAndReturn.mock.invocationCallOrder[0],
    );
    const written = tx.attendance_entries.createMany.mock.calls[0][0].data;
    expect(written).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ student_id: U.student, status: 'present' }),
        expect.objectContaining({ student_id: U.student2, status: 'absent' }),
      ]),
    );
  });

  it('a later push of entries into the approved register is refused 409 and writes no entries', async () => {
    const { tx, row } = makeTx({ status: 'draft' });
    const { svc } = makeService(tx);
    const first = await svc.upsert(
      'attendance_records',
      attRaw({ status: 'approved', entries }),
      USER,
      TENANT,
      APPROVER,
    );
    expect(row.status).toBe('approved');
    const writesBefore = tx.attendance_entries.createMany.mock.calls.length;

    await expect(
      svc.upsert(
        'attendance_records',
        attRaw({
          _base_updated_at: first.server_updated_at,
          entries: [{ student_id: U.student, status: 'absent' }],
        }),
        USER,
        TENANT,
        APPROVER,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_CONFLICT });
    expect(tx.attendance_entries.createMany.mock.calls.length).toBe(
      writesBefore,
    );
    expect(tx.attendance_entries.update).not.toHaveBeenCalled();
  });
});

describe('INV-AUTHZ-037 sync approval is scoped to the register school', () => {
  it('principal@school-A plus teacher@school-B cannot push approved into a school-B register', async () => {
    // FR-016: a school-B class's register is stamped with school B.
    const { tx, row } = makeTx({ status: 'draft', organization_id: SCHOOL_B });
    const { svc } = makeService(tx, {
      classSchool: SCHOOL_B,
      actorRows: [
        { role: 'principal', organization_id: SCHOOL_A },
        { role: 'teacher', organization_id: SCHOOL_B },
      ],
    });
    await expect(
      svc.upsert(
        'attendance_records',
        attRaw({ status: 'approved' }),
        USER,
        TENANT,
        ['principal', 'teacher'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.attendance_records.updateManyAndReturn).not.toHaveBeenCalled();
    expect(row.status).toBe('draft');
  });

  it('a tenant-wide principal may push approved into any school register', async () => {
    // FR-016: a school-B class's register is stamped with school B.
    const { tx, row } = makeTx({ status: 'draft', organization_id: SCHOOL_B });
    const { svc } = makeService(tx, {
      classSchool: SCHOOL_B,
      actorRows: [{ role: 'principal', organization_id: null }],
    });
    await svc.upsert(
      'attendance_records',
      attRaw({ status: 'approved' }),
      USER,
      TENANT,
      ['principal'],
    );
    expect(row.status).toBe('approved');
  });
});
