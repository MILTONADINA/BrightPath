import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdateTenantLocalizationDto } from './update-tenant-localization.dto';

describe('UpdateTenantLocalizationDto', () => {
  it('accepts a valid IANA timezone', async () => {
    const dto = plainToInstance(UpdateTenantLocalizationDto, {
      timezone: 'Africa/Nairobi',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('rejects a non-IANA timezone string (prevents Intl RangeError 500)', async () => {
    const dto = plainToInstance(UpdateTenantLocalizationDto, {
      timezone: 'Foo/Bar',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(1);
    expect(errors[0].constraints).toHaveProperty('isIanaTimezone');
  });

  it('allows omitting timezone (optional field)', async () => {
    const dto = plainToInstance(UpdateTenantLocalizationDto, {
      currency: 'KES',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('canonicalizes a supported lowercase currency before validation', async () => {
    const dto = plainToInstance(UpdateTenantLocalizationDto, {
      currency: '  ngn ',
    });
    expect(dto.currency).toBe('NGN');
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it.each(['ZZZ', 'US', '123'])(
    'rejects unsupported currency %s',
    async (currency) => {
      const dto = plainToInstance(UpdateTenantLocalizationDto, { currency });
      const errors = await validate(dto);
      expect(errors).toHaveLength(1);
      expect(errors[0].constraints).toHaveProperty('isIn');
    },
  );
});
