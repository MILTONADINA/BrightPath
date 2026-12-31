import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { MarkableAttendanceClassesQueryDto } from './markable-attendance-classes.dto';

// C24: limit must go through the shared queryInt transform, so a repeated key
// or a partly numeric value is rejected instead of silently truncated. The list
// is a keyset page (feature 31 FR-047): it takes no page number.
describe('MarkableAttendanceClassesQueryDto query coercion', () => {
  it('rejects a repeated limit key instead of reading its first value', async () => {
    const dto = plainToInstance(MarkableAttendanceClassesQueryDto, {
      limit: ['1', '2'],
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toContain('limit');
  });

  it('refuses a page number', async () => {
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
