import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import PDFDocument from 'pdfkit';

@Injectable()
export class ExamsService {
  constructor(private prisma: PrismaService) {}

  async createSession(
    data: Prisma.exam_sessionsUncheckedCreateInput,
    userId: string,
  ) {
    // Resolve organization/tenant if missing?
    // Assuming frontend sends ID.
    // data.created_by = userId; // if passing full data
    return this.prisma.exam_sessions.create({
      data: {
        ...data,
        created_by: userId,
        status: 'draft',
      },
    });
  }

  async findAllSessions(tenantId: string, academicYearId?: string) {
    const where: Prisma.exam_sessionsWhereInput = { tenant_id: tenantId };
    if (academicYearId) where.academic_year_id = academicYearId;

    const sessions = await this.prisma.exam_sessions.findMany({
      where,
      take: 100,
      orderBy: { start_date: 'desc' },
      include: {
        _count: { select: { exam_timetable_entries: true } },
      },
    });

    // Map _count to count property to match frontend expectation
    return sessions.map((s) => ({
      ...s,
      exam_timetable_entries: { count: s._count.exam_timetable_entries },
    }));
  }

  async findOneSession(id: string, tenantId: string) {
    return this.prisma.exam_sessions.findFirst({
      where: { id, tenant_id: tenantId },
    });
  }

