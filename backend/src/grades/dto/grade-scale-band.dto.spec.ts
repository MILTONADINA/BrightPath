import { validate } from 'class-validator';
import { GradeScaleBandDto } from './grade-scale-band.dto';

const band = (minScore: number, maxScore: number): GradeScaleBandDto => {
  const dto = new GradeScaleBandDto();
  dto.grade = 'A';
  dto.min_score = minScore;
  dto.max_score = maxScore;
  dto.points = 4;
  return dto;
};

describe('GradeScaleBandDto', () => {
  it('accepts an ordered score range', async () => {
    await expect(validate(band(80, 100))).resolves.toEqual([]);
  });

  it('rejects a range whose minimum exceeds its maximum', async () => {
    const errors = await validate(band(90, 80));

    expect(errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          property: 'min_score',
          constraints: expect.objectContaining({
            minScoreNotAboveMax: 'min_score must not exceed max_score',
          }),
        }),
      ]),
    );
  });
});
