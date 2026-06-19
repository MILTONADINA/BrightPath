import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateGuardianDto } from './create-guardian.dto';

describe('CreateGuardianDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CreateGuardianDto, {
      tenant_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      first_name: 'James',
      last_name: 'Kamau',
      phone_primary: '+254712345678',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should pass when tenant_id is omitted (server-derived from JWT)', async () => {
    const dto = plainToInstance(CreateGuardianDto, {
      first_name: 'James',
      last_name: 'Kamau',
      phone_primary: '+254712345678',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail without required fields', async () => {
    const dto = plainToInstance(CreateGuardianDto, {});
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should fail with invalid email', async () => {
    const dto = plainToInstance(CreateGuardianDto, {
      tenant_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      first_name: 'James',
      last_name: 'Kamau',
      phone_primary: '+254712345678',
      email: 'not-email',
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });
});
