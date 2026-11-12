import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ExportFormatsService } from './export-formats.service';
import { toLifecycleCsv } from './export-lifecycle.helper';

/**
 * DataExportService — domain-specific export methods. Low-level format
 * helpers live in ExportFormatsService.
 */
@Injectable()
export class DataExportService {
  private readonly logger = new Logger(DataExportService.name);

  constructor(private readonly formats: ExportFormatsService) {}

  // ── Raw format delegates ──

  exportToCSV(data: Record<string, unknown>[], columns: string[]): string {
    return this.formats.exportToCSV(data, columns);
  }

  exportToExcel(
    data: Record<string, unknown>[],
    columns: { header: string; key: string; width?: number }[],
    sheetName?: string,
  ): Promise<Buffer> {
    return this.formats.exportToExcel(data, columns, sheetName);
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
    return this.formats.exportToPDF(data, columns, title, options);
  }

  // ── Domain exports ──

  async exportStudents(
    students: Record<string, unknown>[],
    format: 'csv' | 'excel' | 'pdf',
    allowed?: readonly string[],
  ): Promise<{ data: string | Buffer; mimeType: string; extension: string }> {
    const allColumns = [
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
    // FR-006: only the purpose allowlist the lifecycle guard derived survives.
    const columns = allowed
      ? allColumns.filter((c) => allowed.includes(c.key))
      : allColumns;

    switch (format) {
      case 'csv':
        return {
          // Every surviving cell passes neutralizeExportCell().
          data: toLifecycleCsv(
            students,
            columns.map((c) => c.key),
          ),
          mimeType: 'text/csv',
          extension: 'csv',
        };
      case 'excel':
        return {
          data: await this.formats.exportToExcel(students, columns, 'Students'),
          mimeType:
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          extension: 'xlsx',
        };
      case 'pdf':
        return {
          data: this.formats.exportToPDF(students, columns, 'Student List'),
          mimeType: 'application/pdf',
          extension: 'pdf',
        };
      default:
        // `format` is a path param with no runtime enum guard; an unknown value
        // would otherwise fall through and return undefined -> the controller's
        // destructure 500s. Fail closed with a clean 400 (R26-01).
        throw new BadRequestException(
          `Unsupported export format '${String(format)}'. Use csv, excel, or pdf.`,
        );
    }
  }

  async exportGrades(
    grades: Record<string, unknown>[],
    format: 'csv' | 'excel' | 'pdf',
    options?: { studentName?: string; term?: string },
    allowed?: readonly string[],
  ): Promise<{ data: string | Buffer; mimeType: string; extension: string }> {
    const allColumns = [
      {
        header: 'Subject',
        key: 'subject_name',
        dataKey: 'subject_name',
        width: 25,
      },
      { header: 'Score', key: 'score', dataKey: 'score', width: 10 },
      { header: 'Grade', key: 'grade', dataKey: 'grade', width: 10 },
      { header: 'Comments', key: 'comments', dataKey: 'comments', width: 40 },
    ];
    const columns = allowed
      ? allColumns.filter((c) => allowed.includes(c.key))
      : allColumns;

    const title = `Grade Report${options?.studentName ? ` - ${options.studentName}` : ''}${options?.term ? ` - ${options.term}` : ''}`;

    switch (format) {
      case 'csv':
        return {
          data: toLifecycleCsv(
            grades,
            columns.map((c) => c.key),
          ),
          mimeType: 'text/csv',
          extension: 'csv',
        };
      case 'excel':
        return {
          data: await this.formats.exportToExcel(grades, columns, 'Grades'),
          mimeType:
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          extension: 'xlsx',
        };
      case 'pdf':
        return {
          data: this.formats.exportToPDF(grades, columns, title, {
            orientation: 'landscape',
          }),
          mimeType: 'application/pdf',
          extension: 'pdf',
        };
      default:
        throw new BadRequestException(
          `Unsupported export format '${String(format)}'. Use csv, excel, or pdf.`,
        );
    }
  }
}
