import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  LinkGuardianToStudentDto,
  GuardianRelationship,
} from './link-guardian.dto';

describe('LinkGuardianToStudentDto', () => {
  const validUuid1 = '550e8400-e29b-41d4-a716-446655440000';
  const validUuid2 = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';
  const validUuid3 = '6ba7b811-9dad-11d1-80b4-00c04fd430c8';

  it('should pass with valid data', async () => {
    const dto = plainToInstance(LinkGuardianToStudentDto, {
      tenant_id: validUuid1,
      student_id: validUuid2,
      guardian_id: validUuid3,
      relationship: GuardianRelationship.FATHER,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should pass when tenant_id is omitted (server-derived from JWT)', async () => {
    const dto = plainToInstance(LinkGuardianToStudentDto, {
      student_id: validUuid2,
      guardian_id: validUuid3,
      relationship: GuardianRelationship.FATHER,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail with invalid relationship', async () => {
    const dto = plainToInstance(LinkGuardianToStudentDto, {
      tenant_id: validUuid1,
      student_id: validUuid2,
      guardian_id: validUuid3,
      relationship: 'invalid',
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });
});
