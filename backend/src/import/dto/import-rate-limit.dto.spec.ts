import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { RateLimitCheckDto, RateLimitConfigDto } from './import-rate-limit.dto';

describe('RateLimitCheckDto', () => {
  it('transforms a nested config into a RateLimitConfigDto instance', () => {
    const dto = plainToInstance(RateLimitCheckDto, {
      requestedCount: 5,
      config: {
        maxInvitesPerHour: 100,
        maxInvitesPerDay: 1000,
        maxBulkInviteSize: 500,
      },
    });
    expect(dto.config).toBeInstanceOf(RateLimitConfigDto);
    expect(validateSync(dto)).toHaveLength(0);
  });

  it('rejects an out-of-range nested config value', () => {
    const dto = plainToInstance(RateLimitCheckDto, {
      requestedCount: 5,
      config: {
        maxInvitesPerHour: -1,
        maxInvitesPerDay: 1000,
        maxBulkInviteSize: 500,
      },
    });
    expect(validateSync(dto).length).toBeGreaterThan(0);
  });
});
