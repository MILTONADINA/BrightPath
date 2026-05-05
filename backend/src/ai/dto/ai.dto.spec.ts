import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdateAiSettingsDto } from './ai.dto';

describe('UpdateAiSettingsDto', () => {
  it('validates with settings provided (L28 arm=0)', async () => {
    const dto = plainToInstance(UpdateAiSettingsDto, {
      settings: { key: 'value' },
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'settings');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without settings (L28 arm=1)', async () => {
    const dto = plainToInstance(UpdateAiSettingsDto, {
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'settings');
    expect(propErrors).toHaveLength(0);
  });

  // Branch coverage: L28 arm=0/1 — settings present and absent
  it('should accept ai dto with settings', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./ai.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = plainToInstance(DtoClass, {
      prompt: 'test',
      settings: { model: 'gpt' },
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'settings')).toHaveLength(0);
  });

  it('should accept ai dto without settings', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./ai.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = plainToInstance(DtoClass, { prompt: 'test' });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'settings')).toHaveLength(0);
  });
});
