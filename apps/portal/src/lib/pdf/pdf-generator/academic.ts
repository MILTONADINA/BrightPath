import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { backendApi } from '@/lib/api/backendApi';
import { dbDateLabel } from '@/lib/db-calendar-date';
import { addHeader, addFooter } from './layout';
import { ALL_REPORT_CARD_SECTIONS, type ReportCardSections } from './report-card-sections';

interface AttendanceStats {
  present?: number;
  absent?: number;
  late?: number;
  total?: number;
  attendanceRate?: number;
}

/**
 * Generate report card PDF
 */
export async function generateReportCard(
  studentId: string,
  termId: string,
  sections: ReportCardSections = ALL_REPORT_CARD_SECTIONS
): Promise<Blob> {
  // Fetch data from backend
  const { data: reportData } = await backendApi.get<{
    student: { full_name: string; admission_number: string; current_class: string };
    organization: { name: string };
    term: { name: string; academic_year_name: string; start_date?: string; end_date?: string };
    grades: Array<{
      subject_name: string;
      assessment_name: string;
      score: number | null;
      letter_grade: string | null;
      points: number | null;
      remarks: string | null;
    }>;
  }>(`/reports/report-card-data/${studentId}/${termId}`);

  if (!reportData) throw new Error('Failed to fetch report card data');

  let attendance: AttendanceStats | undefined;
  if (sections.attendance) {
    const attendanceUrl = `/attendance/stats/student/${studentId}`;
    // The attendance filters accept calendar days only; a serialised @db.Date
    // arrives as a UTC-midnight timestamp (INV-TIME-001). Fail closed like the
    // student report: never fall back to all-time attendance for this term.
    const startDate = dbDateLabel(reportData.term.start_date);
    const endDate = dbDateLabel(reportData.term.end_date);
    if (!startDate || !endDate) throw new Error('The term has no calendar start and end date');
    const attendanceResponse = await backendApi.get<AttendanceStats>(attendanceUrl, {
      params: { startDate, endDate },
    });
    attendance = attendanceResponse.data;
  }

  const doc = new jsPDF();

  // Add school header
  addHeader(doc, reportData.organization.name, 'STUDENT REPORT CARD');

  // Student details
  doc.setFontSize(12);
  doc.text(`Student Name: ${reportData.student.full_name}`, 20, 60);
  doc.text(`Admission No: ${reportData.student.admission_number}`, 20, 70);
  doc.text(`Class: ${reportData.student.current_class || 'N/A'}`, 120, 60);
  doc.text(`Term: ${reportData.term.name} - ${reportData.term.academic_year_name}`, 120, 70);

  let cursorY = 85;

  if (sections.grades) {
    autoTable(doc, {
      startY: cursorY,
      head: [['Subject', 'Assessment', 'Score', 'Grade', 'Points']],
      body: reportData.grades.map(g => [
        g.subject_name,
        g.assessment_name,
        g.score?.toString() || '',
        g.letter_grade || '',
        g.points?.toString() || '',
      ]),
      theme: 'striped',
      headStyles: { fillColor: [41, 128, 185] },
    });

    const totalScore = reportData.grades.reduce((sum, g) => sum + (g.score || 0), 0);
    const average = reportData.grades.length > 0 ? totalScore / reportData.grades.length : 0;
    const totalPoints = reportData.grades.reduce((sum, g) => sum + (g.points || 0), 0);
    cursorY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || cursorY;
    doc.setFontSize(11);
    doc.text(`Total Subjects: ${reportData.grades.length}`, 20, cursorY + 15);
    doc.text(`Average Score: ${average.toFixed(2)}%`, 20, cursorY + 25);
    doc.text(`Total Points: ${totalPoints}`, 20, cursorY + 35);
    cursorY += 45;
  }

  if (sections.attendance) {
    const present = Number(attendance?.present) || 0;
    const absent = Number(attendance?.absent) || 0;
    const late = Number(attendance?.late) || 0;
    const total = Number(attendance?.total) || present + absent + late;
    const rate = attendance?.attendanceRate ?? (total > 0 ? (present / total) * 100 : 0);
    doc.setFontSize(11);
    doc.text('Attendance Records', 20, cursorY);
    doc.setFontSize(10);
    doc.text(`Present: ${present} | Absent: ${absent} | Late: ${late} | Attendance Rate: ${Number(rate).toFixed(1)}%`, 20, cursorY + 10);
    cursorY += 25;
  }

  if (sections.comments) {
    doc.setFontSize(11);
    doc.text('Teacher Comments', 20, cursorY);
    doc.setFontSize(10);
    const comments = reportData.grades
      .filter(grade => Boolean(grade.remarks))
      .map(grade => `${grade.subject_name}: ${grade.remarks}`);
    if (comments.length === 0) comments.push('No teacher comments recorded.');
    comments.forEach((comment, index) => doc.text(comment, 20, cursorY + 10 + (index * 8)));
    cursorY += 18 + (comments.length * 8);
    doc.setFontSize(11);
    doc.text('Class Teacher\'s Remarks:', 20, cursorY);
    doc.text('Principal\'s Remarks:', 20, cursorY + 15);
  }

  // Footer
  addFooter(doc);

  return doc.output('blob');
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
export async function generateTimetable(classId: string, orientation: 'portrait' | 'landscape' = 'landscape'): Promise<Blob> {
  const doc = new jsPDF({ orientation });

  const { data: timetableData } = await backendApi.get<{
    class: { name: string };
    organization: { name: string };
    entries: Array<{
      day_of_week: string;
      period_number: string;
      start_time: string;
      end_time: string;
      subject_name: string;
      teacher_name: string;
    }>;
  }>(`/reports/timetable-data/${classId}`);

  if (!timetableData) throw new Error('Timetable data not found');

  // Header
  addHeader(doc, timetableData.organization.name, `TIMETABLE - ${timetableData.class.name}`);

  // Group by day
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const timetableRows: string[][] = [];

  days.forEach(day => {
    const dayEntries = timetableData.entries.filter(e => e.day_of_week === day.toLowerCase());

    dayEntries.forEach(entry => {
      timetableRows.push([
        day,
        entry.period_number,
        `${entry.start_time} - ${entry.end_time}`,
        entry.subject_name || '',
        entry.teacher_name || ''
      ]);
    });
  });

  autoTable(doc, {
    startY: 60,
    head: [['Day', 'Period', 'Time', 'Subject', 'Teacher']],
    body: timetableRows,
    theme: 'grid',
    headStyles: { fillColor: [41, 128, 185] },
  });

  addFooter(doc);

  return doc.output('blob');
}
