import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AttendanceBulkService } from './attendance-bulk.service';
import { AttendanceRecordsService } from './attendance-records.service';
import { upsertAttendanceEntriesInTransaction } from './attendance-entry-transaction.helper';
import { commitBulkAttendance } from './attendance-mark-transaction.helper';
import { resolveUpdatableAttendanceRecordLeaf } from './attendance-record-authz.helper';
import { createAttendanceMarkAuthorization } from './attendance-mark-authorization.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  ANY_TEACHER_CAPTURE,
  captureGrantStore,
} from './attendance-capture-grant.spec-helper';

// Authz gates are exercised by their own specs; these tests isolate the WRITE
// predicates, the transaction boundary and the replay policy.
jest.mock('./attendance-record-authz.helper', () => ({
  assertAttendanceRecordUpdatable: jest.fn().mockResolvedValue(undefined),
  assertAttendanceRecordMutable: jest.fn().mockResolvedValue(undefined),
  // FR-016: the gates return the register's school leaf.
  resolveUpdatableAttendanceRecordLeaf: jest
    .fn()
    .mockResolvedValue('66666666-6666-4666-8666-666666666666'),
  resolveMutableAttendanceRecordLeaf: jest
    .fn()
    .mockResolvedValue('66666666-6666-4666-8666-666666666666'),
}));
jest.mock('./attendance-write-authz.helper', () => ({
  createAttendanceRecord: jest.fn(),
  assertCanMarkEntries: jest.fn().mockResolvedValue(undefined),
  checkEntryRefsInTenant: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./attendance-class-ownership.helper', () => ({
  ...jest.requireActual('./attendance-class-ownership.helper'),
  resolveAttendanceClassOrganizationFromSnapshot: jest
    .fn()
    .mockResolvedValue('66666666-6666-4666-8666-666666666666'),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CLASS = '33333333-3333-4333-8333-333333333333';
const ORG = '66666666-6666-4666-8666-666666666666';
const RECORD = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const STUDENT = '44444444-4444-4444-8444-444444444444';
const DATE = new Date('2026-08-14T00:00:00.000Z');

const knownRequestError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError(code, {
    code,
    clientVersion: 'test',
  });

// Tx-shaped fake covering every model the mark/entry helpers touch.
function txFake(recordStatus = 'draft') {
  return {
    student_enrollments: {
      findMany: jest.fn().mockResolvedValue([{ student_id: STUDENT }]),
    },
    attendance_records: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: RECORD,
          tenant_id: TENANT,
          class_id: CLASS,
          organization_id: ORG,
          status: recordStatus,
          date: DATE,
          updated_at: new Date('2026-08-24T07:00:00.000Z'),
        },
      ]),
      upsert: jest.fn().mockResolvedValue({
        id: RECORD,
        tenant_id: TENANT,
        class_id: CLASS,
        organization_id: ORG,
        date: DATE,
        status: recordStatus,
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    attendance_entries: {
      findMany: jest.fn().mockResolvedValue([]),
      upsert: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
    },
  };
}

describe('C6: attendance register UPDATE carries the tenant predicate', () => {
  it('updateRecord writes where { id, tenant_id, not approved }, not id alone', async () => {
    const prisma = {
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      attendance_records: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue({ id: RECORD }),
      },
    };
    const svc = new AttendanceRecordsService(
      prisma as unknown as PrismaService,
    );
    await svc.updateRecord(RECORD, { notes: 'x' }, TENANT, 'user-1', ['admin']);
    expect(prisma.attendance_records.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: RECORD,
          tenant_id: TENANT,
          organization_id: ORG,
          status: { not: 'approved' },
        },
      }),
    );
  });

  it('a foreign-tenant id cannot be written even if the authz read was bypassed', async () => {
    // Stateful fake: the UPDATE honours its where clause like PostgreSQL does.
    const rows = [{ id: RECORD, tenant_id: TENANT, notes: 'original' }];
    const prisma = {
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      attendance_records: {
        updateMany: jest.fn(async ({ where, data }: any) => {
          const row = rows.find(
            (r) =>
              r.id === where.id &&
              (!where.tenant_id || r.tenant_id === where.tenant_id),
          );
          if (!row) return { count: 0 };
          Object.assign(row, data);
          return { count: 1 };
        }),
        findFirst: jest.fn(),
      },
    };
    const svc = new AttendanceRecordsService(
      prisma as unknown as PrismaService,
    );
    await expect(
      svc.updateRecord(RECORD, { notes: 'hijacked' }, OTHER_TENANT, 'user-1', [
        'admin',
      ]),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(rows[0].notes).toBe('original');
  });

  it('sweep: the existing-entry UPDATE in the entry transaction carries tenant_id', async () => {
    const tx = txFake();
    tx.attendance_entries.findMany = jest
      .fn()
      .mockResolvedValueOnce([
        {
          id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
          attendance_record_id: RECORD,
          student_id: STUDENT,
        },
      ])
      .mockResolvedValueOnce([]);
    await upsertAttendanceEntriesInTransaction(
      tx as unknown as Prisma.TransactionClient,
      [
        {
          tenant_id: TENANT,
          attendance_record_id: RECORD,
          student_id: STUDENT,
          status: 'absent',
        },
      ],
      TENANT,
    );
    expect(tx.attendance_entries.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
          tenant_id: TENANT,
          organization_id: ORG,
        },
      }),
    );
  });
});