  async updateSession(
    id: string,
    tenantId: string,
    data: Prisma.exam_sessionsUncheckedUpdateInput,
  ) {
    // Verify record belongs to tenant before updating
    const existing = await this.prisma.exam_sessions.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) {
      throw new BadRequestException('Exam session not found');
    }
    return this.prisma.exam_sessions.update({
      where: { id },
      data,
    });
  }

  async createTimetableEntry(
    data: Prisma.exam_timetable_entriesUncheckedCreateInput,
    tenantId: string,
  ) {
    return this.prisma.exam_timetable_entries.create({
      data: { ...data, tenant_id: tenantId },
    });
  }

  async getTimetable(sessionId: string, tenantId: string) {
    return this.prisma.exam_timetable_entries
      .findMany({
        where: { exam_session_id: sessionId, tenant_id: tenantId },
        take: 100,
        orderBy: [{ exam_date: 'asc' }, { start_time: 'asc' }],
        include: {
          subjects: true,
          grade_levels: true,
          _count: {
            select: { exam_seating: true, invigilator_assignments: true },
          },
        },
      })
      .then((entries) =>
        entries.map((e) => ({
          ...e,
          exam_seating: { count: e._count.exam_seating },
          invigilator_assignments: { count: e._count.invigilator_assignments },
        })),
      );
  }

  async getSeating(entryId: string, tenantId: string) {
    return this.prisma.exam_seating.findMany({
      where: { exam_timetable_entry_id: entryId, tenant_id: tenantId },
      take: 100,
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
      },
      orderBy: [
        { room: 'asc' },
        { seat_number: 'asc' }, // Assuming numeric string sort might be weird but acceptable
      ],
    });
  }

  async generateSeating(input: {
    exam_timetable_entry_id: string;
    student_ids: string[];
    rooms: Array<{
      name: string;
      capacity: number;
      rows: number;
      columns: number;
    }>;
  }) {
    // Logic copied from frontend and adapted
    // Need to fetch entry to get tenantId?
    const entry = await this.prisma.exam_timetable_entries.findUnique({
      where: { id: input.exam_timetable_entry_id },
    });
    if (!entry) throw new BadRequestException('Entry not found');

    const seatingPlan: Array<{ exam_timetable_entry_id: string; student_id: string; tenant_id: string; room: string; seat_number: string; row_number: number; column_number: number }> = [];
    let studentIndex = 0;

    for (const room of input.rooms) {
      let seatNumber = 1;

      for (let row = 1; row <= room.rows; row++) {
        for (let col = 1; col <= room.columns; col++) {
          if (studentIndex >= input.student_ids.length) break;

          seatingPlan.push({
            exam_timetable_entry_id: input.exam_timetable_entry_id,
            student_id: input.student_ids[studentIndex],
            tenant_id: entry.tenant_id,
            room: room.name,
            seat_number: seatNumber.toString(),
            row_number: row,
            column_number: col,
          });

          seatNumber++;
          studentIndex++;
        }
        if (studentIndex >= input.student_ids.length) break;
      }
      if (studentIndex >= input.student_ids.length) break;
    }

    await this.prisma.exam_seating.createMany({
      data: seatingPlan,
    });

    return this.getSeating(input.exam_timetable_entry_id, entry.tenant_id);
  }

  async getStudentSeating(studentId: string, examSessionId: string, tenantId: string) {
    return this.prisma.exam_seating.findMany({
      where: {
        student_id: studentId,
        tenant_id: tenantId,
        exam_timetable_entries: {
          exam_session_id: examSessionId,
        },
      },
      take: 100,
      include: {
        exam_timetable_entries: {
          include: {
            subjects: true,
            exam_sessions: true,
          },
        },
      },
    });
  }

  async assignInvigilator(data: {
    exam_timetable_entry_id: string;
    staff_id: string;
    room: string;
    role?: string;
    notes?: string;
    tenant_id: string;
  }) {
    return this.prisma.invigilator_assignments.create({
      data: {
        exam_timetable_entry_id: data.exam_timetable_entry_id,
        staff_id: data.staff_id,
        room: data.room,
        role: data.role || 'invigilator',
        notes: data.notes,
        tenant_id: data.tenant_id,
      },
    });
  }

  async getInvigilatorAssignments(entryId: string, tenantId: string) {
    return this.prisma.invigilator_assignments.findMany({
      where: { exam_timetable_entry_id: entryId, tenant_id: tenantId },
      take: 100,
      include: {
        staff: {
          include: {
            users: {
              select: { first_name: true, last_name: true },
            },
          },
        },
      },
    });
  }

  async getStaffSchedule(staffId: string, examSessionId: string, tenantId: string) {
    return this.prisma.invigilator_assignments.findMany({
      where: {
        staff_id: staffId,
        tenant_id: tenantId,
        exam_timetable_entries: {
          exam_session_id: examSessionId,
        },
      },
      take: 100,
      include: {
        exam_timetable_entries: {
          include: {
            subjects: true,
            exam_sessions: true,
          },
        },
      },
      orderBy: {
        exam_timetable_entries: {
          exam_date: 'asc',
        },
      },
    });
  }

  async getStatistics(examSessionId: string, tenantId: string) {
    const entries = await this.prisma.exam_timetable_entries.findMany({
      where: { exam_session_id: examSessionId, tenant_id: tenantId },
      select: { id: true },
      take: 100,
    });

    const entryIds = entries.map((e) => e.id);

    const [seatingCount, invigilatorsCount] = await Promise.all([
      this.prisma.exam_seating.count({
        where: { exam_timetable_entry_id: { in: entryIds } },
      }),
      this.prisma.invigilator_assignments.count({
        where: { exam_timetable_entry_id: { in: entryIds } },
      }),
    ]);

    return {
      totalExams: entries.length,
      totalCandidates: seatingCount,
      totalInvigilators: invigilatorsCount,
    };
  }

  // ============= GRADE COMPLETENESS =============

  async getTerms(tenantId: string) {
    return this.prisma.terms.findMany({
      where: { tenant_id: tenantId },
      take: 100,
      select: { id: true, name: true, is_current: true, number: true },
      orderBy: { number: 'asc' },
    });
  }

  async getClasses(tenantId: string) {
    return this.prisma.classes.findMany({
      where: { tenant_id: tenantId, is_active: true },
      take: 100,
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  async getSubjects(tenantId: string) {
    return this.prisma.subjects.findMany({
      where: { tenant_id: tenantId },
      take: 100,
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  async getClassSections(tenantId: string) {
    return this.prisma.class_sections.findMany({
      where: { tenant_id: tenantId },
      take: 100,
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  async getGradeCompleteness(tenantId: string, termId: string) {
    // Get assessments for the term
    const assessments = await this.prisma.assessments.findMany({
      where: { tenant_id: tenantId, term_id: termId },
      select: { id: true, name: true, type: true },
      take: 200,
    });

    if (assessments.length === 0) return [];

    // Get all grades for these assessments
    const grades = await this.prisma.grades.findMany({
      where: {
        tenant_id: tenantId,
        assessment_id: { in: assessments.map((a) => a.id) },
      },
      select: {
        student_id: true,
        subject_id: true,
        assessment_id: true,
        class_section_id: true,
        class_sections: { select: { id: true, name: true } },
        subjects: { select: { id: true, name: true } },
      },
      take: 500,
    });

    // Get enrollments
    const enrollments = await this.prisma.student_enrollments.findMany({
      where: { tenant_id: tenantId, status: 'active' },
      select: { student_id: true, class_section_id: true },
      take: 500,
    });

    // Build completion data
    const completionMap = new Map<
      string,
      {
        assessment_id: string;
        assessment_name: string;
        assessment_type: string;
        class_section_id: string;
        class_name: string;
        subject_id: string;
        subject_name: string;
        total_students: number;
        graded_students: number;
        completion_rate: number;
        is_complete: boolean;
      }
    >();

    for (const assessment of assessments) {
      const assessmentGrades = grades.filter(
        (g) => g.assessment_id === assessment.id,
      );

      const classSubjectCombos = new Map<
        string,
        {
          classSectionId: string;
          className: string;
          subjectId: string;
          subjectName: string;
          gradedStudents: Set<string>;
        }
      >();

      for (const grade of assessmentGrades) {
        const key = `${grade.class_section_id}-${grade.subject_id}`;
        if (!classSubjectCombos.has(key)) {
          classSubjectCombos.set(key, {
            classSectionId: grade.class_section_id || '',
            className: grade.class_sections?.name || 'Unknown',
            subjectId: grade.subject_id || '',
            subjectName: grade.subjects?.name || 'Unknown',
            gradedStudents: new Set(),
          });
        }
        classSubjectCombos.get(key)?.gradedStudents.add(grade.student_id);
      }

      for (const [key, combo] of classSubjectCombos) {
        const classEnrollments = enrollments.filter(
          (e) => e.class_section_id === combo.classSectionId,
        );

        const totalStudents = classEnrollments.length || 1;
        const gradedStudents = combo.gradedStudents.size;
        const completionRate = Math.round(
          (gradedStudents / totalStudents) * 100,
        );

        completionMap.set(`${assessment.id}-${key}`, {
          assessment_id: assessment.id,
          assessment_name: assessment.name,
          assessment_type: assessment.type || 'unknown',
          class_section_id: combo.classSectionId,
          class_name: combo.className,
          subject_id: combo.subjectId,
          subject_name: combo.subjectName,
          total_students: totalStudents,
          graded_students: gradedStudents,
          completion_rate: completionRate,
          is_complete: gradedStudents >= totalStudents,
        });
      }
    }

    return Array.from(completionMap.values());
  }

  async getMissingGrades(
    tenantId: string,
    assessmentId: string,
    subjectId: string,
    classSectionId: string,
  ) {
    const enrollments = await this.prisma.student_enrollments.findMany({
      where: {
        tenant_id: tenantId,
        status: 'active',
        class_section_id: classSectionId,
      },
      select: {
        student_id: true,
        students: {
          select: {
            id: true,
            admission_number: true,
            profiles: { select: { full_name: true } },
          },
        },
      },
      take: 100,
    });

    const grades = await this.prisma.grades.findMany({
      where: {
        assessment_id: assessmentId,
        subject_id: subjectId,
        class_section_id: classSectionId,
      },
      select: { student_id: true },
      take: 100,
    });

    const gradedStudentIds = new Set(grades.map((g) => g.student_id));

    return enrollments
      .filter((e) => !gradedStudentIds.has(e.student_id))
      .map((e) => ({
        student_id: e.student_id,
        student_name: e.students?.profiles?.full_name || 'Unknown',
        admission_number: e.students?.admission_number || '',
      }));
  }

  async getExamReportStats(
    tenantId: string,
    termId: string,
    classId?: string,
    subjectId?: string,
  ) {
    const whereClause: {
      term_id: string;
      tenant_id: string;
      class_section_id?: string;
      course_id?: string;
    } = {
      term_id: termId,
      tenant_id: tenantId,
    };
    if (classId) whereClause.class_section_id = classId;
    if (subjectId) whereClause.course_id = subjectId;

    const assessments = await this.prisma.assessments.findMany({
      where: whereClause,
      select: { id: true, max_marks: true },
      take: 100,
    });

    if (assessments.length === 0) return null;

    const grades = await this.prisma.grades.findMany({
      where: {
        assessment_id: { in: assessments.map((a) => a.id) },
        tenant_id: tenantId,
      },
      select: { marks_obtained: true, assessment_id: true },
      take: 100,
    });

    if (grades.length === 0) return null;

    // Calculate statistics
    const assessmentMaxMarks = new Map(
      assessments.map((a) => [a.id, Number(a.max_marks) || 100]),
    );

    const scores = grades.map((g) => {
      const score = Number(g.marks_obtained || 0);
      const total = assessmentMaxMarks.get(g.assessment_id) || 100;
      return total > 0 ? (score / total) * 100 : 0;
    });

    const average = scores.reduce((sum, s) => sum + s, 0) / scores.length;
    const highest = Math.max(...scores);
    const lowest = Math.min(...scores);
    const passed = scores.filter((s) => s >= 50).length;
    const failed = scores.length - passed;

    return {
      totalStudents: scores.length,
      averageScore: Math.round(average * 10) / 10,
      highestScore: Math.round(highest * 10) / 10,
      lowestScore: Math.round(lowest * 10) / 10,
      passRate: Math.round((passed / scores.length) * 100),
      passed,
      failed,
    };
  }

  async generatePdfReport(
    tenantId: string,
    termId: string,
    classId?: string,
    courseId?: string,
  ) {
    // Get term info
    const term = await this.prisma.terms.findUnique({
      where: { id: termId },
      select: { id: true, name: true },
    });

    // Get assessments
    const whereClause: {
      term_id: string;
      tenant_id: string;
      class_section_id?: string;
      course_id?: string;
    } = {
      term_id: termId,
      tenant_id: tenantId,
    };
    if (classId) whereClause.class_section_id = classId;
    if (courseId) whereClause.course_id = courseId;

    const assessments = await this.prisma.assessments.findMany({
      where: whereClause,
      select: {
        id: true,
        name: true,
        type: true,
        max_marks: true,
      },
      take: 100,
    });

    if (assessments.length === 0) {
      return {
        data: null,
        message: 'No assessments found for the given filters',
      };
    }

    // Get grades
    const grades = await this.prisma.grades.findMany({
      where: {
        assessment_id: { in: assessments.map((a) => a.id) },
        tenant_id: tenantId,
      },
      take: 100,
      include: {
        students: {
          select: {
            id: true,
            admission_number: true,
            profiles: { select: { full_name: true } },
          },
        },
        subjects: { select: { id: true, name: true } },
        assessments: { select: { id: true, name: true, max_marks: true } },
      },
    });

    // Calculate statistics
    const assessmentMaxMarks = new Map(
      assessments.map((a) => [a.id, Number(a.max_marks) || 100]),
    );

    const scores = grades.map((g) => {
      const score = Number(g.marks_obtained || 0);
      const total = assessmentMaxMarks.get(g.assessment_id) || 100;
      return total > 0 ? (score / total) * 100 : 0;
    });

    const stats =
      scores.length > 0
        ? {
            totalStudents: scores.length,
            averageScore:
              Math.round(
                (scores.reduce((sum, s) => sum + s, 0) / scores.length) * 10,
              ) / 10,
            highestScore: Math.round(Math.max(...scores) * 10) / 10,
            lowestScore: Math.round(Math.min(...scores) * 10) / 10,
            passRate: Math.round(
              (scores.filter((s) => s >= 50).length / scores.length) * 100,
            ),
          }
        : null;

    // Generate actual PDF report
    const pdfBuffer = await this.createExamPdf({
      term: term ? { id: term.id, name: term.name } : null,
      filters: { classId: classId ?? null, courseId: courseId ?? null },
      assessments,
      grades,
      stats,
    });

    return {
      pdf: pdfBuffer.toString('base64'),
      contentType: 'application/pdf',
      filename: `exam-report-${term?.name ?? 'unknown'}-${new Date().toISOString().slice(0, 10)}.pdf`,
      statistics: stats,
      generatedAt: new Date().toISOString(),
    };
  }

  private createExamPdf(data: {
    term: { id: string; name: string } | null;
    filters: { classId: string | null; courseId: string | null };
    assessments: Array<{ id: string; name: string; type: string | null; max_marks: unknown }>;
    grades: Array<{
      marks_obtained: unknown;
      assessment_id: string;
      students: { id: string; admission_number: string; profiles: { full_name: string | null } | null } | null;
      subjects: { id: string; name: string } | null;
      assessments: { id: string; name: string; max_marks: unknown } | null;
    }>;
    stats: {
      totalStudents: number;
      averageScore: number;
      highestScore: number;
      lowestScore: number;
      passRate: number;
    } | null;
  }): Promise<Buffer> {
    return new Promise<Buffer>((resolve, reject) => {
      try {
        const doc = new PDFDocument({ margin: 50 });
        const chunks: Buffer[] = [];

        doc.on('data', (chunk: Buffer) => chunks.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);

        // Header
        doc.fontSize(22).font('Helvetica-Bold').text('EXAM REPORT', { align: 'center' });
        doc.moveDown(0.5);
        doc.fontSize(12).font('Helvetica').text(
          `Term: ${data.term?.name ?? 'N/A'}`,
          { align: 'center' },
        );
        doc.fontSize(10).text(
          `Generated: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`,
          { align: 'center' },
        );
        doc.moveDown(1);

        // Divider
        doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
        doc.moveDown(0.5);

        // Statistics summary
        if (data.stats) {
          doc.fontSize(14).font('Helvetica-Bold').text('Summary Statistics');
          doc.moveDown(0.3);
          doc.fontSize(11).font('Helvetica');
          doc.text(`Total Students: ${data.stats.totalStudents}`);
          doc.text(`Average Score: ${data.stats.averageScore}%`);
          doc.text(`Highest Score: ${data.stats.highestScore}%`);
          doc.text(`Lowest Score: ${data.stats.lowestScore}%`);
          doc.text(`Pass Rate: ${data.stats.passRate}%`);
          doc.moveDown(1);
        }

        // Divider
        doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
        doc.moveDown(0.5);

        // Assessments list
        doc.fontSize(14).font('Helvetica-Bold').text('Assessments');
        doc.moveDown(0.3);
        doc.fontSize(10).font('Helvetica');
        for (const assessment of data.assessments) {
          doc.text(`- ${assessment.name} (${assessment.type ?? 'N/A'}, Max: ${assessment.max_marks ?? 100})`);
        }
        doc.moveDown(1);

        // Divider
        doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
        doc.moveDown(0.5);

        // Student grades table
        doc.fontSize(14).font('Helvetica-Bold').text('Student Results');
        doc.moveDown(0.5);

        const col1 = 50;
        const col2 = 200;
        const col3 = 320;
        const col4 = 410;
        const col5 = 480;
        const rowHeight = 18;

        // Table header
        doc.fontSize(9).font('Helvetica-Bold');
        doc.text('Student', col1, doc.y);
        doc.text('Adm No.', col2, doc.y - 9 /* same line */);
        doc.text('Subject', col3, doc.y - 9);
        doc.text('Score', col4, doc.y - 9);
        doc.text('%', col5, doc.y - 9);
        doc.moveDown(0.2);
        doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();

        // Table rows
        let currentY = doc.y + 5;
        doc.font('Helvetica').fontSize(8);

        for (const grade of data.grades) {
          if (currentY > 720) {
            doc.addPage();
            currentY = 50;
          }

          const studentName = grade.students?.profiles?.full_name ?? 'Unknown';
          const admNo = grade.students?.admission_number ?? '-';
          const subjectName = grade.subjects?.name ?? '-';
          const marks = Number(grade.marks_obtained ?? 0);
          const maxMarks = Number(grade.assessments?.max_marks ?? 100);
          const pct = maxMarks > 0 ? ((marks / maxMarks) * 100).toFixed(1) : '0.0';

          doc.text(studentName, col1, currentY, { width: 140 });
          doc.text(admNo, col2, currentY, { width: 110 });
          doc.text(subjectName, col3, currentY, { width: 80 });
          doc.text(marks.toString(), col4, currentY);
          doc.text(`${pct}%`, col5, currentY);

          currentY += rowHeight;
        }

        if (data.grades.length === 0) {
          doc.text('No grades recorded.', col1, currentY);
        }

        // Footer
        doc.moveDown(3);
        doc.fontSize(8).font('Helvetica').fillColor('gray');
        doc.text('BrightPath Education Management System', { align: 'center' });

        doc.end();
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }
}
