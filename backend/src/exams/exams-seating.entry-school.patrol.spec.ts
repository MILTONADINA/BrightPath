import { ExamsSeatingService } from './exams-seating.service';
import { Test } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * DEFENSE PATROL (2026-12-04) — failing proof, no fix.
 *
 * Invariant (INV-TENANCY-034 family, ADR-006 one-school-per-leaf): a seat on
 * an exam timetable entry may reference only a learner of THAT entry's school.
 * The entry's school is the authority, not the caller's scope.
 *
 * Defect: generateSeating filters the requested student_ids by the caller's
 * tenant (origin/dev) or by the caller's scope (fix/hermes-verify-az-exams-1204,
 * examPersonScopeWhere(scope) at exams-seating.service.ts:93-99). For a
 * tenant-wide caller that predicate is `{}`, and for a caller covering
 * schools A and B it is `organization_id IN (A, B)`. Either caller can seat a
 * school-B learner on a school-A entry. getSeating then scopes the entry but
 * not the learner, so a school-A-only reader receives the school-B learner's
 * name and admission number.
 *
 * The timetable-slot path on the same branch already applies the right rule
 * ("even for a tenant-wide caller", exam-slot-scope.helper.ts).
 *
 * The service is invoked with an explicit scope argument (third parameter on
 * the fix branch; ignored at runtime on dev), so this proof applies to both.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SCHOOL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SESSION_A = 'a0000000-0000-4000-8000-00000000000a';
const ENTRY_A = 'a1000000-0000-4000-8000-00000000000a';
const STUDENT_A = 'a2000000-0000-4000-8000-00000000000a';
const STUDENT_B = 'b2000000-0000-4000-8000-00000000000b';

type Row = Record<string, unknown>;

const STUDENTS: Row[] = [
  {
    id: STUDENT_A,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    deleted_at: null,
    current_status: 'active',
  },
  {
    id: STUDENT_B,
    tenant_id: TENANT,
    organization_id: SCHOOL_B,
    deleted_at: null,
    current_status: 'active',
  },
];

/** Minimal Prisma where evaluator for scalar columns on the students rows. */
function matches(row: Row, where: Row | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'AND') {
      return ([] as Row[]).concat(cond as Row[]).every((w) => matches(row, w));
    }
    if (key === 'OR') return (cond as Row[]).some((w) => matches(row, w));
    if (key === 'NOT') {
      return !([] as Row[]).concat(cond as Row[]).some((w) => matches(row, w));
    }
    if (!(key in row)) return true; // relation filter not modelled here
    const value = row[key];
    if (cond !== null && typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as Row;
      if ('in' in c && !(c.in as unknown[]).includes(value)) return false;
      if ('notIn' in c && (c.notIn as unknown[]).includes(value)) return false;
      if ('equals' in c && c.equals !== value) return false;
      if ('not' in c && c.not === value) return false;
      return true;
    }
    return value === cond;
  });
}

function buildPrisma() {
  const entry = {
    id: ENTRY_A,
    tenant_id: TENANT,
    exam_session_id: SESSION_A,
    organization_id: SCHOOL_A,
    exam_sessions: {
      id: SESSION_A,
      organization_id: SCHOOL_A,
      tenant_id: TENANT,
    },
  };
  const createMany = jest.fn().mockResolvedValue({ count: 0 });
  const tx = {
    exam_seating: {
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      createMany,
    },
  };
  const prisma = {
    exam_timetable_entries: { findFirst: jest.fn().mockResolvedValue(entry) },
    exam_sessions: {
      findFirst: jest.fn().mockResolvedValue(entry.exam_sessions),
      findUnique: jest.fn().mockResolvedValue(entry.exam_sessions),
    },
    students: {
      findMany: jest.fn(async (args: { where?: Row }) =>
        STUDENTS.filter((s) => matches(s, args?.where)).map((s) => ({
          id: s.id,
          organization_id: s.organization_id,
        })),
      ),
    },
    exam_seating: { findMany: jest.fn().mockResolvedValue([]) },
    $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { prisma, createMany };
}

const ROOMS = [{ name: 'Hall 1', capacity: 10, rows: 2, columns: 5 }];

async function seat(
  scope: { tenantWide: boolean; organizationIds: string[] },
  studentIds = [STUDENT_A, STUDENT_B],
) {
  const { prisma, createMany } = buildPrisma();
  const module = await Test.createTestingModule({
    providers: [
      ExamsSeatingService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  const service = module.get(ExamsSeatingService);
  await service
    .generateSeating(
      {
        exam_timetable_entry_id: ENTRY_A,
        student_ids: studentIds,
        rooms: ROOMS,
      },
      TENANT,
      scope,
    )
    .catch(() => undefined); // a refusal (400/404) is an acceptable fix
  const seated = createMany.mock.calls.flatMap(
    ([arg]: [{ data: Array<{ student_id: string }> }]) =>
      arg.data.map((r) => r.student_id),
  );
  return seated;
}

describe('PATROL exam seating: learners must belong to the ENTRY school', () => {
  it('a tenant-wide caller cannot seat a school-B learner on a school-A entry', async () => {
    const seated = await seat({ tenantWide: true, organizationIds: [] });
    expect(seated).not.toContain(STUDENT_B);
  });

  it('a caller covering schools A and B cannot seat a school-B learner on a school-A entry', async () => {
    const seated = await seat({
      tenantWide: false,
      organizationIds: [SCHOOL_A, SCHOOL_B],
    });
    expect(seated).not.toContain(STUDENT_B);
  });

  it('control: the school-A learner is still seated on the school-A entry', async () => {
    const seated = await seat(
      {
        tenantWide: false,
        organizationIds: [SCHOOL_A],
      },
      [STUDENT_A],
    );
    expect(seated).toContain(STUDENT_A);
  });

  it('rejects a mixed request atomically under school-A-only scope', async () => {
    const { prisma, createMany } = buildPrisma();
    const module = await Test.createTestingModule({
      providers: [
        ExamsSeatingService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    await expect(
      module.get(ExamsSeatingService).generateSeating(
        {
          exam_timetable_entry_id: ENTRY_A,
          student_ids: [STUDENT_A, STUDENT_B],
          rooms: ROOMS,
        },
        TENANT,
        { tenantWide: false, organizationIds: [SCHOOL_A] },
      ),
    ).rejects.toThrow(NotFoundException);
    expect(createMany).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
