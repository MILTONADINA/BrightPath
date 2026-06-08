import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ListAssessmentsQueryDto } from './list-assessments.dto';

describe('ListAssessmentsQueryDto', () => {
  it('accepts a valid search string', () => {
    const dto = plainToInstance(ListAssessmentsQueryDto, { search: 'Final' });
    expect(validateSync(dto)).toHaveLength(0);
    expect(dto.search).toBe('Final');
  });

  it('allows search to be omitted', () => {
    const dto = plainToInstance(ListAssessmentsQueryDto, {});
    expect(validateSync(dto)).toHaveLength(0);
    expect(dto.search).toBeUndefined();
  });

  it('rejects a non-string search', () => {
    const dto = plainToInstance(ListAssessmentsQueryDto, { search: 123 });
    expect(validateSync(dto).length).toBeGreaterThan(0);
  });

  it('rejects a search longer than 200 chars', () => {
    const dto = plainToInstance(ListAssessmentsQueryDto, {
      search: 'x'.repeat(201),
    });
    expect(validateSync(dto).length).toBeGreaterThan(0);
  });
});
