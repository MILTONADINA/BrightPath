import { BadRequestException, ValidationPipe } from '@nestjs/common';
import {
  MaterialByClassQueryDto,
  MaterialByCoursesQueryDto,
  MaterialDetailedQueryDto,
  MaterialListQueryDto,
  MaterialPageQueryDto,
} from './material-page-query.dto';

// Same options as app-setup.ts: the cap must hold through the real pipe.
const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
const UUID = '11111111-1111-4111-8111-111111111111';
const run = (type: new () => object, value: object) =>
  pipe.transform(value, { type: 'query', metatype: type });

describe('material list query DTOs (class-validator, published in OpenAPI)', () => {
  it('coerces page and limit to numbers', async () => {
    await expect(
      run(MaterialDetailedQueryDto, { page: '3', limit: '25', classId: UUID }),
    ).resolves.toMatchObject({ page: 3, limit: 25, classId: UUID });
  });

  it('accepts an empty query (defaults apply downstream)', async () => {
    await expect(run(MaterialPageQueryDto, {})).resolves.toEqual({});
  });

  it.each([
    ['limit', '101'],
    ['limit', '0'],
    ['limit', '5abc'],
    ['limit', 'x'],
    ['limit', '1.5'],
    ['page', '0'],
    ['page', '-1'],
    ['page', '100001'],
    ['page', '5abc'],
  ])('rejects %s=%s with a 400', async (key, value) => {
    for (const type of [
      MaterialDetailedQueryDto,
      MaterialByClassQueryDto,
      MaterialByCoursesQueryDto,
    ]) {
      await expect(run(type, { [key]: value })).rejects.toThrow(
        BadRequestException,
      );
    }
  });

  it('keeps the endpoint-specific filters and rejects unknown params', async () => {
    await expect(
      run(MaterialByCoursesQueryDto, { courseIds: 'a,b' }),
    ).resolves.toMatchObject({ courseIds: 'a,b' });
    await expect(run(MaterialByClassQueryDto, { evil: '1' })).rejects.toThrow(
      BadRequestException,
    );
  });

  it.each([
    [MaterialDetailedQueryDto, 'classId'],
    [MaterialByClassQueryDto, 'classId'],
    [MaterialListQueryDto, 'classId'],
    [MaterialListQueryDto, 'courseId'],
    [MaterialListQueryDto, 'subjectId'],
  ])('rejects a non-UUID %s.%s with a 400', async (type, key) => {
    await expect(run(type, { [key]: 'not-a-uuid' })).rejects.toThrow(
      BadRequestException,
    );
    await expect(run(type, { [key]: UUID })).resolves.toMatchObject({
      [key]: UUID,
    });
  });

  it('rejects an empty by-class classId instead of answering []', async () => {
    await expect(run(MaterialByClassQueryDto, { classId: '' })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('caps the by-courses id COUNT even when the string is short enough', async () => {
    // 51 one-character entries: 101 characters, far under the length cap.
    const shortMany = Array.from({ length: 51 }, () => 'a').join(',');
    await expect(
      run(MaterialByCoursesQueryDto, { courseIds: shortMany }),
    ).rejects.toThrow(BadRequestException);
  });

  it('caps the by-courses id list length', async () => {
    const fifty = Array.from({ length: 50 }, () => UUID).join(',');
    await expect(
      run(MaterialByCoursesQueryDto, { courseIds: fifty }),
    ).resolves.toMatchObject({ courseIds: fifty });
    await expect(
      run(MaterialByCoursesQueryDto, { courseIds: `${fifty},${UUID}` }),
    ).rejects.toThrow(BadRequestException);
  });
});
