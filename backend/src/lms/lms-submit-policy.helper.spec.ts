import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertLmsSubmitAllowed } from './lms-submit-policy.helper';
import { scenario0639 } from './lms-assignment-model-anchor-scenarios.spec-helper';

/**
 * Locks the four submit-time rules the /lms path previously skipped, plus the
 * late-status write. Mirrors backend/src/assignments/assignment-submit.helper.ts
 * so the two entry points into assignment_submissions cannot drift.
 */
describe('assertLmsSubmitAllowed', () => {
  let prisma: any;
  const NOW = new Date('2026-06-01T12:00:00.000Z');

  function assignment(over: Record<string, unknown> = {}) {
    return {
      id: 'a1',
      class_id: 'c1',
      course_id: null,
      course_offering_id: null,
      due_date: null,
      is_published: true,
      allow_late_submission: false,
      ...over,
    };
  }

  const call = () =>
    assertLmsSubmitAllowed(prisma as PrismaService, {
      assignmentId: 'a1',
      tenantId: 't1',
      studentId: 'stud1',
      now: NOW,
    });

  beforeEach(() => {
    prisma = {
      lms_assignments: { findFirst: jest.fn() },
      student_enrollments: {
        findFirst: jest.fn().mockResolvedValue({ id: 'e' }),
      },
      student_course_enrollments: {
        findFirst: jest.fn().mockResolvedValue({ id: 'ce' }),
      },
      course_offerings: { findFirst: jest.fn() },
    };
  });

  it('404s when the assignment is not in the tenant', async () => {
    prisma.lms_assignments.findFirst.mockResolvedValue(null);
    await expect(call()).rejects.toBeInstanceOf(NotFoundException);
  });

  it('selects the policy columns and scopes by tenant_id', async () => {
    prisma.lms_assignments.findFirst.mockResolvedValue(assignment());
    await call();
    expect(prisma.lms_assignments.findFirst).toHaveBeenCalledWith({
      where: { id: 'a1', tenant_id: 't1' },
      select: {
        id: true,
        class_id: true,
        course_id: true,
        course_offering_id: true,
        due_date: true,
        is_published: true,
        allow_late_submission: true,
        anchor_kind: true,
      },
    });
  });

  it('400s on an unpublished (draft) assignment, before the roster lookup', async () => {
    prisma.lms_assignments.findFirst.mockResolvedValue(
      assignment({ is_published: false }),
    );
    await expect(call()).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.student_enrollments.findFirst).not.toHaveBeenCalled();
  });

  it('403s when the student is not enrolled in the assignment class', async () => {
    prisma.lms_assignments.findFirst.mockResolvedValue(assignment());
    prisma.student_enrollments.findFirst.mockResolvedValue(null);
    await expect(call()).rejects.toBeInstanceOf(ForbiddenException);
  });

  // create-lms-assignment.dto.ts:40-42 declares `@IsOptional() class_id?`, so a
  // class-less school-wide LMS assignment is a SUPPORTED configuration (unlike
  // /assignments, whose DTO requires class_section_id). Refusing it outright
  // would make every published class-less assignment permanently unsubmittable
  // by everyone — a broken feature traded for the security hole. With no class
  // there is no roster to bind to; the publish gate and late policy still run.
  it('allows submission to a class-less assignment without an enrolment lookup', async () => {
    prisma.lms_assignments.findFirst.mockResolvedValue(
      assignment({ class_id: null }),
    );
    await expect(call()).resolves.toEqual(
      expect.objectContaining({ status: 'submitted' }),
    );
    expect(prisma.student_enrollments.findFirst).not.toHaveBeenCalled();
  });

  it('403s a classless course-target assignment for an unenrolled student', async () => {
    prisma.lms_assignments.findFirst.mockResolvedValue(
      assignment({ class_id: null, course_id: 'course-1' }),
    );
    prisma.student_course_enrollments.findFirst.mockResolvedValue(null);

    await expect(call()).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.student_course_enrollments.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 't1',
        student_id: 'stud1',
        course_id: 'course-1',
        status: { in: ['active', 'enrolled'] },
      },
      select: { id: true },
    });
  });

  it('resolves an offering to its course before checking membership', async () => {
    prisma.lms_assignments.findFirst.mockResolvedValue(
      assignment({ class_id: null, course_offering_id: 'offering-1' }),
    );
    prisma.course_offerings.findFirst.mockResolvedValue({
      course_id: 'course-1',
    });

    await expect(call()).resolves.toMatchObject({ status: 'submitted' });
    expect(prisma.student_course_enrollments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ course_id: 'course-1' }),
      }),
    );
  });

  it('still enforces the publish gate on a class-less assignment', async () => {
    prisma.lms_assignments.findFirst.mockResolvedValue(
      assignment({ class_id: null, is_published: false }),
    );
    await expect(call()).rejects.toThrow('not open for submission');
  });

  it('scopes the enrolment lookup by tenant and the assignment class', async () => {
    prisma.lms_assignments.findFirst.mockResolvedValue(assignment());
    await call();
    expect(prisma.student_enrollments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 't1',
          student_id: 'stud1',
          deleted_at: null,
          class_sections: { class_id: 'c1' },
        }),
      }),
    );
  });

  it('400s past the due date when late submission is not allowed', async () => {
    prisma.lms_assignments.findFirst.mockResolvedValue(
      assignment({
        due_date: new Date('2026-05-31T23:59:59.000Z'),
        allow_late_submission: false,
      }),
    );
    await expect(call()).rejects.toBeInstanceOf(BadRequestException);
  });

  it('treats a null allow_late_submission as "late not allowed"', async () => {
    prisma.lms_assignments.findFirst.mockResolvedValue(
      assignment({
        due_date: new Date('2026-05-31T23:59:59.000Z'),
        allow_late_submission: null,
      }),
    );
    await expect(call()).rejects.toBeInstanceOf(BadRequestException);
  });

  it("returns status 'late' past the due date when late work is allowed", async () => {
    prisma.lms_assignments.findFirst.mockResolvedValue(
      assignment({
        due_date: new Date('2026-05-31T23:59:59.000Z'),
        allow_late_submission: true,
      }),
    );
    await expect(call()).resolves.toMatchObject({
      isLate: true,
      status: 'late',
    });
  });

  it("returns status 'submitted' before the due date", async () => {
    prisma.lms_assignments.findFirst.mockResolvedValue(
      assignment({ due_date: new Date('2026-06-01T12:00:01.000Z') }),
    );
    await expect(call()).resolves.toMatchObject({
      isLate: false,
      status: 'submitted',
    });
  });

  it("returns status 'submitted' when the assignment has no due date", async () => {
    prisma.lms_assignments.findFirst.mockResolvedValue(assignment());
    await expect(call()).resolves.toMatchObject({
      isLate: false,
      status: 'submitted',
    });
  });

  // due_date is @db.Timestamptz(6) — an exact instant, so equality is NOT late.
  it('is not late at exactly the due instant', async () => {
    prisma.lms_assignments.findFirst.mockResolvedValue(
      assignment({ due_date: new Date(NOW.getTime()) }),
    );
    await expect(call()).resolves.toMatchObject({ status: 'submitted' });
  });
});

