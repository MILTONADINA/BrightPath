import { StaffService } from '../staff/staff.service';
import { StudentsImportRowService } from '../students/students-import-row.service';
import { bulkImportDigest } from './bulk-import-digest.helper';
import { BulkImportRowExecutor } from './bulk-import-row.executor';
import type {
  BulkImportJobRecord,
  PreparedBulkImportRow,
} from './bulk-import.types';

const job = {
  id: '11111111-1111-4111-8111-111111111111',
  tenant_id: '22222222-2222-4222-8222-222222222222',
  organization_id: '33333333-3333-4333-8333-333333333333',
  created_by: '44444444-4444-4444-8444-444444444444',
  entity_type: 'students',
  next_row: 4,
} as BulkImportJobRecord;

const row = {
  sourceRow: 9,
  data: {
    organization_id: job.organization_id,
    first_name: 'Amina',
    last_name: 'Yusuf',
    admission_number: 'STU-9',
    date_of_birth: '2012-01-01',
    enrollment_date: '2026-09-04',
    gender: 'female',
    guardian_first_name: 'Mariam',
    guardian_last_name: 'Yusuf',
    guardian_phone: '+254700000000',
    class_section_id: '55555555-5555-4555-8555-555555555555',
    academic_year_id: '66666666-6666-4666-8666-666666666666',
    medical_conditions: 'asthma',
  },
} as PreparedBulkImportRow;

describe('BulkImportRowExecutor', () => {
  const createStudent = jest.fn();
  const createStaff = jest.fn();
  const executor = new BulkImportRowExecutor(
    { create: createStudent } as unknown as StudentsImportRowService,
    { create: createStaff } as unknown as StaffService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('binds the complete student row to a deterministic job-row receipt', async () => {
    await executor.execute(job, row);

    const expectedFingerprint = bulkImportDigest({
      namespace: 'bulk-import-student-effect-v1',
      tenantId: job.tenant_id,
      organizationId: job.organization_id,
      jobId: job.id,
      rowIndex: job.next_row,
      sourceRow: row.sourceRow,
      data: row.data,
    });
    expect(createStudent).toHaveBeenCalledWith(row.data, job.created_by, {
      tenantId: job.tenant_id,
      organizationId: job.organization_id,
      jobId: job.id,
      rowIndex: job.next_row,
      sourceRow: row.sourceRow,
      intentFingerprint: expectedFingerprint,
    });
  });

  it('uses one stable provisioning identity for a staff row', async () => {
    await executor.execute({ ...job, entity_type: 'staff' }, row);

    expect(createStaff).toHaveBeenCalledWith(
      row.data,
      job.created_by,
      job.tenant_id,
      `bulk-import:${job.id}:staff:${job.next_row}`,
    );
  });
});
