import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { InitializeOrgDto, SetupType } from './initialize-org.dto';

describe('InitializeOrgDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(InitializeOrgDto, {
      setupType: SetupType.STANDALONE,
      orgName: 'Test School',
      slug: 'test-school',
      countryPresetId: 'ke',
      currency: 'KES',
      timezone: 'Africa/Nairobi',
      locale: 'en',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail without required fields', async () => {
    const dto = plainToInstance(InitializeOrgDto, {});
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });
});
