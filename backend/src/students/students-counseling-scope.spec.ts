import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { matches, type Row } from '../common/testing/in-memory-where';
import { listCounselingSessions } from './students-counseling-list.helper';
import {
  assertStaffInTenant,
  buildCounselingSessionData,
} from './students-profile.helpers';

/**
 * INV-TENANCY-013: counseling list filters and writes. The fake evaluates the
 * WHERE the code sends, so a dropped school/tenant predicate returns the
 * sibling-school row and the spec fails.
 */
const A = 'tenant-a';
const S1 = 'school-1';
const S2 = 'school-2';
const school1 = { tenantWide: false, organizationIds: [S1] };

const students: Row[] = [
  { id: 'stu-1', tenant_id: A, organization_id: S1, deleted_at: null },
  { id: 'stu-2', tenant_id: A, organization_id: S2, deleted_at: null },
];
const staff: Row[] = [
  { id: 'staff-1', tenant_id: A, organization_id: S1, deleted_at: null },
  { id: 'staff-2', tenant_id: A, organization_id: S2, deleted_at: null },
  {
    id: 'staff-x',
    tenant_id: 'tenant-b',
    organization_id: 'sb',
    deleted_at: null,
  },
];
const studentOf = (id: string) => students.find((s) => s.id === id);
const staffOf = (id: string | null) => staff.find((s) => s.id === id) ?? null;
const sessions: Row[] = [
  ['cs-1-c1', 'stu-1', 'staff-1'],
  ['cs-1-c2', 'stu-1', 'staff-2'],
  ['cs-1-none', 'stu-1', null],
  ['cs-2-c1', 'stu-2', 'staff-1'],
  ['cs-1-foreign', 'stu-1', 'staff-x'],
].map(([id, student_id, counselor_id]) => ({
  id,
  tenant_id: A,
  student_id,
  counselor_id,
  students: studentOf(student_id as string),
  staff: staffOf(counselor_id),
}));

const prisma = {
  counseling_sessions: {
    findMany: jest.fn(async ({ where }: { where: Row }) =>
      sessions.filter((row) => matches(row, where)),
    ),
  },
  students: {
    findFirst: jest.fn(
      async ({ where }: { where: Row }) =>
        students.find((row) => matches(row, where)) ?? null,
    ),
  },
  staff: {
    findFirst: jest.fn(
      async ({ where }: { where: Row }) =>
        staff.find((row) => matches(row, where)) ?? null,
    ),
  },
} as unknown as PrismaService;

const ids = (rows: { id: string }[]) => rows.map((row) => row.id);

describe('listCounselingSessions counselor_id filter (INV-TENANCY-013)', () => {
  it('filters by counselor inside the caller school', async () => {
    const rows = await listCounselingSessions(
      prisma,
      A,
      school1,
      undefined,
      'staff-1',
    );
    expect(ids(rows)).toEqual(['cs-1-c1']);
  });

  it('never returns the sibling-school student of the same counselor', async () => {
    const rows = await listCounselingSessions(
      prisma,
      A,
      school1,
      undefined,
      'staff-1',
    );
    expect(ids(rows)).not.toContain('cs-2-c1');
  });

  it("a counselor of the sibling school lists only that school's student sessions the caller can see", async () => {
    const rows = await listCounselingSessions(
      prisma,
      A,
      school1,
      undefined,
      'staff-2',
    );
    expect(ids(rows)).toEqual(['cs-1-c2']);
  });

  it("does not project a counselor whose staff row is another tenant's", async () => {
    const rows = await listCounselingSessions(
      prisma,
      A,
      school1,
      undefined,
      'staff-x',
    );
    expect(rows).toEqual([]);
  });
});

describe('counseling session writes carry the school predicate', () => {
  const data = (counselor_id: string | null, student_id = 'stu-1') =>
    ({
      student_id,
      counselor_id,
      reason: 'r',
      session_date: '2026-01-02',
    }) as never;

  it('refuses a counselor of a sibling school (404, same as missing)', async () => {
    await expect(
      buildCounselingSessionData(prisma, A, data('staff-2'), school1),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses a student of a sibling school before looking at the counselor', async () => {
    await expect(
      buildCounselingSessionData(prisma, A, data('staff-1', 'stu-2'), school1),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('accepts an own-school student and counselor', async () => {
    await expect(
      buildCounselingSessionData(prisma, A, data('staff-1'), school1),
    ).resolves.toMatchObject({ student_id: 'stu-1', counselor_id: 'staff-1' });
  });

  it('assertStaffInTenant 404s a sibling-school staff id', async () => {
    await expect(
      assertStaffInTenant(prisma, A, 'staff-2', school1),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
