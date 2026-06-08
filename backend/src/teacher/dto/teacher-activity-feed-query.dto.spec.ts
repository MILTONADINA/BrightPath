import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { TeacherActivityFeedQueryDto } from './teacher-activity-feed-query.dto';

describe('TeacherActivityFeedQueryDto', () => {
  it('passes with no params (all optional)', async () => {
    const dto = plainToInstance(TeacherActivityFeedQueryDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('coerces and accepts in-range numeric strings', async () => {
    const dto = plainToInstance(TeacherActivityFeedQueryDto, {
      limit: '20',
      offset: '0',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.limit).toBe(20);
    expect(dto.offset).toBe(0);
  });

  it('rejects a limit below 1', async () => {
    const dto = plainToInstance(TeacherActivityFeedQueryDto, { limit: 0 });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'limit')).toBe(true);
  });

  it('rejects a negative offset', async () => {
    const dto = plainToInstance(TeacherActivityFeedQueryDto, { offset: -3 });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'offset')).toBe(true);
  });
});