describe('C5: a committed (official) register cannot be hard-deleted', () => {
  type Row = { id: string; tenant_id: string; status: string };
  type Where = { id: string; tenant_id: string; status?: string };
  const makePrisma = (rows: Row[]) => {
    const inScope = (r: Row, where: Where) =>
      r.id === where.id &&
      r.tenant_id === where.tenant_id &&
      (where.status === undefined || r.status === where.status);
    const prisma = {
      attendance_records: {
        findFirst: jest.fn(({ where }: { where: Where }) =>
          Promise.resolve(
            rows
              .filter((r) => inScope(r, where))
              .map((r) => ({ ...r, class_id: CLASS, date: DATE }))[0] ?? null,
          ),
        ),
        deleteMany: jest.fn(({ where }: { where: Where }) => {
          const doomed = rows.filter((r) => inScope(r, where));
          for (const row of doomed) rows.splice(rows.indexOf(row), 1);
          return Promise.resolve({ count: doomed.length });
        }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(prisma)),
    };
    return prisma;
  };

  it.each(['approved', 'completed', 'submitted'])(
    'refuses to delete a %s register and keeps the row',
    async (status) => {
      const rows: Row[] = [{ id: RECORD, tenant_id: TENANT, status }];
      const svc = new AttendanceRecordsService(makePrisma(rows) as never);
      await expect(
        svc.removeRecord(RECORD, TENANT, 'user-1', ['admin']),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(rows).toHaveLength(1);
    },
  );

  it('still discards a draft register', async () => {
    const rows: Row[] = [{ id: RECORD, tenant_id: TENANT, status: 'draft' }];
    const svc = new AttendanceRecordsService(
      makePrisma(rows) as unknown as PrismaService,
    );
    await expect(
      svc.removeRecord(RECORD, TENANT, 'user-1', ['admin']),
    ).resolves.toEqual({ count: 1 });
    expect(rows).toHaveLength(0);
  });
});

describe('C16: re-marking an approved register must not reset its status', () => {
  const authorization = createAttendanceMarkAuthorization({
    userId: 'user-1',
    tenantId: TENANT,
    authorizedRoleRows: [{ role: 'teacher', organization_id: ORG }],
    organizationScope: { tenantWide: false, organizationIds: [ORG] },
  });
  const args = {
    authorization,
    classId: CLASS,
    organizationId: ORG,
    date: DATE,
    studentIds: [STUDENT],
    status: 'present',
  };

  it('rejects the mark and writes no completed status when the register is approved', async () => {
    const tx = txFake('approved');
    const prisma = {
      $transaction: jest.fn((cb: any) => cb(tx)),
    } as unknown as PrismaService;
    await expect(commitBulkAttendance(prisma, args)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(tx.attendance_records.updateMany).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'completed' }),
      }),
    );
  });

  it('still completes a draft register (no over-blocking)', async () => {
    const tx = txFake('draft');
    const prisma = {
      $transaction: jest.fn((cb: any) => cb(tx)),
    } as unknown as PrismaService;
    await expect(commitBulkAttendance(prisma, args)).resolves.toMatchObject({
      record: { id: RECORD },
    });
    expect(tx.attendance_records.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'completed' }),
      }),
    );
  });
});

