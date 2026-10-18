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

  /**
   * A configured band label is written VERBATIM into `grades.letter_grade` by
   * three server-derived paths (grades-crud create, grades-update-data,
   * grades-import), none of which clamps it — and that column is
   * `@db.VarChar(5)` on the live contract (baseline "letter_grade" VARCHAR(5);
   * the one VARCHAR(20) widening in applied-ddl is on assignment_submissions,
   * a different table). Accepting a 20-character label at setup sold a tenant
   * a scale that made EVERY teacher's grade save fail at the column, long
   * after whoever configured it had gone. A TVET school labelling bands
   * "Distinction"/"Credit" is exactly the market CLAUDE.md names.
   */
  it('REGRESSION: rejects a label wider than grades.letter_grade', async () => {
    const dto = band(80, 100);
    dto.grade = 'Distinction';
    const errors = await validate(dto);
    expect(
      errors.find((e) => e.property === 'grade')?.constraints,
    ).toHaveProperty('maxLength');
  });

  it('still accepts every label the column can actually hold', async () => {
    for (const grade of ['A', 'B+', 'C-', 'PASS', 'ABCDE']) {
      const dto = band(80, 100);
      dto.grade = grade;
      expect(await validate(dto)).toEqual([]);
    }
  });
});
