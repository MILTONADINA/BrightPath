import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';

export interface ExamPdfData {
  term: { id: string; name: string } | null;
  filters: { classId: string | null; courseId: string | null };
  assessments: Array<{
    id: string;
    name: string;
    type: string | null;
    max_marks: unknown;
  }>;
  grades: Array<{
    marks_obtained: unknown;
    assessment_id: string;
    students: {
      id: string;
      admission_number: string;
      profiles: { full_name: string | null } | null;
    } | null;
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
}

@Injectable()
export class ExamsPdfService {
  createExamPdf(data: ExamPdfData, timezone = 'UTC'): Promise<Buffer> {
    return new Promise<Buffer>((resolve, reject) => {
      try {
        const doc = new PDFDocument({ margin: 50 });
        const chunks: Buffer[] = [];
        doc.on('data', (chunk: Buffer) => chunks.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);

        doc
          .fontSize(22)
          .font('Helvetica-Bold')
          .text('EXAM REPORT', { align: 'center' });
        doc.moveDown(0.5);
        doc
          .fontSize(12)
          .font('Helvetica')
          .text(`Term: ${data.term?.name ?? 'N/A'}`, { align: 'center' });
        // Locale-neutral YYYY-MM-DD in the TENANT's timezone (backend runs on
        // Vercel/UTC; a hardcoded en-US + server-UTC date is wrong near local
        // midnight for African tenants).
        const generatedOn = new Intl.DateTimeFormat('en-CA', {
          timeZone: timezone,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(new Date());
        doc
          .fontSize(10)
          .text(`Generated: ${generatedOn}`, { align: 'center' });
        doc.moveDown(1);
        doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
        doc.moveDown(0.5);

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

        doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
        doc.moveDown(0.5);
        doc.fontSize(14).font('Helvetica-Bold').text('Assessments');
        doc.moveDown(0.3);
        doc.fontSize(10).font('Helvetica');
        for (const assessment of data.assessments) {
          doc.text(
            `- ${assessment.name} (${assessment.type ?? 'N/A'}, Max: ${Number(assessment.max_marks ?? 100)})`,
          );
        }
        doc.moveDown(1);
        doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
        doc.moveDown(0.5);
        doc.fontSize(14).font('Helvetica-Bold').text('Student Results');
        doc.moveDown(0.5);

        const col1 = 50,
          col2 = 200,
          col3 = 320,
          col4 = 410,
          col5 = 480,
          rowHeight = 18;
        doc.fontSize(9).font('Helvetica-Bold');
        doc.text('Student', col1, doc.y);
        doc.text('Adm No.', col2, doc.y - 9);
        doc.text('Subject', col3, doc.y - 9);
        doc.text('Score', col4, doc.y - 9);
        doc.text('%', col5, doc.y - 9);
        doc.moveDown(0.2);
        doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();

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
          const pct =
            maxMarks > 0 ? ((marks / maxMarks) * 100).toFixed(1) : '0.0';
          doc.text(studentName, col1, currentY, { width: 140 });
          doc.text(admNo, col2, currentY, { width: 110 });
          doc.text(subjectName, col3, currentY, { width: 80 });
          doc.text(marks.toString(), col4, currentY);
          doc.text(`${pct}%`, col5, currentY);
          currentY += rowHeight;
        }
        if (data.grades.length === 0)
          doc.text('No grades recorded.', col1, currentY);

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
