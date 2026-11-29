/**
 * Follow-up 3 of F-1 (docs/evidence/authz-grade-release-routes-20261128.md,
 * "Follow-ups: GPA, notifications, export").
 *
 * `POST /gdpr/me/data-export` returned every live legacy grade row of the
 * subject, drafts included. CTO decision (deny by default, recorded for
 * counsel as LB-08): grade rows not published to the learner or guardian
 * through academic-publication are withheld, and the export says so with a
 * restriction receipt. `verified_at` / `is_published` never admit. Feature 01
 * FR-014 publishes to authorized staff only, so no grade is exportable to the
 * subject in the first profile. The staff export through the school
 * (`POST /gdpr/data-export`) is unchanged.
 */
import {
  LEARNER_GRADE_AUDIENCES,
  legacyGradeKey,
} from '../academic-publication/learner-grade-publication.helper';
import { GdprDataService } from './gdpr-data.service';
import { readExportableGrades } from './gdpr-export-grades.helper';
import { UNPUBLISHED_GRADES_RESTRICTION } from './gdpr-export-withheld.helper';

const T1 = 'tenant-1';
const LEARNER = 'learner-own';
const APPROVED_AT = new Date('2026-11-20T10:00:00Z');

type Row = Record<string, unknown>;

function grade(id: string, assessment: string, overrides: Row = {}): Row {
  return {
    id,
    tenant_id: T1,
    student_id: LEARNER,
    assessment_id: assessment,
    marks_obtained: 71,
    verified_at: null,
    deleted_at: null,
    ...overrides,
  };
}

const GRADES = [
  // Approved by HOD verify only: a legacy approval fact, never publication.
  grade('g-approved', 'a-1', { verified_at: APPROVED_AT }),
  grade('g-draft', 'a-2'),
  grade('g-published', 'a-3', { verified_at: APPROVED_AT }),
];

/** Exhausts like readCompleteGdprRows expects (one short page). */
function paged(rows: Row[]) {
  return jest.fn(({ take }: { take: number }) =>
    Promise.resolve(rows.slice(0, take)),
  );
}

function exportDb(grades: Row[]) {
  const empty = { findMany: jest.fn().mockResolvedValue([]) };
  return {
    students: { findMany: jest.fn().mockResolvedValue([{ id: LEARNER }]) },
    profiles: { findFirst: jest.fn().mockResolvedValue({ id: 'user-1' }) },
    student_enrollments: { ...empty },
    grades: { findMany: paged(grades) },
    attendance_entries: {
      findMany: jest.fn().mockResolvedValue([{ id: 'att-1' }]),
    },
    notifications: { findMany: jest.fn().mockResolvedValue([]) },
    tenant_settings: { findMany: jest.fn().mockResolvedValue([]) },
    parental_consents: { findMany: jest.fn().mockResolvedValue([]) },
    student_medical_records: { findMany: jest.fn().mockResolvedValue([]) },
    // The clinical-history receipt (restrictedCopies) reads these two; this
    // subject has no erasure completion and no restricted visit.
    security_audit_events: {
      create: jest.fn().mockResolvedValue({}),
      findMany: jest.fn().mockResolvedValue([]),
    },
    clinic_visits: { count: jest.fn().mockResolvedValue(0) },
    grade_current_projections: {
      findMany: jest.fn().mockResolvedValue([
        {
          assessment_id: 'a-3',
          learner_id: LEARNER,
          current_publication_id: 'pub-3',
        },
      ]),
    },
    grade_publications: {
      findMany: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(
          ((where.audience as Row).in as string[]).includes(
            'LEARNER_AND_GUARDIAN',
          )
            ? [{ id: 'pub-3' }]
            : [],
        ),
      ),
    },
  };
}

const encryption = { decryptRecord: jest.fn((r: Row) => r) };

function selfExport(grades: Row[]) {
  const prisma = exportDb(grades);
  const service = new GdprDataService(prisma as never, encryption as never);
  return {
    prisma,
    run: () => service.requestDataExport('user-1', 'json', T1),
  };
}

describe('FR-014 / FR-009 POST /gdpr/me/data-export: unpublished grades withheld with a receipt', () => {
  it('withholds approved and draft legacy grades and says so', async () => {
    const { prisma, run } = selfExport(GRADES);
    const result = await run();
    expect(result.data.grades).toEqual([]);
    expect(result.data.restrictions).toEqual([UNPUBLISHED_GRADES_RESTRICTION]);
    expect(UNPUBLISHED_GRADES_RESTRICTION).toMatchObject({
      category: 'grades',
      reason_code: 'GRADE_NOT_PUBLISHED',
    });
    // Other categories are unchanged, and the grade read is still complete.
    expect(result.data.attendance).toEqual([{ id: 'att-1' }]);
    expect(prisma.grades.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.grades.findMany.mock.calls[0][0]).toMatchObject({
      where: { deleted_at: null, student_id: { in: [LEARNER] }, tenant_id: T1 },
    });
  });

  it('gives the same receipt whether or not an unpublished grade exists (no oracle)', async () => {
    const withGrades = await selfExport(GRADES).run();
    const without = await selfExport([]).run();
    expect(without.data.restrictions).toEqual(withGrades.data.restrictions);
    expect(without.data.grades).toEqual(withGrades.data.grades);
  });

  it('first profile: a grade published to staff only is withheld too (FR-014)', async () => {
    expect(LEARNER_GRADE_AUDIENCES).toEqual([]);
    const { prisma, run } = selfExport(GRADES);
    expect((await run()).data.grades).toEqual([]);
    // No learner audience: the publication model is not even consulted.
    expect(prisma.grade_current_projections.findMany).not.toHaveBeenCalled();
  });

  it('keeps a grade published to a learner audience and withholds the rest (later profile)', async () => {
    const prisma = exportDb(GRADES);
    const { grades, restriction } = await readExportableGrades(
      prisma as never,
      T1,
      [LEARNER],
      { rows: 0 },
      true,
      ['LEARNER_AND_GUARDIAN'],
    );
    expect(grades.map((g) => g.id)).toEqual(['g-published']);
    expect(restriction).toEqual(UNPUBLISHED_GRADES_RESTRICTION);
    expect(legacyGradeKey(GRADES[2] as never)).toBe(`a-3:${LEARNER}`);
  });

  it('staff unchanged: the export through the school keeps every row and adds no receipt', async () => {
    const prisma = exportDb(GRADES);
    const scoped = Object.assign(prisma, {
      user_roles: { findMany: jest.fn().mockResolvedValue([]) },
      staff: { findMany: jest.fn().mockResolvedValue([]) },
    });
    const service = new GdprDataService(scoped as never, encryption as never);
    const result = await service.requestDataExport('user-1', 'json', T1, {
      actorUserId: 'admin-1',
      organizationScope: { tenantWide: true },
    } as never);
    expect(result.data.grades.map((g: Row) => g.id)).toEqual([
      'g-approved',
      'g-draft',
      'g-published',
    ]);
    expect(result.data).not.toHaveProperty('restrictions');
    expect(prisma.grade_current_projections.findMany).not.toHaveBeenCalled();
  });
});