describe('C8: direct entry enrolment check runs inside the write transaction', () => {
  const entry = {
    tenant_id: TENANT,
    attendance_record_id: RECORD,
    student_id: STUDENT,
    status: 'present',
  };
  const makePrisma = (tx: ReturnType<typeof txFake>) => {
    const root = {
      // FR-002: the capture grant is read before the entry refs.
      ...captureGrantStore(ANY_TEACHER_CAPTURE),
      attendance_records: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: RECORD, class_id: CLASS, date: DATE }]),
      },
      student_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn((cb: any) => cb(tx)),
    };
    return root;
  };

  it('single-entry upsert: enrolment is checked on the tx client and rejects unenrolled students', async () => {
    const tx = txFake();
    tx.student_enrollments.findMany = jest.fn().mockResolvedValue([]);
    const prisma = makePrisma(tx);
    const svc = new AttendanceRecordsService(
      prisma as unknown as PrismaService,
    );
    await expect(
      svc.upsertEntry(entry, TENANT, 'user-1', ['admin']),
    ).rejects.toMatchObject({ code: ErrorCode.STUDENT_NOT_ENROLLED });
    expect(tx.student_enrollments.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
    expect(tx.attendance_entries.upsert).not.toHaveBeenCalled();
  });

  it('single-entry upsert runs as one Serializable transaction', async () => {
    const tx = txFake();
    const prisma = makePrisma(tx);
    const svc = new AttendanceRecordsService(
      prisma as unknown as PrismaService,
    );
    await svc.upsertEntry(entry, TENANT, 'user-1', ['admin']);
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(tx.attendance_entries.upsert).toHaveBeenCalledTimes(1);
  });

  it('sweep: bulk entry enrolment is checked on the tx client, not the root client', async () => {
    const tx = txFake();
    tx.student_enrollments.findMany = jest.fn().mockResolvedValue([]);
    tx.attendance_records.findMany = jest
      .fn()
      .mockResolvedValue([{ id: RECORD, class_id: CLASS, date: DATE }]);
    const prisma = makePrisma(tx);
    const svc = new AttendanceBulkService(prisma as unknown as PrismaService);
    await expect(
      svc.bulkUpsertEntries([entry], TENANT, 'user-1', ['admin']),
    ).rejects.toBeInstanceOf(DomainException);
    expect(tx.student_enrollments.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
  });
});

