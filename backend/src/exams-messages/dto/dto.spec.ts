import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { AdminTablesQueryDto } from './admin-tables-query.dto';

describe('AdminTablesQueryDto', () => {
  it('coerces string numbers and passes with valid values', async () => {
    const dto = plainToInstance(AdminTablesQueryDto, {
      page: '2',
      pageSize: '50',
      sort: 'created_at:desc',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.page).toBe(2);
    expect(dto.pageSize).toBe(50);
  });

  it('passes with no params', async () => {
    const dto = plainToInstance(AdminTablesQueryDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('accepts page=0 (0-indexed first page)', async () => {
    const dto = plainToInstance(AdminTablesQueryDto, { page: '0' });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('fails when page is below the minimum (negative)', async () => {
    const dto = plainToInstance(AdminTablesQueryDto, { page: '-1' });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });

  it('fails when pageSize exceeds the maximum', async () => {
    const dto = plainToInstance(AdminTablesQueryDto, { pageSize: '101' });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });

  it('fails when sort is not a string', async () => {
    const dto = plainToInstance(AdminTablesQueryDto, { sort: 123 });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });
});
