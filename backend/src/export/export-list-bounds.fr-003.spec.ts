import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CursorListQueryDto } from '../common/dto/cursor-list-query.dto';

/**
 * FR-003 (BPB-API-COHORT-EXPORT): every list endpoint bounds its page size at
 * 100. The export job list route (GET /exports) takes CursorListQueryDto, so an
 * over-cap page is refused by the query DTO before any read runs.
 */
describe('FR-003 list page size is bounded at 100 by the query DTO', () => {
  const check = (limit: number) =>
    validateSync(plainToInstance(CursorListQueryDto, { limit }));

  it('FR-003 refuses a page above 100 rows before any query runs', () => {
    expect(check(101).length).toBeGreaterThan(0);
    expect(check(10_000).length).toBeGreaterThan(0);
  });

  it('FR-003 accepts a page of exactly 100 rows and a page of 1 row', () => {
    expect(check(100)).toHaveLength(0);
    expect(check(1)).toHaveLength(0);
  });
});
