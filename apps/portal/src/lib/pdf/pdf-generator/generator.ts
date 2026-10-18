/**
 * PDF Generation Service - Backend-First Architecture
 *
 * Generates PDFs for:
 * - Report cards
 * - Transcripts
 * - Invoices
 * - Timetables
 * - Attendance reports
 */

import { generateReportCard, generateTranscript, generateTimetable } from './academic';
import { generateInvoice } from './invoice';
import { ALL_REPORT_CARD_SECTIONS, type ReportCardSections } from './report-card-sections';

export class PDFGenerator {
  /**
   * Generate report card PDF
   */
  async generateReportCard(
    studentId: string,
    termId: string,
    sections: ReportCardSections = ALL_REPORT_CARD_SECTIONS
  ): Promise<Blob> {
    return generateReportCard(studentId, termId, sections);
  }

  /**
   * Generate transcript PDF
   */
  async generateTranscript(studentId: string): Promise<Blob> {
    return generateTranscript(studentId);
  }

  /**
   * Generate invoice PDF
   */
  async generateInvoice(invoiceId: string): Promise<Blob> {
    return generateInvoice(invoiceId);
  }

  /**
   * Generate timetable PDF
   */
  async generateTimetable(classId: string, orientation: 'portrait' | 'landscape' = 'landscape'): Promise<Blob> {
    return generateTimetable(classId, orientation);
  }
}

// Export singleton
export const pdfGenerator = new PDFGenerator();
