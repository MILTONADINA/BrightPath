import { Injectable, Logger } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';

/**
 * Data Export Service
 * Handles exporting data in multiple formats: CSV, Excel, PDF
 */
@Injectable()
export class DataExportService {
  private readonly logger = new Logger(DataExportService.name);

  /**
   * Export data to CSV format
   */
  exportToCSV(data: Record<string, unknown>[], columns: string[]): string {
    const headers = columns.join(',');
    const rows = data.map((row) =>
      columns.map((col) => this.escapeCSV(row[col])).join(','),
    );

    return [headers, ...rows].join('\n');
  }

  /**
   * Export data to Excel format
   */
  async exportToExcel(
    data: Record<string, unknown>[],
    columns: { header: string; key: string; width?: number }[],
    sheetName = 'Data',
  ): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet(sheetName);

    worksheet.columns = columns;

    // Add rows
    worksheet.addRows(data);

    // Style header row
    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E40AF' },
    };
    worksheet.getRow(1).font = { color: { argb: 'FFFFFFFF' }, bold: true };

    // Auto-filter
    worksheet.autoFilter = {
      from: 'A1',
      to: `${String.fromCharCode(64 + columns.length)}1`,
    };

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }

  /**
   * Export data to PDF format
   */
  exportToPDF(
    data: Record<string, unknown>[],
    columns: { header: string; dataKey: string }[],
    title: string,
    options?: {
      orientation?: 'portrait' | 'landscape';
      pageSize?: 'a4' | 'letter';
    },
  ): Buffer {
    const doc = new jsPDF({
      orientation: options?.orientation || 'portrait',
      unit: 'mm',
      format: options?.pageSize || 'a4',
    });

    // Add title
    doc.setFontSize(16);
    doc.text(title, 14, 15);

    // Add table
    (
      doc as unknown as { autoTable: (opts: Record<string, unknown>) => void }
    ).autoTable({
      startY: 25,
      head: [columns.map((c) => c.header)],
      body: data.map((row) => columns.map((c) => row[c.dataKey] || '')),
      theme: 'grid',
      headStyles: {
        fillColor: [30, 64, 175], // #1E40AF
        textColor: 255,
        fontStyle: 'bold',
      },
      styles: {
        fontSize: 9,
        cellPadding: 3,
      },
    });

    return Buffer.from(doc.output('arraybuffer'));
  }

  /**
   * Export student data
   */
  async exportStudents(
    students: Record<string, unknown>[],
    format: 'csv' | 'excel' | 'pdf',
  ): Promise<{ data: string | Buffer; mimeType: string; extension: string }> {
    const columns = [
      {
        header: 'Admission Number',
        key: 'admission_number',
        dataKey: 'admission_number',
        width: 20,
      },
      {
        header: 'First Name',
        key: 'first_name',
        dataKey: 'first_name',
        width: 20,
      },
      {
        header: 'Last Name',
        key: 'last_name',
        dataKey: 'last_name',
        width: 20,
      },
      {
        header: 'Grade Level',
        key: 'grade_level',
        dataKey: 'grade_level',
        width: 15,
      },
      {
        header: 'Status',
        key: 'current_status',
        dataKey: 'current_status',
        width: 15,
      },
      {
        header: 'Enrollment Date',
        key: 'enrollment_date',
        dataKey: 'enrollment_date',
        width: 20,
      },
    ];

    switch (format) {
      case 'csv':
        return {
          data: this.exportToCSV(
            students,
            columns.map((c) => c.key),
          ),
          mimeType: 'text/csv',
          extension: 'csv',
        };

      case 'excel':
        return {
          data: await this.exportToExcel(students, columns, 'Students'),
          mimeType:
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          extension: 'xlsx',
        };

      case 'pdf':
        return {
          data: this.exportToPDF(students, columns, 'Student List'),
          mimeType: 'application/pdf',
          extension: 'pdf',
        };
    }
  }

  /**
   * Export grades/report card
   */
  async exportGrades(
    grades: Record<string, unknown>[],
    format: 'csv' | 'excel' | 'pdf',
    options?: { studentName?: string; term?: string },
  ): Promise<{ data: string | Buffer; mimeType: string; extension: string }> {
    const columns = [
      {
        header: 'Subject',
        key: 'subject_name',
        dataKey: 'subject_name',
        width: 25,
      },
      { header: 'Score', key: 'score', dataKey: 'score', width: 10 },
      { header: 'Grade', key: 'grade', dataKey: 'grade', width: 10 },
      {
        header: 'Teacher',
        key: 'teacher_name',
        dataKey: 'teacher_name',
        width: 20,
      },
      { header: 'Comments', key: 'comments', dataKey: 'comments', width: 40 },
    ];

    const title = `Grade Report${options?.studentName ? ` - ${options.studentName}` : ''}${options?.term ? ` - ${options.term}` : ''}`;

    switch (format) {
      case 'csv':
        return {
          data: this.exportToCSV(
            grades,
            columns.map((c) => c.key),
          ),
          mimeType: 'text/csv',
          extension: 'csv',
        };

      case 'excel':
        return {
          data: await this.exportToExcel(grades, columns, 'Grades'),
          mimeType:
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          extension: 'xlsx',
        };

      case 'pdf':
        return {
          data: this.exportToPDF(grades, columns, title, {
            orientation: 'landscape',
          }),
          mimeType: 'application/pdf',
          extension: 'pdf',
        };
    }
  }

  /**
   * Type-safe CSV value escaping.
   * Properly handles unknown types without triggering no-base-to-string.
   */
  private escapeCSV(value: unknown): string {
    if (value === null || value === undefined) return '';

    // Type-safe string conversion
    let str: string;
    if (typeof value === 'string') {
      str = value;
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      str = String(value);
    } else {
      // For non-primitive types, return empty string
      str = '';
    }

    // If contains comma, quote, or newline, wrap in quotes and escape quotes
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }

    return str;
  }
}
