import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import PDFDocument from 'pdfkit';

interface ReportCardData {
  student: {
    name: string;
    admission_number: string;
    class: string;
  };
  term: string;
  academic_year: string;
  grades: Array<{
    subject: string;
    score: number;
    grade: string;
    remarks?: string;
  }>;
  attendance: {
    present: number;
    absent: number;
    total: number;
  };
  teacherComments?: string;
  principalComments?: string;
}

@Injectable()
export class ReportCardsService {
  constructor(private prisma: PrismaService) {}

  async generateReportCard(
    studentId: string,
    termId: string,
    tenantId: string,
  ): Promise<Buffer> {
    // Fetch student data with enrollment info
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId },
      include: {
        student_enrollments: {
          include: {
            class_sections: true,
          },
          orderBy: { created_at: 'desc' },
          take: 1,
        },
      },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // Fetch term data for accurate term name and academic year
    const term = await this.prisma.terms.findFirst({
      where: { id: termId, tenant_id: tenantId },
      include: {
        academic_years: true,
      },
    });

    // Fetch grades for the term
    const grades = await this.prisma.grades.findMany({
      where: {
        student_id: studentId,
        tenant_id: tenantId,
        // Filter by assessment's term_id if grades don't have direct term_id
        assessments: {
          term_id: termId,
        },
      },
      include: {
        subjects: true,
        assessments: true,
      },
      take: 500,
    });

    // Fetch attendance entries scoped to the current term date range
    const attendanceEntries = await this.prisma.attendance_entries.findMany({
      where: {
        student_id: studentId,
        tenant_id: tenantId,
        ...(term?.start_date || term?.end_date
          ? {
              attendance_records: {
                date: {
                  ...(term.start_date ? { gte: new Date(term.start_date) } : {}),
                  ...(term.end_date ? { lte: new Date(term.end_date) } : {}),
                },
              },
            }
          : {}),
      },
      take: 1000,
    });

    // Get current class name from enrollment
    const currentClass =
      student.student_enrollments?.[0]?.class_sections?.name || 'N/A';

    const reportData: ReportCardData = {
      student: {
        name: `${student.first_name} ${student.last_name}`,
        admission_number: student.admission_number,
        class: currentClass,
      },
      term: term?.name || 'Term 1',
      academic_year:
        term?.academic_years?.name || new Date().getFullYear().toString(),
      grades: grades.map((g) => ({
        subject: g.subjects?.name || 'Unknown',
        score: Number(g.marks_obtained),
        grade:
          g.letter_grade ||
          this.calculateLetterGrade(Number(g.percentage || 0)),
        remarks: g.remarks || undefined,
      })),
      attendance: {
        present: attendanceEntries.filter((a) => a.status === 'present').length,
        absent: attendanceEntries.filter((a) => a.status === 'absent').length,
        total: attendanceEntries.length,
      },
    };