describe('BPB-LMS-ASSIGNMENT-MODEL D3 server primitives', () => {
  it('FR-005 / US-65.5: the legacy mutable-column policy (late status, late_penalty_percent) never serves a versioned assignment', async () => {
    const prisma: any = {
      lms_assignments: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'a1',
          class_id: 'c1',
          course_id: null,
          course_offering_id: null,
          due_date: new Date('2026-01-01T00:00:00Z'),
          is_published: true,
          allow_late_submission: true,
          anchor_kind: 'class_subject',
        }),
      },
      student_enrollments: { findFirst: jest.fn() },
    };
    await expect(
      assertLmsSubmitAllowed(prisma as PrismaService, {
        assignmentId: 'a1',
        tenantId: 't1',
        studentId: 'stud1',
        now: new Date('2026-06-01T00:00:00Z'),
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    // Lateness for a versioned assignment is a fact bound to its receipt; see lms-attempt-model.service.spec.ts.
    expect(prisma.student_enrollments.findFirst).not.toHaveBeenCalled();
  });
});

describe('BPB-LMS-ASSIGNMENT-MODEL D3 server primitives', () => {
  it('BP-BLUEPRINT-0639-AC-001: Apply a lateness fact as a mutable before/after penalty score', async () => {
    // The legacy submit policy, which marks a row 'late' for a mutable late_penalty_percent,
    // never serves a versioned assignment 40 minutes past its due instant.
    const prisma: any = {
      lms_assignments: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'asg-1',
          class_id: 'cl1',
          course_id: null,
          course_offering_id: null,
          due_date: new Date('2026-11-20T11:00:00Z'),
          is_published: true,
          allow_late_submission: true,
          anchor_kind: 'class_subject',
        }),
      },
      student_enrollments: { findFirst: jest.fn() },
    };
    await expect(
      assertLmsSubmitAllowed(prisma as PrismaService, {
        assignmentId: 'asg-1',
        tenantId: 'tenant-1',
        studentId: 'stu-1',
        now: new Date('2026-11-20T11:40:00Z'),
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    // The versioned path keeps lateness as a fact and a penalty as a separate record.
    await scenario0639();
  });
});
