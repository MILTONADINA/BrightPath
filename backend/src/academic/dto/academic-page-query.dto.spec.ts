import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  AcademicPageQueryDto,
  academicPageWindow,
} from './academic-page-query.dto';

const check = (raw: Record<string, unknown>) =>
  validate(plainToInstance(AcademicPageQueryDto, raw));

describe('AcademicPageQueryDto', () => {
  it('accepts an empty query and page/limit up to 100', async () => {
    expect(await check({})).toHaveLength(0);
    expect(await check({ page: '2', limit: '100' })).toHaveLength(0);
  });

  it.each([{ limit: '101' }, { limit: '0' }, { page: '0' }, { limit: 'x' }])(
    'rejects %j',
    async (raw) => {
      expect((await check(raw)).length).toBeGreaterThan(0);
    },
  );

  it('derives skip/take with defaults page 1, limit 100', () => {
    expect(academicPageWindow()).toEqual({ skip: 0, take: 100 });
    expect(academicPageWindow({ page: 3, limit: 20 })).toEqual({
      skip: 40,
      take: 20,
    });
  });
});
