import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { PaginationQueryDto } from './pagination.dto';

describe('PaginationQueryDto', () => {
  it('should pass with valid defaults', async () => {
    const dto = plainToInstance(PaginationQueryDto, {});
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail when limit exceeds 100', async () => {
    const dto = plainToInstance(PaginationQueryDto, { limit: 200 });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('accepts the page maximum and rejects one above it', async () => {
    const ok = await validate(
      plainToInstance(PaginationQueryDto, { page: 100000 }),
    );
    expect(ok).toHaveLength(0);
    const bad = await validate(
      plainToInstance(PaginationQueryDto, { page: 100001 }),
    );
    expect(bad.find((e) => e.property === 'page')).toBeDefined();
  });

  it.each([
    ['limit', '5abc'],
    ['limit', '1e1'],
    ['limit', ' 5'],
    ['limit', '5.5'],
    ['page', '3x'],
    ['page', '0x10'],
  ])('rejects the non-integer query string %s=%s', async (field, value) => {
    const errors = await validate(
      plainToInstance(PaginationQueryDto, { [field]: value }),
    );
    expect(errors.find((e) => e.property === field)).toBeDefined();
  });

  it('accepts plain digit query strings for limit and page', async () => {
    const dto = plainToInstance(PaginationQueryDto, { limit: '5', page: '2' });
    expect(await validate(dto)).toHaveLength(0);
    expect([dto.limit, dto.page]).toEqual([5, 2]);
  });

  it('should fail with invalid sort format', async () => {
    const dto = plainToInstance(PaginationQueryDto, { sort: 'bad_format' });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should pass with valid sort', async () => {
    const dto = plainToInstance(PaginationQueryDto, { sort: 'name:asc' });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should transform page string', async () => {
    const { plainToInstance } = require('class-transformer');
    const { validate } = require('class-validator');
    const { PaginationQueryDto } = require('./pagination.dto');
    const dto = plainToInstance(PaginationQueryDto, { page: '3' });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
