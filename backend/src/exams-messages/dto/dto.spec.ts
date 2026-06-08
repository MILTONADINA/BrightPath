import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ExamSlotsQueryDto } from './exam-slots-query.dto';
import { AdminTablesQueryDto } from './admin-tables-query.dto';

describe('ExamSlotsQueryDto', () => {
  it('passes with a valid uuid term_id', async () => {
    const dto = plainToInstance(ExamSlotsQueryDto, {
      term_id: '11111111-1111-4111-8111-111111111111',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('passes when term_id is omitted', async () => {
    const dto = plainToInstance(ExamSlotsQueryDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('fails when term_id is not a uuid', async () => {
    const dto = plainToInstance(ExamSlotsQueryDto, { term_id: 'nope' });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });
});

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
