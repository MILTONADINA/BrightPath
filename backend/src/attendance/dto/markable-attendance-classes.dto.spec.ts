import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { MarkableAttendanceClassesQueryDto } from './markable-attendance-classes.dto';

// C24: limit must go through the shared queryInt transform, so a repeated
// key or a partly numeric value is rejected instead of silently truncated.
describe('MarkableAttendanceClassesQueryDto query coercion', () => {
  it('takes no offset page: the parameter is refused (INV-VERIFY-202)', async () => {
    const dto = plainToInstance(MarkableAttendanceClassesQueryDto, {
      page: '2',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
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
      limit: '25',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.limit).toBe(25);
  });
});
