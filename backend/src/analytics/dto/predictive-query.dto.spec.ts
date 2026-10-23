import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  GradeTrendsQueryDto,
  RecentAlertsQueryDto,
  PolicyTemplatesQueryDto,
  RiskAlertsQueryDto,
} from './predictive-query.dto';

describe('GradeTrendsQueryDto', () => {
  it('passes with no params (periods optional)', async () => {
    const dto = plainToInstance(GradeTrendsQueryDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('coerces an in-range numeric string via @Type(() => Number)', async () => {
    const dto = plainToInstance(GradeTrendsQueryDto, { periods: '12' });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.periods).toBe(12);
  });

  it('rejects periods above 24', async () => {
    const dto = plainToInstance(GradeTrendsQueryDto, { periods: '25' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'periods')).toBe(true);
  });

  it('rejects periods below 1', async () => {
    const dto = plainToInstance(GradeTrendsQueryDto, { periods: '0' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'periods')).toBe(true);
  });
});

describe('RecentAlertsQueryDto', () => {
  it('passes with no params (limit optional)', async () => {
    const dto = plainToInstance(RecentAlertsQueryDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('coerces an in-range numeric string via @Type(() => Number)', async () => {
    const dto = plainToInstance(RecentAlertsQueryDto, { limit: '50' });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.limit).toBe(50);
  });

  it('rejects a limit above 100', async () => {
    const dto = plainToInstance(RecentAlertsQueryDto, { limit: '101' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'limit')).toBe(true);
  });
});

describe('PolicyTemplatesQueryDto', () => {
  it('passes with no category (optional)', async () => {
    const dto = plainToInstance(PolicyTemplatesQueryDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('accepts an in-range category string', async () => {
    const dto = plainToInstance(PolicyTemplatesQueryDto, {
      category: 'attendance',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a category over 100 chars', async () => {
    const dto = plainToInstance(PolicyTemplatesQueryDto, {
      category: 'x'.repeat(101),
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'category')).toBe(true);
  });
});

describe('RiskAlertsQueryDto', () => {
  it('passes with no params (all optional)', async () => {
    const dto = plainToInstance(RiskAlertsQueryDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('accepts in-range status + severity strings', async () => {
    const dto = plainToInstance(RiskAlertsQueryDto, {
      status: 'new',
      severity: 'high',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it.each([
    ['status', 'bogus'],
    ['status', 'open'],
    ['severity', 'urgent'],
    ['severity', 'HIGH'],
  ])('rejects %s=%s outside the allowlist', async (field, value) => {
    const dto = plainToInstance(RiskAlertsQueryDto, { [field]: value });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === field)).toBe(true);
  });

  it('rejects an over-length status', async () => {
    const dto = plainToInstance(RiskAlertsQueryDto, {
      status: 'x'.repeat(21),
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'status')).toBe(true);
  });
});
