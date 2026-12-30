import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import type { AppRole } from '../auth/app-roles';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { StudentSchoolScopeGuard } from '../common/guards/school-scoped-resource.guards';
import { ExamsController } from './exams.controller';
import { ExamsSessionsController } from './exams-sessions.controller';
import { ExamsOperationsController } from './exams-operations.controller';
import { ExamsCompletenessController } from './exams-completeness.controller';
import { ExamsService } from './exams.service';
import { ExamsSessionsService } from './exams-sessions.service';
import { ExamsSeatingService } from './exams-seating.service';
import { ExamsReportsService } from './exams-reports.service';
import { ExamsCompletenessService } from './exams-completeness.service';
import { ExamsPdfService } from './exams-pdf.service';
import { ExamTimetableSlotsController } from './exam-timetable-slots.controller';
import { ExamTimetableSlotsService } from './exam-timetable-slots.service';
import { PracticeTestResultsService } from './practice-test-results.service';
import { PracticeTestsService } from './practice-tests.service';
import {
  ExamsPrismaDouble,
  Row,
} from './exams-cross-school.prisma-double.spec-helper';

/** One tenant with two sibling schools (A, B) plus a second tenant (T2). */
export const T1 = 'tenant-1';
export const T2 = 'tenant-2';
// UUIDs: a school named by a request is read only when it is a UUID.
export const SCHOOL_A = '0a000000-0000-4000-8000-00000000000a';
export const SCHOOL_B = '0b000000-0000-4000-8000-00000000000b';
export const SCHOOL_T2 = '0c000000-0000-4000-8000-0000000000c2';

export const ID = {
  sessionA: 'session-a',
  sessionB: 'session-b',
  sessionT2: 'session-t2',
  entryA: 'entry-a',
  entryB: 'entry-b',
  studentA: 'student-a',
  studentB: 'student-b',
  studentT2: 'student-t2',
  staffA: 'staff-a',
  staffB: 'staff-b',
  slotA: 'slot-a',
  slotB: 'slot-b',
  slotUnfiled: 'slot-unfiled',
  unknown: 'no-such-row',
};

function seed(): Record<string, Row[]> {
  const session = (id: string, tenant: string, org: string): Row => ({
    id,
    tenant_id: tenant,
    organization_id: org,
    name: `original-${id}`,
    status: 'draft',
    academic_year_id: 'ay-1',
    start_date: new Date('2026-03-01'),
    end_date: new Date('2026-03-30'),
  });
  const entry = (id: string, sessionId: string, tenant: string): Row => ({
    id,
    tenant_id: tenant,
    exam_session_id: sessionId,
    subject_id: 'subject-1',
    exam_date: new Date('2026-03-10'),
  });
  const student = (id: string, tenant: string, org: string): Row => ({
    id,
    tenant_id: tenant,
    organization_id: org,
    deleted_at: null,
    current_status: 'active',
    first_name: id,
  });
  const seat = (
    id: string,
    entryId: string,
    studentId: string,
    tenant: string,
  ): Row => ({
    id,
    tenant_id: tenant,
    exam_timetable_entry_id: entryId,
    student_id: studentId,
    room: 'Hall',
    seat_number: 1,
  });
  return {
    exam_sessions: [
      session(ID.sessionA, T1, SCHOOL_A),
      session(ID.sessionB, T1, SCHOOL_B),
      session(ID.sessionT2, T2, SCHOOL_T2),
    ],
    exam_timetable_entries: [
      entry(ID.entryA, ID.sessionA, T1),
      entry(ID.entryB, ID.sessionB, T1),
    ],
    students: [
      student(ID.studentA, T1, SCHOOL_A),
      student(ID.studentB, T1, SCHOOL_B),
      student(ID.studentT2, T2, SCHOOL_T2),
    ],
    exam_seating: [
      seat('seat-a', ID.entryA, ID.studentA, T1),
      seat('seat-b', ID.entryB, ID.studentB, T1),
    ],
    staff: [
      {
        id: ID.staffA,
        tenant_id: T1,
        organization_id: SCHOOL_A,
        deleted_at: null,
      },
      {
        id: ID.staffB,
        tenant_id: T1,
        organization_id: SCHOOL_B,
        deleted_at: null,
      },
    ],
    invigilator_assignments: [
      {
        id: 'inv-a',
        tenant_id: T1,
        exam_timetable_entry_id: ID.entryA,
        staff_id: ID.staffA,
      },
      {
        id: 'inv-b',
        tenant_id: T1,
        exam_timetable_entry_id: ID.entryB,
        staff_id: ID.staffB,
      },
    ],
    terms: [{ id: 'term-1', tenant_id: T1, name: 'Term 1' }],
    classes: [
      {
        id: 'class-a',
        tenant_id: T1,
        organization_id: SCHOOL_A,
        name: 'Class A',
        is_active: true,
      },
      {
        id: 'class-b',
        tenant_id: T1,
        organization_id: SCHOOL_B,
        name: 'Class B',
        is_active: true,
      },
    ],
    class_sections: [
      {
        id: 'cs-a',
        tenant_id: T1,
        class_id: 'class-a',
        name: 'Section A',
        is_active: true,
      },
      {
        id: 'cs-b',
        tenant_id: T1,
        class_id: 'class-b',
        name: 'Section B',
        is_active: true,
      },
    ],
    assessments: [
      {
        id: 'ass-a',
        tenant_id: T1,
        term_id: 'term-1',
        class_section_id: 'class-a',
        name: 'CAT A',
      },
      {
        id: 'ass-b',
        tenant_id: T1,
        term_id: 'term-1',
        class_section_id: 'class-b',
        name: 'CAT B',
      },
    ],
    grades: [
      {
        id: 'g-a',
        tenant_id: T1,
        assessment_id: 'ass-a',
        student_id: ID.studentA,
        subject_id: 'subject-1',
        class_section_id: 'cs-a',
        deleted_at: null,
      },
      {
        id: 'g-b',
        tenant_id: T1,
        assessment_id: 'ass-b',
        student_id: ID.studentB,
        subject_id: 'subject-1',
        class_section_id: 'cs-b',
        deleted_at: null,
      },
    ],
    student_enrollments: [
      {
        id: 'en-a',
        tenant_id: T1,
        student_id: ID.studentA,
        class_section_id: 'cs-a',
        term_id: 'term-1',
        status: 'enrolled',
        deleted_at: null,
      },
      {
        id: 'en-b',
        tenant_id: T1,
        student_id: ID.studentB,
        class_section_id: 'cs-b',
        term_id: 'term-1',
        status: 'enrolled',
        deleted_at: null,
      },
    ],
    tenants: [{ id: T1, timezone: 'UTC' }],
    subjects: [
      { id: 'subject-1', tenant_id: T1 },
      { id: 'subject-t2', tenant_id: T2 },
    ],
    academic_years: [
      { id: 'ay-1', tenant_id: T1 },
      { id: 'ay-t2', tenant_id: T2 },
    ],
    ...slotSeed(),
  };
}

