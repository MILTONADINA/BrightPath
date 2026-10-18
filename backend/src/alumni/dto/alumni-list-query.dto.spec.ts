import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AlumniListQueryDto } from './alumni-list-query.dto';

describe('AlumniListQueryDto', () => {
  it('accepts the maximum legitimate page size and cursor', async () => {
    const dto = plainToInstance(AlumniListQueryDto, {
      limit: '100',
      graduationYear: '2024',
      after: 'opaque-cursor-tag',
    });

    expect(await validate(dto)).toHaveLength(0);
    expect(dto.limit).toBe(100);
    expect(dto.graduationYear).toBe(2024);
  });

  it('rejects an unbounded page size', async () => {
    const dto = plainToInstance(AlumniListQueryDto, { limit: '101' });
    expect(await validate(dto)).not.toHaveLength(0);
  });
});
