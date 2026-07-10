import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdateAiSettingsDto } from './ai.dto';

describe('UpdateAiSettingsDto', () => {
  it('accepts the real persisted toggle keys as booleans', async () => {
    const dto = plainToInstance(UpdateAiSettingsDto, {
      templates_enabled: false,
      message_suggestions_enabled: true,
      homework_generation_enabled: false,
      translation_enabled: true,
      daily_limit: 50,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('accepts a partial update (single toggle)', async () => {
    const dto = plainToInstance(UpdateAiSettingsDto, {
      translation_enabled: false,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('accepts an empty payload (all fields optional)', async () => {
    const dto = plainToInstance(UpdateAiSettingsDto, {});
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('rejects a non-boolean toggle value', async () => {
    const dto = plainToInstance(UpdateAiSettingsDto, {
      templates_enabled: 'yes',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'templates_enabled')).toBe(true);
  });

  it('rejects a non-integer daily_limit', async () => {
    const dto = plainToInstance(UpdateAiSettingsDto, { daily_limit: 1.5 });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'daily_limit')).toBe(true);
  });

  it('rejects a daily_limit below the minimum of 1', async () => {
    const dto = plainToInstance(UpdateAiSettingsDto, { daily_limit: 0 });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'daily_limit')).toBe(true);
  });
});
