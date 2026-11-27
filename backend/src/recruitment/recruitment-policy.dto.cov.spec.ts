import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ListRecruitmentPoliciesQueryDto } from './recruitment-policy.dto';

describe('recruitment policy list query', () => {
  it('coerces limit', () => {
    const dto = plainToInstance(ListRecruitmentPoliciesQueryDto, {
      limit: '8',
    });
    expect(dto.limit).toBe(8);
    expect(validateSync(dto)).toHaveLength(0);
  });
});
