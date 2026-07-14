import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { TeacherLimitQueryDto } from './teacher-limit-query.dto';

describe('TeacherLimitQueryDto', () => {
  it('passes with no params (limit is optional)', async () => {
    const dto = plainToInstance(TeacherLimitQueryDto, {});
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.limit).toBeUndefined();
  });

  it('coerces an in-range numeric string via @Type(() => Number)', async () => {
    const dto = plainToInstance(TeacherLimitQueryDto, { limit: '25' });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.limit).toBe(25);
  });

  it('accepts the boundaries 1 and 100', async () => {
    const low = plainToInstance(TeacherLimitQueryDto, { limit: '1' });
    const high = plainToInstance(TeacherLimitQueryDto, { limit: '100' });
    expect(await validate(low)).toHaveLength(0);
    expect(await validate(high)).toHaveLength(0);
    expect(low.limit).toBe(1);
    expect(high.limit).toBe(100);
  });

  it('rejects a limit below 1', async () => {
    const dto = plainToInstance(TeacherLimitQueryDto, { limit: '0' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'limit')).toBe(true);
  });

  it('rejects a limit above 100', async () => {
    const dto = plainToInstance(TeacherLimitQueryDto, { limit: '101' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'limit')).toBe(true);
  });

  it('rejects a non-integer coerced value', async () => {
    const dto = plainToInstance(TeacherLimitQueryDto, { limit: '5.5' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'limit')).toBe(true);
  });
});
