import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateMedicalRecordDto, BloodGroup } from './create-medical-record.dto';

describe('CreateMedicalRecordDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CreateMedicalRecordDto, {
      tenant_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      student_id: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
      blood_group: BloodGroup.O_POSITIVE,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
