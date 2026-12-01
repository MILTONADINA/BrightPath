import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { MarkableAttendanceClassesQueryDto } from './markable-attendance-classes.dto';

// C24: page/limit must go through the shared queryInt transform, so a repeated
// key or a partly numeric value is rejected instead of silently truncated.
describe('MarkableAttendanceClassesQueryDto query coercion', () => {
  it('rejects a repeated page key instead of reading its first value', async () => {
    const dto = plainToInstance(MarkableAttendanceClassesQueryDto, {
      page: ['1', '2'],
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toContain('page');
  });

  it('rejects a partly numeric limit instead of truncating it', async () => {
    const dto = plainToInstance(MarkableAttendanceClassesQueryDto, {
      limit: '5abc',
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toContain('limit');
  });

  it('still accepts plain digit strings', async () => {
    const dto = plainToInstance(MarkableAttendanceClassesQueryDto, {
      page: '1',
      limit: '25',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.page).toBe(1);
    expect(dto.limit).toBe(25);
  });

  it('refuses an offset page past the first (continuation cursors only)', async () => {
    const dto = plainToInstance(MarkableAttendanceClassesQueryDto, {
      page: '3',
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toContain('page');
  });
});
