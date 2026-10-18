import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CompetencyUnitsQueryDto,
  PlacementsQueryDto,
  TvetCatalogQueryDto,
} from './tvet.dto';

describe.each([
  ['competency units', CompetencyUnitsQueryDto],
  ['industry catalog', TvetCatalogQueryDto],
  ['placements', PlacementsQueryDto],
] as const)('%s pagination query', (_name, type) => {
  it('accepts and transforms the maximum bounded page size', async () => {
    const dto = plainToInstance(type, {
      limit: '100',
      after: 'opaque-cursor-tag',
    });
    const errors = await validate(dto);
    expect(errors).toEqual([]);
    expect(dto.limit).toBe(100);
    expect(dto.after).toBe('opaque-cursor-tag');
  });

  it.each(['0', '101'])('rejects out-of-range limit %s', async (limit) => {
    const errors = await validate(plainToInstance(type, { limit }));
    expect(errors.map((error) => error.property)).toContain('limit');
  });
});
