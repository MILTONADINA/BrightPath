import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { ActivityEventListQueryDto } from './activity-lists.dto';

describe('activity list query dto', () => {
  it('coerces limit', () => {
    expect(
      plainToInstance(ActivityEventListQueryDto, { limit: '10' }).limit,
    ).toBe(10);
  });
});