    return this.createPdf(reportData);
  }

  async generateBulkReportCards(
    classId: string,
    termId: string,
    tenantId: string,
  ): Promise<{ studentId: string; pdfBuffer: Buffer }[]> {
    // Get students enrolled in the class
    const enrollments = await this.prisma.student_enrollments.findMany({
      where: {
        class_section_id: classId,
        tenant_id: tenantId,
        status: 'enrolled',
      },
      include: {
        students: { select: { id: true, first_name: true, last_name: true } },
      },
      take: 500,
    });

    const results: { studentId: string; pdfBuffer: Buffer }[] = [];
    for (const enrollment of enrollments) {
      const pdf = await this.generateReportCard(
        enrollment.student_id,
        termId,
        tenantId,
      );
      results.push({
        studentId: enrollment.student_id,
        pdfBuffer: pdf,
      });
    }

    return results;
  }

  private createPdf(data: ReportCardData): Promise<Buffer> {
    return new Promise<Buffer>((resolve, reject) => {
      try {
        const doc = new PDFDocument({ margin: 50 });
        const chunks: Buffer[] = [];

        doc.on('data', (chunk: Buffer) => chunks.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);

        // Header
        doc
          .fontSize(24)
          .font('Helvetica-Bold')
          .text('STUDENT REPORT CARD', { align: 'center' });
        doc.moveDown(0.5);
        doc
          .fontSize(12)
          .font('Helvetica')
          .text(`${data.academic_year} - ${data.term}`, { align: 'center' });
        doc.moveDown(1);

        // Divider line
        doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
        doc.moveDown(0.5);

        // Student Information Section
        doc.fontSize(14).font('Helvetica-Bold').text('Student Information');
        doc.moveDown(0.3);
        doc.fontSize(11).font('Helvetica');
        doc.text(`Student Name: ${data.student.name}`);
        doc.text(`Admission Number: ${data.student.admission_number}`);
        doc.text(`Class: ${data.student.class}`);
        doc.moveDown(1);

        // Divider line
        doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
        doc.moveDown(0.5);

        // Academic Performance Section
        doc.fontSize(14).font('Helvetica-Bold').text('Academic Performance');
        doc.moveDown(0.5);

        // Grades Table Header
        const tableTop = doc.y;
        const col1 = 50;
        const col2 = 250;
        const col3 = 350;
        const col4 = 420;
        const rowHeight = 20;

        doc.fontSize(10).font('Helvetica-Bold');
        doc.text('Subject', col1, tableTop);
        doc.text('Score', col2, tableTop);
        doc.text('Grade', col3, tableTop);
        doc.text('Remarks', col4, tableTop);

        // Draw header line
        doc
          .moveTo(50, tableTop + 15)
          .lineTo(550, tableTop + 15)
          .stroke();

        // Grades Table Rows
        let currentY = tableTop + rowHeight;
        doc.font('Helvetica').fontSize(10);

        if (data.grades.length === 0) {
          doc.text('No grades recorded for this term', col1, currentY);
          currentY += rowHeight;
        } else {
          for (const grade of data.grades) {
            doc.text(grade.subject, col1, currentY, { width: 180 });
            doc.text(grade.score.toString(), col2, currentY);
            doc.text(grade.grade, col3, currentY);
            doc.text(grade.remarks || '-', col4, currentY, { width: 120 });
            currentY += rowHeight;
          }
        }

        // Calculate summary
        const totalScore = data.grades.reduce((sum, g) => sum + g.score, 0);
        const average =
          data.grades.length > 0 ? totalScore / data.grades.length : 0;

        doc.moveDown(1);
        doc.y = currentY + 10;

        // Summary Section
        doc.fontSize(12).font('Helvetica-Bold');
        doc.text(`Total Score: ${totalScore}`, 50);
        doc.text(`Average: ${average.toFixed(1)}%`, 50);
        doc.text(`Overall Grade: ${this.calculateLetterGrade(average)}`, 50);
        doc.moveDown(1);

        // Divider line
        doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
        doc.moveDown(0.5);

        // Attendance Section
        doc.fontSize(14).font('Helvetica-Bold').text('Attendance Record');
        doc.moveDown(0.3);
        doc.fontSize(11).font('Helvetica');
        doc.text(`Days Present: ${data.attendance.present}`);
        doc.text(`Days Absent: ${data.attendance.absent}`);
        doc.text(`Total Days: ${data.attendance.total}`);
        if (data.attendance.total > 0) {
          const attendanceRate = (
            (data.attendance.present / data.attendance.total) *
            100
          ).toFixed(1);
          doc.text(`Attendance Rate: ${attendanceRate}%`);
        }
        doc.moveDown(1);

        // Divider line
        doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
        doc.moveDown(0.5);

        // Comments Section
        doc.fontSize(14).font('Helvetica-Bold').text('Comments');
        doc.moveDown(0.3);
        doc.fontSize(11).font('Helvetica');
        doc.text(
          `Teacher's Comments: ${data.teacherComments || 'No comments provided.'}`,
        );
        doc.moveDown(0.3);
        doc.text(
          `Principal's Comments: ${data.principalComments || 'No comments provided.'}`,
        );
        doc.moveDown(1);

        // Signature Section
        doc.moveDown(2);
        doc.fontSize(10).font('Helvetica');
        doc.text('_________________________', 50, doc.y);
        doc.text('_________________________', 350, doc.y - 12);
        doc.moveDown(0.3);
        doc.text("Class Teacher's Signature", 50);
        doc.text("Principal's Signature", 350, doc.y - 12);

        // Footer
        doc.moveDown(2);
        doc.fontSize(8).font('Helvetica').fillColor('gray');
        doc.text(
          `Generated on ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`,
          { align: 'center' },
        );

        doc.end();
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  private calculateLetterGrade(percentage: number): string {
    if (percentage >= 90) return 'A';
    if (percentage >= 80) return 'B';
    if (percentage >= 70) return 'C';
    if (percentage >= 60) return 'D';
    if (percentage >= 50) return 'E';
    return 'F';
  }
}
