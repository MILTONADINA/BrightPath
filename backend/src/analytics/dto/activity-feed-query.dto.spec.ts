import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ActivityFeedQueryDto } from './activity-feed-query.dto';

describe('ActivityFeedQueryDto', () => {
  it('passes with no params (all optional)', async () => {
    const dto = plainToInstance(ActivityFeedQueryDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('coerces and accepts in-range numeric strings', async () => {
    const dto = plainToInstance(ActivityFeedQueryDto, {
      limit: '50',
      offset: '5',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.limit).toBe(50);
    expect(dto.offset).toBe(5);
  });

  it('rejects a limit above 100', async () => {
    const dto = plainToInstance(ActivityFeedQueryDto, { limit: 101 });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'limit')).toBe(true);
  });

  it('rejects a negative offset', async () => {
    const dto = plainToInstance(ActivityFeedQueryDto, { offset: -1 });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'offset')).toBe(true);
  });
});