/** Term-scoped exam slots, their schools and the practice-test tables. */
function slotSeed(): Record<string, Row[]> {
  const slot = (id: string, org: string | null, staff: string | null) => ({
    id,
    tenant_id: T1,
    organization_id: org,
    term_id: 'term-1',
    course_id: 'course-1',
    exam_date: new Date('2026-06-01'),
    start_time: new Date('1970-01-01T09:00:00Z'),
    end_time: new Date('1970-01-01T11:00:00Z'),
    venue: `Hall ${id}`,
    invigilator_id: staff,
    deleted_at: null,
  });
  return {
    exam_timetable_slots: [
      slot(ID.slotA, SCHOOL_A, ID.staffA),
      slot(ID.slotB, SCHOOL_B, ID.staffB),
      slot(ID.slotUnfiled, null, null),
    ],
    organizations: [
      { id: SCHOOL_A, tenant_id: T1, type: 'school' },
      { id: SCHOOL_B, tenant_id: T1, type: 'school' },
      { id: SCHOOL_T2, tenant_id: T2, type: 'school' },
    ],
    profiles: [
      { id: `user-${T1}`, tenant_id: T1 },
      { id: `user-${T2}`, tenant_id: T2 },
    ],
    courses: [{ id: 'course-1', tenant_id: T1, course_code: 'C1' }],
    practice_test_results: [],
  };
}

/** A request as RolesGuard leaves it for a principal of the given schools. */
export function principal(
  tenant: string,
  scope: { tenantWide: boolean; organizationIds: string[] },
  roles: AppRole[] = ['admin'],
): RoleScopedRequest {
  return {
    user: { sub: `user-${tenant}`, tenant_id: tenant },
    organizationScope: scope,
    authorizedRoles: roles,
    userRoles: roles,
  };
}

export const adminA = () =>
  principal(T1, { tenantWide: false, organizationIds: [SCHOOL_A] });
export const teacherA = () =>
  principal(T1, { tenantWide: false, organizationIds: [SCHOOL_A] }, [
    'teacher',
  ]);
export const tenantAdmin = () =>
  principal(T1, { tenantWide: true, organizationIds: [] });
export const adminAB = () =>
  principal(T1, { tenantWide: false, organizationIds: [SCHOOL_A, SCHOOL_B] });
export const adminT2 = () =>
  principal(T2, { tenantWide: false, organizationIds: [SCHOOL_T2] });

export async function buildWorld() {
  const double = new ExamsPrismaDouble(seed());
  const module = await Test.createTestingModule({
    controllers: [
      ExamsController,
      ExamsSessionsController,
      ExamsOperationsController,
      ExamsCompletenessController,
      ExamTimetableSlotsController,
    ],
    providers: [
      ExamTimetableSlotsService,
      PracticeTestResultsService,
      PracticeTestsService,
      ExamsService,
      ExamsSessionsService,
      ExamsSeatingService,
      ExamsReportsService,
      ExamsCompletenessService,
      ExamsPdfService,
      { provide: PrismaService, useValue: double.build() },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(ParentChildGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(StudentSchoolScopeGuard)
    .useValue({ canActivate: () => true })
    .compile();
  return {
    double,
    exams: module.get(ExamsController),
    sessions: module.get(ExamsSessionsController),
    operations: module.get(ExamsOperationsController),
    completeness: module.get(ExamsCompletenessController),
    slots: module.get(ExamTimetableSlotsController),
    pdf: module.get(ExamsPdfService),
  };
}
