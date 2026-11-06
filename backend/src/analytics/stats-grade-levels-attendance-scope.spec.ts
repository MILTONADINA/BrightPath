import { Test, TestingModule } from '@nestjs/testing';
import { StatsGradeLevelsService } from './stats-grade-levels.service';
import { PrismaService } from '../prisma/prisma.service';
import type { AnalyticsAccessContext } from './analytics-access-scope.helper';
import {
  type ActorRoleRow,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';

/**
 * INV-TENANCY-020 — avgAttendance per grade level is a school-wide figure. It
 * is served only for a grade whose school the caller holds a school-leadership
 * role in; counts (students, classes) stay available to every role in scope.
 */
const SCHOOL_A = '00000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '00000000-0000-4000-8000-00000000000b';
const TENANT = '00000000-0000-4000-8000-000000000010';

function context(rows: ActorRoleRow[]): AnalyticsAccessContext {
  return {
    tenantId: TENANT,
    userId: 'user-1',
    authorizedRoleRows: rows,
    organizationScope: scopeFromRoleRows(rows),
  };
}

describe('StatsGradeLevelsService — avgAttendance is leadership-scoped (INV-TENANCY-020)', () => {
  let service: StatsGradeLevelsService;
  let prisma: {
    grade_levels: { findMany: jest.Mock };
    student_enrollments: { groupBy: jest.Mock };
    classes: { groupBy: jest.Mock };
    $queryRaw: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      grade_levels: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'g1', name: 'Grade 1', level: 1, organization_id: SCHOOL_A },
          { id: 'g2', name: 'Grade 2', level: 2, organization_id: SCHOOL_B },
        ]),
      },
      student_enrollments: {
        groupBy: jest.fn().mockResolvedValue([
          { grade_level_id: 'g1', _count: { student_id: 3 } },
          { grade_level_id: 'g2', _count: { student_id: 5 } },
        ]),
      },
      classes: {
        groupBy: jest.fn().mockResolvedValue([
          { grade_level_id: 'g1', _count: { _all: 2 } },
          { grade_level_id: 'g2', _count: { _all: 4 } },
        ]),
      },
      // The aggregate returns a figure for BOTH grades; the service must still
      // withhold the one whose school the caller has no leadership role in.
      $queryRaw: jest.fn().mockResolvedValue([
        { grade_level_id: 'g1', present: 8, total: 10 },
        { grade_level_id: 'g2', present: 1, total: 10 },
      ]),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StatsGradeLevelsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(StatsGradeLevelsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('a teacher gets the counts but avgAttendance null, and no attendance read is issued', async () => {
    const rows = await service.getGradeLevelOverview(
      'user-1',
      context([{ role: 'teacher', organization_id: SCHOOL_A }]),
    );

    expect(rows).toEqual([
      expect.objectContaining({
        gradeLevelId: 'g1',
        students: 3,
        classes: 2,
        avgAttendance: null,
      }),
      expect.objectContaining({
        gradeLevelId: 'g2',
        students: 5,
        classes: 4,
        avgAttendance: null,
      }),
    ]);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('FINANCE (no leadership row) gets the counts but avgAttendance null', async () => {
    const rows = await service.getGradeLevelOverview(
      'user-1',
      context([{ role: 'finance', organization_id: SCHOOL_A }]),
    );

    expect(rows.map((r) => r.avgAttendance)).toEqual([null, null]);
    expect(rows.map((r) => r.students)).toEqual([3, 5]);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('a principal of school A gets the number for school A grades', async () => {
    const rows = await service.getGradeLevelOverview(
      'user-1',
      context([{ role: 'principal', organization_id: SCHOOL_A }]),
    );

    // g2 belongs to school B, outside this principal's leadership scope.
    expect(rows[0]).toMatchObject({ gradeLevelId: 'g1', avgAttendance: 80 });
    expect(rows[1]).toMatchObject({ gradeLevelId: 'g2', avgAttendance: null });

    // The aggregate itself is confined to school A students (no school-B rows read).
    const sql = prisma.$queryRaw.mock.calls[0][0] as { values: unknown[] };
    expect(sql.values).toContain(SCHOOL_A);
    expect(sql.values).not.toContain(SCHOOL_B);
  });

  it('a covered grade with no attendance rows in the window gets null, never 0', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([]);
    const rows = await service.getGradeLevelOverview(
      'user-1',
      context([{ role: 'principal', organization_id: SCHOOL_A }]),
    );

    // No data is not 0% attendance: the portal renders a placeholder for null.
    expect(rows[0]).toMatchObject({ gradeLevelId: 'g1', avgAttendance: null });
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('a principal at A who also teaches at B gets null for school B figures, not the number', async () => {
    const rows = await service.getGradeLevelOverview(
      'user-1',
      context([
        { role: 'principal', organization_id: SCHOOL_A },
        { role: 'teacher', organization_id: SCHOOL_B },
      ]),
    );

    // Counts for B remain visible through the teacher row at B.
    expect(rows[1]).toMatchObject({
      gradeLevelId: 'g2',
      students: 5,
      classes: 4,
    });
    // Only the leadership row at A authorizes the school-wide figure.
    expect(rows[0]).toMatchObject({ gradeLevelId: 'g1', avgAttendance: 80 });
    expect(rows[1]).toMatchObject({ gradeLevelId: 'g2', avgAttendance: null });

    const sql = prisma.$queryRaw.mock.calls[0][0] as { values: unknown[] };
    expect(sql.values).toContain(SCHOOL_A);
    expect(sql.values).not.toContain(SCHOOL_B);
  });
});
