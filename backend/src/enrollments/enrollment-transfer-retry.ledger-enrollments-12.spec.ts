import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { transferEnrollment } from './enrollments-mutations-transfer.helper';

/**
 * Ledger enrollments-12 (CTO ruling R4): a transfer that loses the Serializable
 * race answers a typed 409. The same request retried after the winner committed
 * returns the stored target and creates no second membership. A different target
 * section after the transfer is refused with 409. The compare-and-set rules
 * (applyActiveTransition, the Serializable retry runner) are the real code; the
 * tenant, capacity, audit and timezone helpers are out of scope and mocked.
 */
jest.mock('./enrollment-tenant-guard', () => ({
  assertEnrollmentTargetsInTenant: jest.fn().mockResolvedValue(undefined),
  lockAndAssertEnrollmentTargetsInTenant: jest
    .fn()
    .mockResolvedValue(undefined),
}));
jest.mock('./enrollment-capacity-guard', () => ({
  assertSectionHasCapacity: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./enrollment-status-audit.helper', () => ({
  auditEnrollmentChange: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../common/tenant-timezone.util', () => ({
  resolveTenantLocalDate: jest.fn().mockResolvedValue('2026-12-02'),
}));

const TENANT = 'tenant-1';
const STUDENT = 'stu-1';
const YEAR = 'year-1';
const SECTION_A = 'sec-A';
const SECTION_B = 'sec-B';
const SECTION_C = 'sec-C';
const ENROLLED = ['active', 'enrolled'];

type Row = Record<string, unknown>;

function p2034() {
  return new Prisma.PrismaClientKnownRequestError('serialization failure', {
    code: 'P2034',
    clientVersion: 'test',
  });
}

/** Honours the filters the transfer path sends: id, tenant_id, deleted_at, status. */
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (key === 'status') return ENROLLED.includes(String(row.status));
    if (key === 'deleted_at') return row.deleted_at === null;
    return row[key] === value;
  });
}

function buildDb() {
  const rows: Row[] = [
    {
      id: 'src',
      tenant_id: TENANT,
      student_id: STUDENT,
      class_section_id: SECTION_A,
      grade_level_id: 'grade-1',
      academic_year_id: YEAR,
      status: 'enrolled',
      deleted_at: null,
      transfer_details: null,
    },
  ];
  let nextId = 1;
  const tx = {
    student_enrollments: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          rows.find((row) => matches(row, where)) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row: Row = {
          id: `new-${nextId++}`,
          deleted_at: null,
          transfer_details: null,
          ...data,
        };
        rows.push(row);
        return row;
      }),
      updateMany: jest.fn(
        async ({ where, data }: { where: Row; data: Row }) => {
          const hit = rows.filter((row) => matches(row, where));
          hit.forEach((row) => Object.assign(row, data));
          return { count: hit.length };
        },
      ),
    },
  };
  const prisma = {
    $transaction: jest.fn(
      async (work: (client: typeof tx) => Promise<unknown>) => work(tx),
    ),
  };
  const querySvc = {
    verifyEnrollmentOwnership: jest.fn(async (id: string) =>
      rows.find((row) => row.id === id),
    ),
    checkExisting: jest.fn(
      async (
        _tenant: string,
        studentId: string,
        sectionId: string,
        yearId: string,
      ) =>
        rows.find(
          (row) =>
            row.student_id === studentId &&
            row.class_section_id === sectionId &&
            row.academic_year_id === yearId &&
            ENROLLED.includes(String(row.status)),
        ) ?? null,
    ),
  };
  const audit = { record: jest.fn() };
  const transfer = (section: string) =>
    transferEnrollment(
      prisma,
      querySvc,
      TENANT,
      'src',
      section,
      undefined,
      audit,
      'admin-1',
    );
  return { rows, prisma, transfer };
}

describe('ledger enrollments-12: transfer after a lost Serializable race', () => {
  it('a lost race answers 409 with no write, and the same request retried creates one membership', async () => {
    const { rows, prisma, transfer } = buildDb();
    prisma.$transaction
      .mockRejectedValueOnce(p2034())
      .mockRejectedValueOnce(p2034())
      .mockRejectedValueOnce(p2034());

    await expect(transfer(SECTION_B)).rejects.toBeInstanceOf(ConflictException);
    expect(rows.filter((r) => r.class_section_id === SECTION_B)).toHaveLength(
      0,
    );

    const retried = await transfer(SECTION_B);

    expect(rows.filter((r) => r.class_section_id === SECTION_B)).toHaveLength(
      1,
    );
    expect(retried.class_section_id).toBe(SECTION_B);
    expect(rows.find((r) => r.id === 'src')?.status).toBe('transferred');
  });

  it('a same-intent retry after the winner committed returns the stored target and creates no second row', async () => {
    const { rows, transfer } = buildDb();
    const winner = await transfer(SECTION_B);

    const again = await transfer(SECTION_B);

    expect(again.id).toBe(winner.id);
    expect(rows.filter((r) => r.class_section_id === SECTION_B)).toHaveLength(
      1,
    );
  });

  it('a different target section after the transfer is refused with 409 and creates no membership', async () => {
    const { rows, transfer } = buildDb();
    await transfer(SECTION_B);

    await expect(transfer(SECTION_C)).rejects.toBeInstanceOf(ConflictException);
    expect(rows.filter((r) => r.class_section_id === SECTION_C)).toHaveLength(
      0,
    );
  });
});
