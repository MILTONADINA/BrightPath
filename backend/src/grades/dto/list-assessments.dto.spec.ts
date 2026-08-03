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

  it('parses and bounds the shared pagination contract', () => {
    const dto = plainToInstance(ListAssessmentsQueryDto, {
      page: '2',
      limit: '100',
    });
    expect(validateSync(dto)).toHaveLength(0);
    expect(dto.page).toBe(2);
    expect(dto.limit).toBe(100);

    const tooLarge = plainToInstance(ListAssessmentsQueryDto, {
      limit: '101',
    });
    expect(validateSync(tooLarge).length).toBeGreaterThan(0);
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

  it('accepts a class UUID and rejects a non-UUID class filter', () => {
    const classId = '11111111-1111-4111-8111-111111111111';
    const valid = plainToInstance(ListAssessmentsQueryDto, {
      class_id: classId,
    });
    expect(validateSync(valid)).toHaveLength(0);
    expect(valid.class_id).toBe(classId);

    const invalid = plainToInstance(ListAssessmentsQueryDto, {
      class_id: 'Grade 5',
    });
    expect(validateSync(invalid).length).toBeGreaterThan(0);
  });
});
