import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TenantOnboardingQueryDto } from './tenant-onboarding-query.dto';

describe('TenantOnboardingQueryDto', () => {
  it('accepts a tagged UUID cursor and transforms a bounded limit', async () => {
    const dto = plainToInstance(TenantOnboardingQueryDto, {
      cursor: '00000000-0000-4000-8000-000000000012',
      limit: '51',
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
    expect(dto.limit).toBe(51);
  });

  it.each([
    { cursor: 'not-a-cursor-W012', limit: 50 },
    { limit: 0 },
    { limit: 101 },
  ])('rejects an invalid pagination request %#', async (value) => {
    const errors = await validate(
      plainToInstance(TenantOnboardingQueryDto, value),
    );

    expect(errors.length).toBeGreaterThan(0);
  });
});
