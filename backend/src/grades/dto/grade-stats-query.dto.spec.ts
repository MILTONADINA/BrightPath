import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { GradeStatsQueryDto } from './grade-stats-query.dto';

describe('GradeStatsQueryDto', () => {
  it('accepts a valid UUID termId', () => {
    const dto = plainToInstance(GradeStatsQueryDto, {
      termId: '7a6a436a-de4b-4ce6-9c11-f95bea13c116',
    });
    expect(validateSync(dto)).toHaveLength(0);
  });

  it('rejects a non-UUID termId', () => {
    const dto = plainToInstance(GradeStatsQueryDto, { termId: 'not-a-uuid' });
    expect(validateSync(dto).length).toBeGreaterThan(0);
  });

  it('rejects a missing termId', () => {
    const dto = plainToInstance(GradeStatsQueryDto, {});
    expect(validateSync(dto).length).toBeGreaterThan(0);
  });
});
