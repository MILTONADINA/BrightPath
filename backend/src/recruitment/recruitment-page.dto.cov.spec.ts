import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { RecruitmentPageQueryDto } from './recruitment-page.dto';

describe('recruitment page query', () => {
  it('coerces limit', () => {
    const dto = plainToInstance(RecruitmentPageQueryDto, { limit: '15' });
    expect(dto.limit).toBe(15);
    expect(validateSync(dto)).toHaveLength(0);
  });
});
