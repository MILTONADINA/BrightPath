import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class TeacherService {
  constructor(private prisma: PrismaService) {}

  private async getStaffId(userId: string, tenantId: string): Promise<string> {
    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!staff)
      throw new NotFoundException('Teacher record not found for user');
    return staff.id;
  }

  async getStaffRecord(userId: string, tenantId: string) {
    return this.prisma.staff.findFirst({
      where: { user_id: userId, tenant_id: tenantId, deleted_at: null },
      include: { profiles: true },
    });
  }

  async getTeacherClasses(userId: string, tenantId: string) {
    const staffId = await this.getStaffId(userId, tenantId);
    const entries = await this.prisma.timetable_entries.findMany({
      where: { teacher_id: staffId, tenant_id: tenantId },
      select: {
        class_section_id: true,
        subject_id: true,
        class_sections: {
          select: {
            id: true,
            name: true,
            grade_levels: { select: { name: true } },
          },
        },
        subjects: { select: { id: true, name: true, code: true } },
      },
      distinct: ['class_section_id', 'subject_id'],
      take: 100,
    });
    return entries;
  }

  async getTimetable(userId: string, tenantId: string, date?: string) {
    const staffId = await this.getStaffId(userId, tenantId);
    const dayOfWeek = date
      ? new Date(date).toLocaleDateString('en-US', { weekday: 'long' })
      : new Date().toLocaleDateString('en-US', { weekday: 'long' });

    const entries = await this.prisma.timetable_entries.findMany({
      where: { teacher_id: staffId, tenant_id: tenantId, day_of_week: dayOfWeek },
      include: {
        class_sections: { select: { name: true } },
        subjects: { select: { name: true } },
      },
      orderBy: { start_time: 'asc' },
      take: 100,
    });
    return entries;
  }

  async getTeacherStats(userId: string, tenantId: string) {
    const staffId = await this.getStaffId(userId, tenantId);

    const classCount = await this.prisma.timetable_entries
      .groupBy({
        by: ['class_section_id'],
        where: { teacher_id: staffId, tenant_id: tenantId },
        _count: true,
      })
      .then((r) => r.length);

    const classes = await this.prisma.timetable_entries.findMany({
      where: { teacher_id: staffId, tenant_id: tenantId },
      select: { class_section_id: true },
      distinct: ['class_section_id'],
      take: 100,
    });

    const studentCount = await this.prisma.student_enrollments.count({
      where: {
        class_section_id: { in: classes.map((c) => c.class_section_id) },
        tenant_id: tenantId,
        status: 'enrolled',
      },
    });

    const pendingAssignments = await this.prisma.assignment_submissions.count({
      where: { lms_assignments: { created_by: userId, tenant_id: tenantId }, status: 'pending' },
    });

    const today = new Date().toLocaleDateString('en-US', { weekday: 'long' });
    const upcomingClasses = await this.prisma.timetable_entries.count({
      where: { teacher_id: staffId, tenant_id: tenantId, day_of_week: today },
    });

    return { classCount, studentCount, pendingAssignments, upcomingClasses };
  }

  async getLMSStats(userId: string, tenantId: string) {
    const assignments = await this.prisma.lms_assignments.count({
      where: { created_by: userId, tenant_id: tenantId },
    });
    const pendingSubmissions = await this.prisma.assignment_submissions.count({
      where: { lms_assignments: { created_by: userId, tenant_id: tenantId }, status: 'pending' },
    });
    return { assignments, pendingSubmissions, forumPosts: 0, materials: 0 };
  }

  async getTeacherAssignments(userId: string, tenantId: string) {
    return this.prisma.lms_assignments.findMany({
      where: { created_by: userId, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      include: {
        classes: { select: { name: true } },
        subjects: { select: { name: true } },
      },
      take: 100,
    });
  }

  async getClassEnrollments(classId: string, tenantId: string) {
    return this.prisma.student_enrollments.findMany({
      where: { class_section_id: classId, tenant_id: tenantId, status: 'enrolled' },
      include: {
        students: { include: { profiles: { select: { full_name: true } } } },
      },
      take: 100,
    });
  }

  async getClassGrades(classId: string, subjectId: string, tenantId: string, termId?: string) {
    const where: Prisma.gradesWhereInput = {
      class_section_id: classId,
      subject_id: subjectId,
      tenant_id: tenantId,
    };
    if (termId) where.term_id = termId;
    return this.prisma.grades.findMany({
      where,
      include: { students: { include: { profiles: true } } },
      take: 100,
    });
  }

  getTeacherMaterials(_userId: string): unknown[] {
    return [];
  }

  async getRecentAssignments(userId: string, tenantId: string, limit = 5) {
    return this.prisma.lms_assignments.findMany({
      where: { created_by: userId, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: limit,
    });
  }

  async getRecentSubmissions(userId: string, tenantId: string, limit = 10) {
    return this.prisma.assignment_submissions.findMany({
      where: { lms_assignments: { created_by: userId, tenant_id: tenantId } },
      orderBy: { submitted_at: 'desc' },
      take: limit,
      include: {
        lms_assignments: { select: { title: true } },
        students: { include: { profiles: { select: { full_name: true } } } },
      },
    });
  }

  async getCurrentTerm(tenantId: string) {
    const now = new Date();
    return this.prisma.terms.findFirst({
      where: {
        tenant_id: tenantId,
        start_date: { lte: now },
        end_date: { gte: now },
      },
      orderBy: { start_date: 'desc' },
    });
  }

  // ============================================
  // STUDENTS
  // ============================================

  async getTeacherStudents(userId: string, tenantId: string) {
    const staffId = await this.getStaffId(userId, tenantId);
    const classes = await this.prisma.timetable_entries.findMany({
      where: { teacher_id: staffId, tenant_id: tenantId },
      select: { class_section_id: true },
      distinct: ['class_section_id'],
      take: 100,
    });
    const classIds = classes.map((c) => c.class_section_id);
    return this.prisma.student_enrollments.findMany({
      where: { class_section_id: { in: classIds }, tenant_id: tenantId, status: 'enrolled' },
      include: {
        students: { include: { profiles: { select: { full_name: true } } } },
        class_sections: { select: { name: true } },
      },
      take: 100,
    });
  }

  // ============================================
  // HOMEWORK
  // ============================================

  async getHomework(userId: string, tenantId: string, classId?: string) {
    const where: Prisma.lms_assignmentsWhereInput = { created_by: userId, tenant_id: tenantId };
    if (classId) where.class_id = classId;
    return this.prisma.lms_assignments.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async createHomework(data: {
    title: string;
    description?: string;
    class_id: string;
    subject_id: string;
    due_date?: string;
    created_by: string;
    tenant_id: string;
  }) {
    return this.prisma.lms_assignments.create({
      data: {
        title: data.title,
        description: data.description ?? '',
        class_id: data.class_id,
        subject_id: data.subject_id,
        due_date: data.due_date ? new Date(data.due_date) : null,
        created_by: data.created_by,
        tenant_id: data.tenant_id,
      },
    });
  }

  // ============================================
  // MY CLASSES EXTENDED
  // ============================================

  async getMyClasses(userId: string, tenantId: string) {
    const staffId = await this.getStaffId(userId, tenantId);
    const entries = await this.prisma.timetable_entries.findMany({
      where: { teacher_id: staffId, tenant_id: tenantId },
      select: {
        class_section_id: true,
        subject_id: true,
        class_sections: {
          select: {
            id: true,
            name: true,
            grade_levels: { select: { name: true } },
            _count: { select: { student_enrollments: true } },
          },
        },
        subjects: { select: { id: true, name: true } },
      },
      distinct: ['class_section_id', 'subject_id'],
      take: 100,
    });
    return entries.map((e) => ({
      class_id: e.class_section_id,
      class_name: e.class_sections?.name,
      subject_id: e.subject_id,
      subject_name: e.subjects?.name,
      grade_level_name: e.class_sections?.grade_levels?.name,
      student_count: e.class_sections?._count?.student_enrollments ?? 0,
    }));
  }

  async getClassRoster(classId: string, tenantId: string) {
    const enrollments = await this.prisma.student_enrollments.findMany({
      where: { class_section_id: classId, tenant_id: tenantId, status: 'enrolled' },
      include: {
        students: { include: { profiles: { select: { full_name: true } } } },
      },
      take: 100,
    });
    return enrollments.map((e) => ({
      id: e.id,
      student_id: e.student_id,
      name: e.students?.profiles?.full_name ?? '',
      admission_number: e.students?.admission_number,
    }));
  }

  // ============================================
  // SUBJECTS / COURSES
  // ============================================

  async getTeacherSubjects(userId: string, tenantId: string) {
    const staffId = await this.getStaffId(userId, tenantId);
    const entries = await this.prisma.timetable_entries.findMany({
      where: { teacher_id: staffId, tenant_id: tenantId },
      select: {
        subject_id: true,
        subjects: { select: { id: true, name: true } },
      },
      distinct: ['subject_id'],
      take: 100,
    });
    return entries.map((e) => ({ id: e.subject_id, name: e.subjects?.name }));
  }

  async getTeacherCourses(userId: string, tenantId: string) {
    const staffId = await this.getStaffId(userId, tenantId);
    const entries = await this.prisma.timetable_entries.findMany({
      where: { teacher_id: staffId, tenant_id: tenantId },
      select: {
        subject_id: true,
        subjects: { select: { id: true, name: true } },
        class_section_id: true,
        class_sections: { select: { id: true, name: true } },
      },
      distinct: ['subject_id'],
      take: 100,
    });
    const map = new Map<
      string,
      {
        course_id: string;
        course_name: string;
        classes: { id: string; name: string }[];
      }
    >();
    for (const e of entries) {
      if (!e.subject_id) continue;
      if (!map.has(e.subject_id)) {
        map.set(e.subject_id, {
          course_id: e.subject_id,
          course_name: e.subjects?.name ?? '',
          classes: [],
        });
      }
      if (e.class_section_id && e.class_sections) {
        map.get(e.subject_id)!.classes.push({
          id: e.class_section_id,
          name: e.class_sections.name,
        });
      }
    }
    return Array.from(map.values());
  }

  // ============================================
  // CLASSES & SUBJECTS COMBINED
  // ============================================

  async getClassesAndSubjects(userId: string, tenantId: string) {
    const staffId = await this.getStaffId(userId, tenantId);
    const entries = await this.prisma.timetable_entries.findMany({
      where: { teacher_id: staffId, tenant_id: tenantId },
      select: {
        class_section_id: true,
        class_sections: { select: { id: true, name: true } },
        subject_id: true,
        subjects: { select: { id: true, name: true } },
      },
      take: 100,
    });
    const classesMap = new Map<string, { id: string; name: string }>();
    const subjectsMap = new Map<string, { id: string; name: string }>();
    for (const e of entries) {
      if (e.class_section_id && e.class_sections) {
        classesMap.set(e.class_section_id, {
          id: e.class_section_id,
          name: e.class_sections.name,
        });
      }
      if (e.subject_id && e.subjects) {
        subjectsMap.set(e.subject_id, {
          id: e.subject_id,
          name: e.subjects.name,
        });
      }
    }
    return {
      classes: Array.from(classesMap.values()),
      subjects: Array.from(subjectsMap.values()),
    };
  }

  // ============================================
  // ASSESSMENTS
  // ============================================

  async getTeacherAssessments(userId: string, tenantId: string) {
    // Assessments don't have created_by - fetch by tenant or term
    const staff = await this.getStaffRecord(userId, tenantId);
    if (!staff) return [];
    return this.prisma.assessments.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      include: {
        classes: { select: { name: true } },
        subjects: { select: { name: true } },
      },
      take: 100,
    });
  }

  async createAssessment(data: {
    title: string;
    type: string;
    class_id: string;
    subject_id: string;
    date?: string;
    max_marks?: number;
    tenant_id: string;
    term_id?: string;
  }) {
    return this.prisma.assessments.create({
      data: {
        name: data.title,
        type: data.type,
        class_section_id: data.class_id,
        subject_id: data.subject_id,
        due_date: data.date ? new Date(data.date) : null,
        max_marks: data.max_marks ?? 100,
        tenant_id: data.tenant_id,
        term_id: data.term_id,
      },
    });
  }

  async deleteAssessment(assessmentId: string, tenantId: string) {
    return this.prisma.assessments.deleteMany({ where: { id: assessmentId, tenant_id: tenantId } });
  }

  async getAssessmentDetail(assessmentId: string, tenantId: string) {
    return this.prisma.assessments.findFirst({
      where: { id: assessmentId, tenant_id: tenantId },
      include: {
        classes: { select: { name: true } },
        subjects: { select: { name: true } },
      },
    });
  }

  async getAssessmentRoster(assessmentId: string, tenantId: string) {
    const assessment = await this.prisma.assessments.findFirst({
      where: { id: assessmentId, tenant_id: tenantId },
      select: { class_section_id: true },
    });
    if (!assessment?.class_section_id) return { students: [] };

    const enrollments = await this.prisma.student_enrollments.findMany({
      where: {
        class_section_id: assessment.class_section_id,
        tenant_id: tenantId,
        status: 'enrolled',
      },
      include: {
        students: { include: { profiles: { select: { full_name: true } } } },
      },
      take: 100,
    });

    const grades = await this.prisma.grades.findMany({
      where: { assessment_id: assessmentId, tenant_id: tenantId },
      take: 100,
    });
    const gradeMap = new Map(grades.map((g) => [g.student_id, g]));

    return {
      students: enrollments.map((e) => ({
        id: e.id,
        student_id: e.student_id,
        name: e.students?.profiles?.full_name ?? '',
        admission_number: e.students?.admission_number,
        marks: gradeMap.get(e.student_id)?.marks_obtained?.toNumber(),
        grade: gradeMap.get(e.student_id)?.letter_grade,
      })),
    };
  }

  async saveGrades(
    assessmentId: string,
    grades: { student_id: string; marks: number; grade?: string }[],
    enteredBy: string,
    tenantId: string,
  ) {
    const assessment = await this.prisma.assessments.findFirst({
      where: { id: assessmentId, tenant_id: tenantId },
    });
    if (!assessment) throw new NotFoundException('Assessment not found');
    if (
      !assessment.term_id ||
      !assessment.subject_id ||
      !assessment.class_section_id
    ) {
      throw new NotFoundException('Assessment missing required fields');
    }

    // Batch upsert grades in a single transaction instead of N individual upserts
    const subjectId = assessment.subject_id!;
    const termId = assessment.term_id!;
    const classSectionId = assessment.class_section_id!;

    await this.prisma.$transaction(
      grades.map((g) =>
        this.prisma.grades.upsert({
          where: {
            student_id_subject_id_assessment_id_term_id: {
              student_id: g.student_id,
              subject_id: subjectId,
              assessment_id: assessmentId,
              term_id: termId,
            },
          },
          update: { marks_obtained: g.marks, letter_grade: g.grade },
          create: {
            student_id: g.student_id,
            assessment_id: assessmentId,
            tenant_id: assessment.tenant_id,
            subject_id: subjectId,
            term_id: termId,
            class_section_id: classSectionId,
            marks_obtained: g.marks,
            max_marks: assessment.max_marks,
            letter_grade: g.grade,
            entered_by: enteredBy,
          },
        }),
      ),
    );
    return { success: true };
  }

  // ============================================
  // ANALYTICS
  // ============================================

  async getAnalyticsClasses(userId: string, tenantId: string) {
    return this.getMyClasses(userId, tenantId);
  }

  async getAnalyticsPerformance(userId: string, tenantId: string) {
    const classes = await this.getMyClasses(userId, tenantId);
    if (classes.length === 0) return [];

    const classIds = classes.map((c) => c.class_id);

    // Single query to fetch all grades for all the teacher's classes
    const allGrades = await this.prisma.grades.findMany({
      where: {
        class_section_id: { in: classIds },
        tenant_id: tenantId,
      },
      take: 500,
    });

    // Group grades by class_id + subject_id in memory
    const gradesByKey = new Map<string, typeof allGrades>();
    for (const g of allGrades) {
      const key = `${g.class_section_id}|${g.subject_id}`;
      if (!gradesByKey.has(key)) gradesByKey.set(key, []);
      gradesByKey.get(key)!.push(g);
    }

    const results: Array<{ class_id: string; average_score: number; pass_rate: number }> = [];
    for (const c of classes) {
      const grades = gradesByKey.get(`${c.class_id}|${c.subject_id}`) ?? [];
      const total = grades.length;
      const avgScore =
        total > 0
          ? grades.reduce(
              (a, g) => a + (g.marks_obtained?.toNumber() ?? 0),
              0,
            ) / total
          : 0;
      const passRate =
        total > 0
          ? (grades.filter((g) => (g.marks_obtained?.toNumber() ?? 0) >= 50)
              .length /
              total) *
            100
          : 0;
      results.push({
        class_id: c.class_id,
        average_score: avgScore,
        pass_rate: passRate,
      });
    }
    return results;
  }

  async getAssignmentStats(userId: string, tenantId: string) {
    const total = await this.prisma.lms_assignments.count({
      where: { created_by: userId, tenant_id: tenantId },
    });
    const graded = await this.prisma.assignment_submissions.count({
      where: { lms_assignments: { created_by: userId, tenant_id: tenantId }, status: 'graded' },
    });
    const pending = await this.prisma.assignment_submissions.count({
      where: { lms_assignments: { created_by: userId, tenant_id: tenantId }, status: 'pending' },
    });
    return { total, graded, pending };
  }

  // ============================================
  // PARENTS
  // ============================================

  async getClassParents(classId: string, tenantId: string) {
    const enrollments = await this.prisma.student_enrollments.findMany({
      where: { class_section_id: classId, tenant_id: tenantId, status: 'enrolled' },
      select: { student_id: true },
      take: 100,
    });
    const studentIds = enrollments.map((e) => e.student_id);
    const studentGuardians = await this.prisma.student_guardians.findMany({
      where: { student_id: { in: studentIds }, tenant_id: tenantId },
      include: { guardians: true },
      take: 100,
    });
    const parents = new Map<
      string,
      {
        id: string;
        user_id: string | null;
        full_name: string;
        email: string | null;
        phone: string;
      }
    >();
    for (const sg of studentGuardians) {
      const g = sg.guardians;
      if (!parents.has(g.id)) {
        parents.set(g.id, {
          id: g.id,
          user_id: g.user_id,
          full_name: `${g.first_name} ${g.last_name}`,
          email: g.email,
          phone: g.phone_primary,
        });
      }
    }
    return Array.from(parents.values());
  }

  async getAllParents(userId: string, tenantId: string) {
    const classes = await this.getMyClasses(userId, tenantId);
    const allParents = new Map<
      string,
      {
        id: string;
        user_id: string | null;
        full_name: string;
        email: string | null;
        phone: string;
      }
    >();
    for (const c of classes) {
      const parents = await this.getClassParents(c.class_id, tenantId);
      for (const p of parents) allParents.set(p.id, p);
    }
    return Array.from(allParents.values());
  }

  async getParentsByIds(ids: string[], tenantId: string) {
    if (!ids.length) return [];
    return this.prisma.guardians.findMany({
      where: { id: { in: ids }, tenant_id: tenantId },
      select: {
        id: true,
        user_id: true,
        first_name: true,
        last_name: true,
        email: true,
        phone_primary: true,
      },
      take: 100,
    });
  }

  // ============================================
  // CATs / TERM ASSESSMENTS
  // ============================================

  async getTermAssessments(tenantId: string) {
    return this.prisma.assessments.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, term_id: true, name: true, type: true },
      take: 100,
    });
  }

  async getCATs(classId: string, termId: string, tenantId: string) {
    return this.prisma.assessments.findMany({
      where: { class_section_id: classId, term_id: termId, tenant_id: tenantId, type: 'CAT' },
      take: 100,
    });
  }

  // ============================================
  // GRADE STATUS
  // ============================================

  async getGradeStatus(classId: string, subjectId: string, tenantId: string) {
    const total = await this.prisma.student_enrollments.count({
      where: { class_section_id: classId, tenant_id: tenantId, status: 'enrolled' },
    });
    const graded = await this.prisma.grades.count({
      where: { class_section_id: classId, subject_id: subjectId, tenant_id: tenantId },
    });
    return { graded, total };
  }

  async getClassStudentCount(classId: string, tenantId: string) {
    return this.prisma.student_enrollments.count({
      where: { class_section_id: classId, tenant_id: tenantId, status: 'enrolled' },
    });
  }
}
