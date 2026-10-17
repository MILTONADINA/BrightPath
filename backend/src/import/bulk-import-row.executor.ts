import { Injectable } from '@nestjs/common';
import { StaffService } from '../staff/staff.service';
import type { CreateStaffDto } from '../staff/dto/create-staff.dto';
import { StudentsImportRowService } from '../students/students-import-row.service';
import type { ImportStudentRowDto } from '../students/dto/import-student-row.dto';
import type {
  BulkImportJobRecord,
  PreparedBulkImportRow,
} from './bulk-import.types';
import { bulkImportDigest } from './bulk-import-digest.helper';

@Injectable()
export class BulkImportRowExecutor {
  constructor(
    private readonly students: StudentsImportRowService,
    private readonly staff: StaffService,
  ) {}

  async execute(
    job: BulkImportJobRecord,
    row: PreparedBulkImportRow,
  ): Promise<void> {
    if (job.entity_type === 'staff') {
      await this.staff.create(
        row.data as CreateStaffDto,
        job.created_by,
        job.tenant_id,
        `bulk-import:${job.id}:staff:${job.next_row}`,
      );
      return;
    }
    const dto = row.data as ImportStudentRowDto;
    const intentFingerprint = bulkImportDigest({
      namespace: 'bulk-import-student-effect-v1',
      tenantId: job.tenant_id,
      organizationId: job.organization_id,
      jobId: job.id,
      rowIndex: job.next_row,
      sourceRow: row.sourceRow,
      data: row.data,
    });
    await this.students.create(dto, job.created_by, {
      tenantId: job.tenant_id,
      organizationId: job.organization_id,
      jobId: job.id,
      rowIndex: job.next_row,
      sourceRow: row.sourceRow,
      intentFingerprint,
    });
  }
}
