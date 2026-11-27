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
      settings: [{ grade: 'A', min_score: 'x', max_score: 100, points: 4 }],
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects when settings is not an array', async () => {
    const dto = plainToInstance(SaveScaleSettingsDto, { settings: 'nope' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'settings')).toBe(true);
  });

  it('R11-08: rejects an empty settings array (@ArrayMinSize(1))', async () => {
    const dto = plainToInstance(SaveScaleSettingsDto, { settings: [] });
    const errors = await validate(dto);
    const arrErr = errors.find((e) => e.property === 'settings');
    expect(arrErr?.constraints).toHaveProperty('arrayMinSize');
  });

  it('R11-08: rejects an over-sized settings array (@ArrayMaxSize(100))', async () => {
    const settings = Array.from({ length: 101 }, () => ({
      grade: 'A',
      min_score: 80,
      max_score: 100,
      points: 4,
    }));
    const dto = plainToInstance(SaveScaleSettingsDto, { settings });
    const errors = await validate(dto);
    const arrErr = errors.find((e) => e.property === 'settings');
    expect(arrErr?.constraints).toHaveProperty('arrayMaxSize');
  });

  it('R11-08: rejects a band with a negative min_score (@Min(0))', async () => {
    const dto = plainToInstance(SaveScaleSettingsDto, {
      settings: [{ grade: 'A', min_score: -1, max_score: 100, points: 4 }],
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('R11-08: rejects a band with max_score above 100 (@Max(100))', async () => {
    const dto = plainToInstance(SaveScaleSettingsDto, {
      settings: [{ grade: 'A', min_score: 80, max_score: 500, points: 4 }],
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  /** See GradeScaleBandDto: the label lands in a VarChar(5) column. */
  it('REGRESSION: rejects a nested band label wider than the column', async () => {
    const dto = plainToInstance(SaveScaleSettingsDto, {
      settings: [
        { grade: 'Distinction', min_score: 80, max_score: 100, points: 4 },
      ],
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });
});
