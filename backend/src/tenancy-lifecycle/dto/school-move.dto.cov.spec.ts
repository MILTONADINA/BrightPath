import { plainToInstance } from 'class-transformer';
import { TenancyLifecycleSchoolTopologyQueryDto } from './school-move.dto';

describe('TenancyLifecycleSchoolTopologyQueryDto', () => {
  it('coerces limit', () => {
    const dto = plainToInstance(TenancyLifecycleSchoolTopologyQueryDto, {
      limit: '25',
    });
    expect(dto.limit).toBe(25);
  });
});
