import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateAssessmentDto } from './create-assessment.dto';

// assessments-14: weight is stored in Decimal(5,2); the DTO must reject a
// weight with more than two decimal places rather than let the column round it.
async function weightErrors(weight: number): Promise<string[]> {
  const dto = plainToInstance(CreateAssessmentDto, {
    title: 'Mid-term',
    weight,
  });
  const errors = await validate(dto);
  return errors
    .filter((error) => error.property === 'weight')
    .flatMap((error) => Object.keys(error.constraints ?? {}));
}

describe('CreateAssessmentDto weight precision (assessments-14)', () => {
  it('rejects a weight with three decimal places', async () => {
    expect(await weightErrors(12.345)).not.toEqual([]);
  });

  it('accepts a weight with two decimal places (positive control)', async () => {
    expect(await weightErrors(12.34)).toEqual([]);
  });
});
