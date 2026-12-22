import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { backendApi } from '@/lib/api/backendApi';
import { addHeader, addFooter } from './layout';
import { ALL_REPORT_CARD_SECTIONS, type ReportCardSections } from './report-card-sections';

/**
 * Generate report card PDF
 */
export async function generateReportCard(
  _studentId: string,
  _termId: string,
  _sections: ReportCardSections = ALL_REPORT_CARD_SECTIONS
): Promise<Blob> {
  // A5: client rendering cannot stand in for governed report-card issuance.
  throw new Error('Report card PDF export is not available. Approved issuance and export scope are required.');
}

/**
 * Generate transcript PDF
 */
export async function generateTranscript(studentId: string): Promise<Blob> {
  const { data: transcriptData } = await backendApi.get<{
    student: { full_name: string; admission_number: string };
    organization: { name: string };
    program_name: string;
    cumulative_gpa: number | null;
    courses: Array<{ code: string; name: string; credits: number; grade: string; points: number }>;
  }>(`/reports/transcript-data/${studentId}`);

  if (!transcriptData) throw new Error('Transcript data not found');

  const doc = new jsPDF();

  // Header
  addHeader(doc, transcriptData.organization.name, 'OFFICIAL TRANSCRIPT');

  // Student info
  doc.setFontSize(12);
  doc.text(`Student Name: ${transcriptData.student.full_name}`, 20, 60);
  doc.text(`Student ID: ${transcriptData.student.admission_number}`, 20, 70);
  doc.text(`Program: ${transcriptData.program_name || 'N/A'}`, 20, 80);

  let yPos = 95;

  doc.text(`Cumulative GPA: ${transcriptData.cumulative_gpa?.toFixed(2) || 'N/A'}`, 20, yPos);
  yPos += 15;

  // Course grades table
  const courseData = transcriptData.courses?.map(c => [
    c.code, c.name, c.credits, c.grade, c.points
  ]) || [];

  autoTable(doc, {
    startY: yPos,
    head: [['Course Code', 'Course Name', 'Credits', 'Grade', 'Points']],
    body: courseData,
    theme: 'grid',
    headStyles: { fillColor: [41, 128, 185] },
  });

  // Certification
  const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || yPos;
  doc.setFontSize(10);
  doc.text('This is to certify that the above is a true record of the student\'s academic performance.', 20, finalY + 20);

  // Signature lines
  doc.text('_'.repeat(30), 20, finalY + 40);
  doc.text('Registrar\'s Signature', 20, finalY + 45);

  doc.text('_'.repeat(30), 120, finalY + 40);
  doc.text('Date', 120, finalY + 45);

  addFooter(doc);

  return doc.output('blob');
}

/**
 * Generate timetable PDF
 */
export async function generateTimetable(_classId: string, _orientation: 'portrait' | 'landscape' = 'landscape'): Promise<Blob> {
  throw new Error('Timetable PDF export is not available. Approved preview fields and export custody are required.');
}
