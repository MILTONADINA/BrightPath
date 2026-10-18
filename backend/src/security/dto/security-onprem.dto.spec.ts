import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  ListVisitorsDto,
  ListGatePassesDto,
  ListIncidentsDto,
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
