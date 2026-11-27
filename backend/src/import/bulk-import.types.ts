import type { CreateStaffDto } from '../staff/dto/create-staff.dto';
import type { ImportStudentRowDto } from '../students/dto/import-student-row.dto';

export type BulkImportEntityType = 'students' | 'staff';

export interface BulkImportIssue {
  row: number;
  field: string;
  message: string;
  value?: unknown;
}

export interface PreparedBulkImportRow {
  sourceRow: number;
  data: ImportStudentRowDto | CreateStaffDto;
}

export interface BulkImportValidationResult {
  valid: boolean;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  errors: BulkImportIssue[];
  duplicates: Array<{ row: number; type: string; key: string }>;
  warnings: BulkImportIssue[];
  errorsTotal: number;
  warningsTotal: number;
  errorsTruncated: boolean;
  warningsTruncated: boolean;
}

export interface BulkImportJobRecord {
  id: string;
  tenant_id: string;
  organization_id: string;
  created_by: string;
  entity_type: BulkImportEntityType;
  request_fingerprint: string;
  file_name: string | null;
  rows: unknown;
  status: string;
  total_rows: number;
  next_row: number;
  processed_rows: number;
  created_rows: number;
  failed_rows: number;
  errors: unknown;
  attempts: number;
  max_attempts: number;
  owner_token: string | null;
  current_row_started_at: Date | null;
  cancel_requested_at: Date | null;
  last_error: string | null;
  completed_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface BulkImportJobView {
  id: string;
  entityType: BulkImportEntityType;
  fileName: string | null;
  status: string;
  totalRows: number;
  processedRows: number;
  createdRows: number;
  failedRows: number;
  errors: Array<{ row: number; message: string }>;
  errorsTotal: number;
  errorsTruncated: boolean;
  canCancel: boolean;
  canRetry: boolean;
  createdAt: string;
  completedAt: string | null;
}
