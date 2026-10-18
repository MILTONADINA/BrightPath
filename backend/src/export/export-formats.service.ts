import { Injectable, Logger } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import { neutralizeSpreadsheetValue } from './spreadsheet-injection.util';

/**
 * ExportFormatsService — raw CSV/Excel/PDF format helpers split from DataExportService.
 */
@Injectable()
export class ExportFormatsService {
  private readonly logger = new Logger(ExportFormatsService.name);

  exportToCSV(data: Record<string, unknown>[], columns: string[]): string {
    const headers = columns.join(',');
    const rows = data.map((row) =>
      columns.map((col) => this.escapeCSV(row[col])).join(','),
    );
    return [headers, ...rows].join('\n');
  }

  async exportToExcel(
    data: Record<string, unknown>[],
    columns: { header: string; key: string; width?: number }[],
    sheetName = 'Data',
  ): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet(sheetName);

    worksheet.columns = columns;
    // CWE-1236: neutralize formula-injection payloads in every cell value
    // BEFORE handing the rows to ExcelJS (which writes them verbatim).
    const safeData = data.map((row) => {
      const safeRow: Record<string, unknown> = {};
      for (const key of Object.keys(row)) {
        safeRow[key] = neutralizeSpreadsheetValue(row[key]);
      }
      return safeRow;
    });
    worksheet.addRows(safeData);

    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E40AF' },
    };
    worksheet.getRow(1).font = { color: { argb: 'FFFFFFFF' }, bold: true };

    worksheet.autoFilter = {
      from: 'A1',
      to: `${String.fromCharCode(64 + columns.length)}1`,
    };

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }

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

    doc.setFontSize(16);
    doc.text(title, 14, 15);

    autoTable(doc, {
      startY: 25,
      head: [columns.map((c) => c.header)],
      body: data.map((row) => columns.map((c) => row[c.dataKey] ?? '')),
      theme: 'grid',
      headStyles: {
        fillColor: [30, 64, 175],
        textColor: 255,
        fontStyle: 'bold',
      },
      styles: { fontSize: 9, cellPadding: 3 },
    });

    return Buffer.from(doc.output('arraybuffer'));
  }

  escapeCSV(value: unknown): string {
    if (value === null || value === undefined) return '';
    let str: string;
    if (typeof value === 'string') {
      str = value;
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      str = String(value);
    } else {
      str = '';
    }
    // CWE-1236: neutralize spreadsheet formula-injection payloads (=, +, -, @,
    // leading TAB/CR) BEFORE CSV-quoting so a malicious cell cannot execute as
    // a formula when the CSV is opened in Excel/LibreOffice/Sheets.
    str = neutralizeSpreadsheetValue(str);
    // LF is also a spreadsheet formula trigger once a malformed CSV field is
    // split into records. Keep the safety prefix inside a correctly quoted
    // field so neither CR nor LF can create a fresh formula-bearing record.
    if (str.startsWith('\n')) str = `'${str}`;
    if (
      str.includes(',') ||
      str.includes('"') ||
      str.includes('\n') ||
      str.includes('\r')
    ) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }
}
