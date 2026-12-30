import { plainToInstance } from 'class-transformer';
import { ClinicalListQueryDto } from './clinical.dto';

describe('ClinicalListQueryDto', () => {
  it('coerces limit', () => {
    expect(plainToInstance(ClinicalListQueryDto, { limit: '25' }).limit).toBe(
      25,
    );
  });
});
