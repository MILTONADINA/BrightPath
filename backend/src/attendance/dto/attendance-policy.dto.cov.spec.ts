import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PoliciesQueryDto } from './attendance-policy.dto';

describe('PoliciesQueryDto', () => {
  it('coerces limit and before_version_no from query strings', async () => {
    const dto = plainToInstance(PoliciesQueryDto, {
      limit: '20',
      before_version_no: '3',
    });
    expect(await validate(dto)).toEqual([]);
    expect(dto.limit).toBe(20);
    expect(dto.before_version_no).toBe(3);
  });
});
