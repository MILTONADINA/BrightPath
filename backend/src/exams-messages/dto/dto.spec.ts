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

  // R13-04: sort feeds a Prisma orderBy key — reject anything that is not the
  // `field_name:asc|desc` shape so a malformed value never reaches the DB.
  it('rejects a sort directive missing the direction', async () => {
    const dto = plainToInstance(AdminTablesQueryDto, { sort: 'created_at' });
    const errors = await validate(dto);
    expect(
      errors.find((e) => e.property === 'sort')?.constraints?.matches,
    ).toBeDefined();
  });

  it('rejects a sort directive with an invalid direction', async () => {
    const dto = plainToInstance(AdminTablesQueryDto, {
      sort: 'created_at:sideways',
    });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });

  it('rejects a sort column containing illegal characters', async () => {
    const dto = plainToInstance(AdminTablesQueryDto, { sort: 'a;DROP:asc' });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });

  it('accepts a well-formed ascending sort directive', async () => {
    const dto = plainToInstance(AdminTablesQueryDto, {
      sort: 'updated_at:asc',
    });
    expect(await validate(dto)).toHaveLength(0);
  });
});
