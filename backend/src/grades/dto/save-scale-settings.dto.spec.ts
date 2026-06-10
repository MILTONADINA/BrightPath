import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  SaveScaleSettingsDto,
  GradeScaleItemDto,
} from './save-scale-settings.dto';

describe('SaveScaleSettingsDto', () => {
  it('builds nested GradeScaleItemDto instances via the @Type factory', async () => {
    const dto = plainToInstance(SaveScaleSettingsDto, {
      settings: [
        { grade: 'A', min_score: 80, max_score: 100, points: 4 },
        {
          grade: 'B',
          min_score: 60,
          max_score: 79,
          points: 3,
          is_active: true,
        },
      ],
    });
    expect(dto.settings).toHaveLength(2);
    expect(dto.settings[0]).toBeInstanceOf(GradeScaleItemDto);
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a nested band with a non-numeric min_score', async () => {
    const dto = plainToInstance(SaveScaleSettingsDto, {
      settings: [
        { grade: 'A', min_score: 'x', max_score: 100, points: 4 },
      ],
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects when settings is not an array', async () => {
    const dto = plainToInstance(SaveScaleSettingsDto, { settings: 'nope' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'settings')).toBe(true);
  });
});
