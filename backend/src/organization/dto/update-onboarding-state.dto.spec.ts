import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdateOnboardingStateDto } from './update-onboarding-state.dto';

describe('UpdateOnboardingStateDto', () => {
  it('validates with metadata provided (L44 arm=0)', async () => {
    const dto = plainToInstance(UpdateOnboardingStateDto, { metadata: { key: 'value' }, name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'metadata');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without metadata (L44 arm=1)', async () => {
    const dto = plainToInstance(UpdateOnboardingStateDto, { name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'metadata');
    expect(propErrors).toHaveLength(0);
  });

});
