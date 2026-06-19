import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  ListVisitorsDto,
  ListGatePassesDto,
  ListIncidentsDto,
  CreateApiKeyDto,
} from './security-onprem.dto';

describe('ListVisitorsDto', () => {
  it('coerces a numeric-string limit via @Type(Number)', async () => {
    const dto = plainToInstance(ListVisitorsDto, {
      search: 'jane',
      limit: '25',
    });
    expect(dto.limit).toBe(25);
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a limit above 100', async () => {
    const dto = plainToInstance(ListVisitorsDto, { limit: '500' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'limit')).toBe(true);
  });
});

describe('ListGatePassesDto', () => {
  it('accepts an allowed status', async () => {
    const dto = plainToInstance(ListGatePassesDto, { status: 'approved' });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a status outside the enum', async () => {
    const dto = plainToInstance(ListGatePassesDto, { status: 'expired' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'status')).toBe(true);
  });
});

describe('ListIncidentsDto', () => {
  it('coerces a numeric-string limit via @Type(Number)', async () => {
    const dto = plainToInstance(ListIncidentsDto, { limit: '10' });
    expect(dto.limit).toBe(10);
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a zero limit', async () => {
    const dto = plainToInstance(ListIncidentsDto, { limit: '0' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'limit')).toBe(true);
  });
});

describe('CreateApiKeyDto', () => {
  it('coerces a numeric-string rate_limit via @Type(Number)', async () => {
    const dto = plainToInstance(CreateApiKeyDto, {
      name: 'CI key',
      permissions: ['read', 'write'],
      rate_limit: '120',
      expires_at: '2027-01-01T00:00:00Z',
    });
    expect(dto.rate_limit).toBe(120);
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a non-string permission entry', async () => {
    const dto = plainToInstance(CreateApiKeyDto, {
      name: 'Bad key',
      permissions: [1, 2] as never,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'permissions')).toBe(true);
  });
});
