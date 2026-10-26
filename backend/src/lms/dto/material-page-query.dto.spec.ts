import { BadRequestException, ValidationPipe } from '@nestjs/common';
import {
  MaterialByClassQueryDto,
  MaterialByCoursesQueryDto,
  MaterialDetailedQueryDto,
  MaterialPageQueryDto,
} from './material-page-query.dto';

// Same options as app-setup.ts: the cap must hold through the real pipe.
const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
const run = (type: new () => object, value: object) =>
  pipe.transform(value, { type: 'query', metatype: type });

describe('material list query DTOs (class-validator, published in OpenAPI)', () => {
  it('coerces page and limit to numbers', async () => {
    await expect(
      run(MaterialDetailedQueryDto, { page: '3', limit: '25', classId: 'c' }),
    ).resolves.toMatchObject({ page: 3, limit: 25, classId: 'c' });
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
});
