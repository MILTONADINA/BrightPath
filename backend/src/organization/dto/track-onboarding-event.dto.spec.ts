import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { TrackOnboardingEventDto } from './track-onboarding-event.dto';

describe('TrackOnboardingEventDto', () => {
  it('validates with metadata provided (L20 arm=0)', async () => {
    const dto = plainToInstance(TrackOnboardingEventDto, { metadata: { key: 'value' }, name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'metadata');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without metadata (L20 arm=1)', async () => {
    const dto = plainToInstance(TrackOnboardingEventDto, { name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'metadata');
    expect(propErrors).toHaveLength(0);
  });

});
