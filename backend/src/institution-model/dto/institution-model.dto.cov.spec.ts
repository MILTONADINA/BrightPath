import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PagedSchoolQueryDto } from './institution-model.dto';

describe('institution model list query', () => {
  it('coerces page', () => {
    const dto = plainToInstance(PagedSchoolQueryDto, {
      page: '2',
      limit: '10',
    });
    expect(dto.page).toBe(2);
    expect(
      validateSync(dto).filter((error) => error.property === 'page'),
    ).toHaveLength(0);
  });
});
