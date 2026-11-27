import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CheckIpWhitelistDto,
  CreateErrorLogDto,
  CreateIpWhitelistDto,
  ErrorLogsQueryDto,
} from './misc-security.dto';

describe('CreateErrorLogDto', () => {
  it('passes with required + optional fields', async () => {
    const dto = plainToInstance(CreateErrorLogDto, {
      error_type: 'js',
      severity: 'high',
      message: 'boom',
      stack_trace: 'at x',
      context: { url: '/x' },
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an unknown severity and non-object context', async () => {
    const dto = plainToInstance(CreateErrorLogDto, {
      error_type: 'js',
      severity: 'apocalyptic',
      message: 'boom',
      context: 'nope',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'severity')).toBeDefined();
    expect(errors.find((e) => e.property === 'context')).toBeDefined();
  });

  it('fails without a message', async () => {
    const dto = plainToInstance(CreateErrorLogDto, {
      error_type: 'js',
      severity: 'low',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'message')).toBeDefined();
  });
});

describe('ErrorLogsQueryDto', () => {
  it('accepts an empty query and a string limit', async () => {
    expect(await validate(plainToInstance(ErrorLogsQueryDto, {}))).toHaveLength(
      0,
    );
    expect(
      await validate(plainToInstance(ErrorLogsQueryDto, { limit: '50' })),
    ).toHaveLength(0);
  });

  // Feature 79 FR-014: limit is a validated integer page size capped at 100
  // (a numeric 50 is a valid page size), not an unbounded string parsed later.
  it('accepts a numeric limit inside the 1..100 page bound', async () => {
    const dto = plainToInstance(ErrorLogsQueryDto, { limit: 50 });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.limit).toBe(50);
  });

  it('rejects a limit above 100, below 1, or not an integer', async () => {
    for (const limit of [101, '500', 0, '2.5', 'abc']) {
      const errors = await validate(
        plainToInstance(ErrorLogsQueryDto, { limit }),
      );
      expect(errors.map((e) => e.property)).toContain('limit');
    }
  });
});

describe('CreateIpWhitelistDto', () => {
  it('passes with every optional field', async () => {
    const dto = plainToInstance(CreateIpWhitelistDto, {
      ip_address: '10.0.0.1',
      description: 'office',
      is_active: true,
      expires_at: '2026-12-31T00:00:00.000Z',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a non-boolean is_active and bad expiry', async () => {
    const dto = plainToInstance(CreateIpWhitelistDto, {
      ip_address: '10.0.0.1',
      is_active: 'yes',
      expires_at: 'bad',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'is_active')).toBeDefined();
    expect(errors.find((e) => e.property === 'expires_at')).toBeDefined();
  });
});

describe('CheckIpWhitelistDto', () => {
  it('passes with an ip and rejects an over-length value', async () => {
    expect(
      await validate(plainToInstance(CheckIpWhitelistDto, { ip: '1.2.3.4' })),
    ).toHaveLength(0);
    const bad = plainToInstance(CheckIpWhitelistDto, { ip: 'x'.repeat(65) });
    expect((await validate(bad)).length).toBeGreaterThan(0);
  });
});
