import { StudentsCreateHelpersService } from './students-create-helpers.service';
import { STUDENT_MEDICAL_RECORD_APPLIED_SELECT } from '../medical-records/student-medical-record-applied.select';

describe('student create medical applied-schema boundary', () => {
  it('never inserts or returns the pending encryption_version column', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'medical-1' });
    const encryption = {
      encryptRecord: jest.fn((value: Record<string, unknown>) => ({
        ...value,
        encryption_version: 1,
      })),
    };
    const service = new StudentsCreateHelpersService(
      encryption as never,
      {} as never,
    );

    await service.attachMedicalRecord(
      { student_medical_records: { create } } as never,
      'student-1',
      { blood_group: 'O+' } as never,
      'tenant-1',
    );

    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        student_id: 'student-1',
        tenant_id: 'tenant-1',
        blood_group: expect.stringContaining('O+'),
      }),
      select: STUDENT_MEDICAL_RECORD_APPLIED_SELECT,
    });
    expect(create.mock.calls[0][0].data).not.toHaveProperty(
      'encryption_version',
    );
  });
});
