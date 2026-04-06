import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateOnboardingStateDto } from './create-onboarding-state.dto';

describe('CreateOnboardingStateDto', () => {
  it('validates with metadata provided (L44 arm=0)', async () => {
    const dto = plainToInstance(CreateOnboardingStateDto, { metadata: { key: 'value' }, name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'metadata');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without metadata (L44 arm=1)', async () => {
    const dto = plainToInstance(CreateOnboardingStateDto, { name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'metadata');
    expect(propErrors).toHaveLength(0);
  });

});
