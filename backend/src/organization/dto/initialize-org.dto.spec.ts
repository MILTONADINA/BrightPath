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

  // Over-length input must 400 at the boundary, not 500 inside the init
  // $transaction (Postgres 22001 string-too-long). Lengths match the DB columns:
  // tenants.name/slug VarChar(255), tenants.currency VarChar(3),
  // organizations.city VarChar(100), organizations.postal_code/phone VarChar(20),
  // organizations.principal_name VarChar(255).
  it('rejects an orgName longer than 255 chars', async () => {
    const dto = plainToInstance(InitializeOrgDto, {
      setupType: SetupType.STANDALONE,
      orgName: 'a'.repeat(256),
      slug: 'test-school',
      countryPresetId: 'ke',
      currency: 'KES',
      timezone: 'Africa/Nairobi',
      locale: 'en',
    });
    const errors = await validate(dto);
    const err = errors.find((e) => e.property === 'orgName');
    expect(err?.constraints).toHaveProperty('maxLength');
  });

  it('rejects a slug longer than 255 chars', async () => {
    const dto = plainToInstance(InitializeOrgDto, {
      setupType: SetupType.STANDALONE,
      orgName: 'Test School',
      slug: 'a'.repeat(256),
      countryPresetId: 'ke',
      currency: 'KES',
      timezone: 'Africa/Nairobi',
      locale: 'en',
    });
    const errors = await validate(dto);
    const err = errors.find((e) => e.property === 'slug');
    expect(err?.constraints).toHaveProperty('maxLength');
  });

  it('rejects a currency longer than 3 chars', async () => {
    const dto = plainToInstance(InitializeOrgDto, {
      setupType: SetupType.STANDALONE,
      orgName: 'Test School',
      slug: 'test-school',
      countryPresetId: 'ke',
      currency: 'KENYA',
      timezone: 'Africa/Nairobi',
      locale: 'en',
    });
    const errors = await validate(dto);
    const err = errors.find((e) => e.property === 'currency');
    expect(err?.constraints).toHaveProperty('isIn');
  });

  it('rejects over-length optional contact fields', async () => {
    const dto = plainToInstance(InitializeOrgDto, {
      setupType: SetupType.STANDALONE,
      orgName: 'Test School',
      slug: 'test-school',
      countryPresetId: 'ke',
      currency: 'KES',
      timezone: 'Africa/Nairobi',
      locale: 'en',
      city: 'c'.repeat(101),
      postalCode: 'p'.repeat(21),
      phone: '1'.repeat(21),
      principalName: 'n'.repeat(256),
    });
    const errors = await validate(dto);
    for (const prop of ['city', 'postalCode', 'phone', 'principalName']) {
      const err = errors.find((e) => e.property === prop);
      expect(err?.constraints).toHaveProperty('maxLength');
    }
  });

  // School-characteristics enums + numeric bounds. boardingType/gender must
  // match the portal's z.enum values; capacity is bounded 0..100000;
  // establishedYear is an int4 column bounded 1800..2100.
  const baseValid = {
    setupType: SetupType.STANDALONE,
    orgName: 'Test School',
    slug: 'test-school',
    countryPresetId: 'ke',
    currency: 'KES',
    timezone: 'Africa/Nairobi',
    locale: 'en',
  };

  it('accepts valid school characteristics', async () => {
    const dto = plainToInstance(InitializeOrgDto, {
      ...baseValid,
      boardingType: 'mixed',
      gender: 'co-ed',
      capacity: 1200,
      establishedYear: 1999,
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an unknown boardingType (@IsIn)', async () => {
    const dto = plainToInstance(InitializeOrgDto, {
      ...baseValid,
      boardingType: 'hybrid',
    });
    const err = (await validate(dto)).find(
      (e) => e.property === 'boardingType',
    );
    expect(err?.constraints).toHaveProperty('isIn');
  });

  it('rejects an unknown gender (@IsIn)', async () => {
    const dto = plainToInstance(InitializeOrgDto, {
      ...baseValid,
      gender: 'mixed',
    });
    const err = (await validate(dto)).find((e) => e.property === 'gender');
    expect(err?.constraints).toHaveProperty('isIn');
  });

  it('rejects a negative capacity and one above the cap', async () => {
    for (const [value, rule] of [
      [-1, 'min'],
      [100001, 'max'],
    ] as const) {
      const dto = plainToInstance(InitializeOrgDto, {
        ...baseValid,
        capacity: value,
      });
      const err = (await validate(dto)).find((e) => e.property === 'capacity');
      expect(Object.keys(err?.constraints ?? {})).toEqual([rule]);
    }
  });

  it('rejects an establishedYear outside 1800..2100', async () => {
    for (const [value, rule] of [
      [1799, 'min'],
      [2101, 'max'],
    ] as const) {
      const dto = plainToInstance(InitializeOrgDto, {
        ...baseValid,
        establishedYear: value,
      });
      const err = (await validate(dto)).find(
        (e) => e.property === 'establishedYear',
      );
      expect(Object.keys(err?.constraints ?? {})).toEqual([rule]);
    }
  });
});
