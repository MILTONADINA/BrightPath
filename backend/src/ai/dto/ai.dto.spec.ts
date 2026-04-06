import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdateAiSettingsDto } from './ai.dto';

describe('UpdateAiSettingsDto', () => {
  it('validates with settings provided (L28 arm=0)', async () => {
    const dto = plainToInstance(UpdateAiSettingsDto, { settings: { key: 'value' }, name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'settings');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without settings (L28 arm=1)', async () => {
    const dto = plainToInstance(UpdateAiSettingsDto, { name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'settings');
    expect(propErrors).toHaveLength(0);
  });

});
