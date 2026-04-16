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

export class PDFGenerator {
  /**
   * Generate report card PDF
   */
  async generateReportCard(studentId: string, termId: string): Promise<Blob> {
    return generateReportCard(studentId, termId);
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
