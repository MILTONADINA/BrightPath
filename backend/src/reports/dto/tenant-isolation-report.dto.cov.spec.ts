import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TenantIsolationReportQueryDto } from './tenant-isolation-report.dto';

describe('TenantIsolationReportQueryDto', () => {
  it('coerces a numeric limit string', async () => {
    const dto = plainToInstance(TenantIsolationReportQueryDto, { limit: '10' });
    expect(dto.limit).toBe(10);
    expect(await validate(dto)).toEqual([]);
  });

  it('leaves a blank limit unset', () => {
    const dto = plainToInstance(TenantIsolationReportQueryDto, { limit: '' });
    expect(dto.limit === undefined || Number.isNaN(dto.limit)).toBe(true);
  });
});
