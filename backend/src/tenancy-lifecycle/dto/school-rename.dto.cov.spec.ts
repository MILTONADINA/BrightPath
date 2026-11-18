import { plainToInstance } from 'class-transformer';
import { TenancyLifecycleRenameSchoolDto } from './school-rename.dto';

describe('TenancyLifecycleRenameSchoolDto', () => {
  it('coerces base_version', () => {
    const dto = plainToInstance(TenancyLifecycleRenameSchoolDto, {
      display_name: 'North',
      base_version: '3',
      intent_id: 'idem-test-1',
    });
    expect(dto.base_version).toBe(3);
  });
});
