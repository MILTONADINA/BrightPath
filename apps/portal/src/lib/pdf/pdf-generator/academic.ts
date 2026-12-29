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
export async function generateTranscript(_studentId: string): Promise<Blob> {
  // Feature 90: a browser-built document is never a transcript issue.
  throw new Error('Transcript PDF export is not available. Transcripts are issued by the server.');
}

/**
 * Generate timetable PDF
 */
export async function generateTimetable(_classId: string, _orientation: 'portrait' | 'landscape' = 'landscape'): Promise<Blob> {
  throw new Error('Timetable PDF export is not available. Approved preview fields and export custody are required.');
}
