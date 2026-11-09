import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';

export interface ReportCardData {
  student: {
    name: string;
    admission_number: string;
    class: string;
  };
  term: string;
  academic_year: string;
  grades: Array<{
    subject: string;
    score: number | null;
    grade: string;
    remarks?: string;
  }>;
  overallGrade?: string;
  attendance: {
    present: number;
    absent: number;
    total: number;
  };
  teacherComments?: string;
  principalComments?: string;
}

@Injectable()
export class ReportCardsPdfService {
  calculateLetterGrade(percentage: number): string {
    if (percentage >= 90) return 'A';
    if (percentage >= 80) return 'B';
    if (percentage >= 70) return 'C';
    if (percentage >= 60) return 'D';
    if (percentage >= 50) return 'E';
    return 'F';
  }

  createPdf(data: ReportCardData, timezone = 'UTC'): Promise<Buffer> {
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

        doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
        doc.moveDown(0.5);

        // Student Information
        doc.fontSize(14).font('Helvetica-Bold').text('Student Information');
        doc.moveDown(0.3);
        doc.fontSize(11).font('Helvetica');
        doc.text(`Student Name: ${data.student.name}`);
        doc.text(`Admission Number: ${data.student.admission_number}`);
        doc.text(`Class: ${data.student.class}`);
        doc.moveDown(1);

        doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
        doc.moveDown(0.5);

        // Academic Performance
        doc.fontSize(14).font('Helvetica-Bold').text('Academic Performance');
        doc.moveDown(0.5);

        const tableTop = doc.y;
        const col1 = 50,
          col2 = 250,
          col3 = 350,
          col4 = 420;
        const rowHeight = 20;

        doc.fontSize(10).font('Helvetica-Bold');
        doc.text('Subject', col1, tableTop);
        doc.text('Score', col2, tableTop);
        doc.text('Grade', col3, tableTop);
        doc.text('Remarks', col4, tableTop);
        doc
          .moveTo(50, tableTop + 15)
          .lineTo(550, tableTop + 15)
          .stroke();

        let currentY = tableTop + rowHeight;
        doc.font('Helvetica').fontSize(10);

        if (data.grades.length === 0) {
          doc.text('No grades recorded for this term', col1, currentY);
          currentY += rowHeight;
        } else {
          for (const grade of data.grades) {
            doc.text(grade.subject, col1, currentY, { width: 180 });
            doc.text(
              grade.score === null ? 'Not graded' : grade.score.toString(),
              col2,
              currentY,
            );
            doc.text(grade.grade, col3, currentY);
            doc.text(grade.remarks || '-', col4, currentY, { width: 120 });
            currentY += rowHeight;
          }
        }

        // Totals use graded subjects only: an ungraded subject is not a 0.
        const knownScores = data.grades.flatMap((g) => g.score ?? []);
        const totalScore = knownScores.reduce((sum, s) => sum + s, 0);
        const average =
          knownScores.length > 0 ? totalScore / knownScores.length : 0;

        doc.moveDown(1);
        doc.y = currentY + 10;
        doc.fontSize(12).font('Helvetica-Bold');
        doc.text(`Total Score: ${totalScore}`, 50);
        doc.text(`Average: ${average.toFixed(1)}%`, 50);
        // buildCardData supplies the tenant-configured result. Keep the legacy
        // ladder only as a fallback for callers without grading-system config.
        doc.text(
          `Overall Grade: ${data.overallGrade ?? this.calculateLetterGrade(average)}`,
          50,
        );
        doc.moveDown(1);

        doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
        doc.moveDown(0.5);

        // Attendance
        doc.fontSize(14).font('Helvetica-Bold').text('Attendance Record');
        doc.moveDown(0.3);
        doc.fontSize(11).font('Helvetica');
        doc.text(`Days Present: ${data.attendance.present}`);
        doc.text(`Days Absent: ${data.attendance.absent}`);
        doc.text(`Total Days: ${data.attendance.total}`);
        if (data.attendance.total > 0) {
          const rate = (
            (data.attendance.present / data.attendance.total) *
            100
          ).toFixed(1);
          doc.text(`Attendance Rate: ${rate}%`);
        }
        doc.moveDown(1);

        doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
        doc.moveDown(0.5);

        // Comments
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

        // Signatures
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
        // Locale-neutral YYYY-MM-DD in the TENANT's timezone. The backend runs
        // on Vercel (UTC); a hardcoded en-US + server-UTC date mis-labels the
        // report near local midnight for African (UTC-1..+4) tenants.
        const generatedOn = new Intl.DateTimeFormat('en-CA', {
          timeZone: timezone,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(new Date());
        doc.text(`Generated on ${generatedOn}`, { align: 'center' });

        doc.end();
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }
}