describe('C17: bulk-mark Serializable transaction replays on P2034', () => {
  const authorization = createAttendanceMarkAuthorization({
    userId: 'user-1',
    tenantId: TENANT,
    authorizedRoleRows: [{ role: 'teacher', organization_id: ORG }],
    organizationScope: { tenantWide: false, organizationIds: [ORG] },
  });
  const args = {
    authorization,
    classId: CLASS,
    organizationId: ORG,
    date: DATE,
    studentIds: [STUDENT],
    status: 'present',
  };

  it('replays the rolled-back unit after a serialization abort and commits', async () => {
    const tx = txFake('draft');
    const $transaction = jest
      .fn()
      .mockRejectedValueOnce(knownRequestError('P2034'))
      .mockImplementation((cb: any) => cb(tx));
    const prisma = { $transaction } as unknown as PrismaService;
    await expect(commitBulkAttendance(prisma, args)).resolves.toMatchObject({
      record: { id: RECORD },
    });
    expect($transaction).toHaveBeenCalledTimes(2);
    for (const call of $transaction.mock.calls) {
      expect(call[1]).toEqual({
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    }
  });

  it('gives up after a bounded number of attempts with a retryable 409', async () => {
    const $transaction = jest
      .fn()
      .mockRejectedValue(knownRequestError('P2034'));
    const prisma = { $transaction } as unknown as PrismaService;
    await expect(commitBulkAttendance(prisma, args)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect($transaction).toHaveBeenCalledTimes(3);
  });

  it('does not replay non-serialization errors', async () => {
    const $transaction = jest.fn().mockRejectedValue(new Error('boom'));
    const prisma = { $transaction } as unknown as PrismaService;
    await expect(commitBulkAttendance(prisma, args)).rejects.toThrow('boom');
    expect($transaction).toHaveBeenCalledTimes(1);
  });
});

// Approved registers are official records. Every entry or PATCH write into one
// must be refused, and each write's predicate must travel with the write.
describe('F1: PATCH cannot change an approved register', () => {
  type Reg = {
    id: string;
    tenant_id: string;
    status: string;
    notes: string | null;
    date: Date;
  };
  const makeRegister = (status: string) => {
    const row: Reg = {
      id: RECORD,
      tenant_id: TENANT,
      status,
      notes: null,
      date: DATE,
    };
    const prisma = {
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      // INV-AUTHZ-037 school scope: the register's class, its school, and a
      // tenant-wide admin role row for the approving caller.
      classes: {
        findFirst: jest.fn(async () => ({ organization_id: 'school-1' })),
      },
      user_roles: {
        findMany: jest.fn(async () => [
          { role: 'admin', organization_id: null },
        ]),
      },
      attendance_records: {
        findFirst: jest.fn(async () => ({ ...row, class_id: 'class-1' })),
        updateMany: jest.fn(async ({ where, data }: any) => {
          if (where.id !== row.id || where.tenant_id !== row.tenant_id) {
            return { count: 0 };
          }
          // A string is an equality predicate: a draft save matches only a draft.
          if (
            typeof where.status === 'string'
              ? row.status !== where.status
              : where.status?.not !== undefined &&
                row.status === where.status.not
          ) {
            return { count: 0 };
          }
          Object.assign(row, data);
          return { count: 1 };
        }),
      },
    };
    return { prisma, row };
  };

  it.each([
    [{ notes: 'edited' }],
    [{ status: 'draft' }],
    [{ date: '2026-08-14' }],
  ])(
    'an approved register rejects PATCH %o with 409 and keeps its row',
    async (patch) => {
      const { prisma, row } = makeRegister('approved');
      const svc = new AttendanceRecordsService(
        prisma as unknown as PrismaService,
      );
      await expect(
        svc.updateRecord(RECORD, patch, TENANT, 'user-1', ['admin']),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(row).toMatchObject({ status: 'approved', notes: null });
    },
  );

  it('the transition INTO approved is still allowed', async () => {
    const { prisma, row } = makeRegister('draft');
    const svc = new AttendanceRecordsService(
      prisma as unknown as PrismaService,
    );
    await svc.updateRecord(RECORD, { status: 'approved' }, TENANT, 'user-1', [
      'admin',
    ]);
    expect(row.status).toBe('approved');
  });

  it('an approval committed after the mutability check still blocks the write', async () => {
    const { prisma, row } = makeRegister('draft');
    // The mutability gate saw a draft; the approval lands before the UPDATE.
    jest
      .mocked(resolveUpdatableAttendanceRecordLeaf)
      .mockImplementationOnce(async () => {
        row.status = 'approved';
        return ORG;
      });
    const svc = new AttendanceRecordsService(
      prisma as unknown as PrismaService,
    );
    await expect(
      svc.updateRecord(RECORD, { notes: 'late edit' }, TENANT, 'user-1', [
        'admin',
      ]),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(row.notes).toBeNull();
  });
});

describe('F2/F3/F4: entry writes into an approved register are refused', () => {
  const OTHER_RECORD = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  // A register row that reads back with the given status, for both the
  // enrolment read and the version/guard read on the same transaction client.
  const txWithStatus = (status: string) => {
    const tx = txFake();
    tx.attendance_records.findMany = jest.fn().mockResolvedValue([
      {
        id: RECORD,
        tenant_id: TENANT,
        class_id: CLASS,
        organization_id: ORG,
        date: DATE,
        status,
        updated_at: new Date('2026-08-24T07:00:00.000Z'),
      },
    ]);
    return tx;
  };
  const rootWith = (tx: ReturnType<typeof txFake>) => ({
    // FR-002: the capture grant is read before the entry refs.
    ...captureGrantStore(ANY_TEACHER_CAPTURE),
    attendance_records: { findMany: jest.fn().mockResolvedValue([]) },
    student_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
    $transaction: jest.fn((cb: any) => cb(tx)),
  });
  const entry = {
    tenant_id: TENANT,
    attendance_record_id: RECORD,
    student_id: STUDENT,
    status: 'present',
  };

  it('F2: a single entry into an approved register returns 409 and writes nothing', async () => {
    const tx = txWithStatus('approved');
    const prisma = rootWith(tx);
    const svc = new AttendanceRecordsService(
      prisma as unknown as PrismaService,
    );
    await expect(
      svc.upsertEntry(entry, TENANT, 'user-1', ['admin']),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.attendance_entries.upsert).not.toHaveBeenCalled();
  });

  it('F2: the approved check runs on the Serializable tx client, before the upsert', async () => {
    const tx = txWithStatus('approved');
    const prisma = rootWith(tx);
    const svc = new AttendanceRecordsService(
      prisma as unknown as PrismaService,
    );
    await expect(
      svc.upsertEntry(entry, TENANT, 'user-1', ['admin']),
    ).rejects.toThrow();
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(tx.attendance_records.findMany).toHaveBeenCalled();
  });

  it('F3: a bulk batch touching an approved register among several is refused with no entry write', async () => {
    const tx = txFake();
    tx.attendance_records.findMany = jest.fn().mockResolvedValue([
      {
        id: RECORD,
        tenant_id: TENANT,
        class_id: CLASS,
        organization_id: ORG,
        date: DATE,
        status: 'draft',
      },
      {
        id: OTHER_RECORD,
        tenant_id: TENANT,
        class_id: CLASS,
        organization_id: ORG,
        date: DATE,
        status: 'approved',
      },
    ]);
    const prisma = rootWith(tx);
    const svc = new AttendanceBulkService(prisma as unknown as PrismaService);
    await expect(
      svc.bulkUpsertEntries(
        [entry, { ...entry, attendance_record_id: OTHER_RECORD }],
        TENANT,
        'user-1',
        ['admin'],
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.attendance_entries.upsert).not.toHaveBeenCalled();
    expect(tx.attendance_entries.update).not.toHaveBeenCalled();
  });

  it('F4: the single-entry upsert scopes its unique key to the tenant', async () => {
    const tx = txWithStatus('draft');
    const prisma = rootWith(tx);
    const svc = new AttendanceRecordsService(
      prisma as unknown as PrismaService,
    );
    await svc.upsertEntry(entry, TENANT, 'user-1', ['admin']);
    expect(tx.attendance_entries.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: TENANT }),
      }),
    );
  });
});
