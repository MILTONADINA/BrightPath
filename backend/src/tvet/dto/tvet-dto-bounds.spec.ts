import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CreateCompetencyAssessmentDto,
  CreateLogbookEntriesDto,
  UpdateCompetencyAssessmentDto,
} from './tvet.dto';

/**
 * Input-validation gap: CreateLogbookEntriesDto.week_number used a bare @IsInt()
 * with no @Min/@Max, admitting negative or 2^31-scale values. Mirror the sibling
 * UpdateLogbookEntryDto bound (week_number 0..104).
 */
describe('tvet logbook DTO week_number bounds', () => {
  const base = {
    attachment_id: '11111111-2222-4333-8444-555555555555',
    entry_date: '2026-01-15',
    activities_description: 'Serviced engines',
  };

  async function errorsFor(value: unknown) {
    const dto = plainToInstance(CreateLogbookEntriesDto, {
      ...base,
      week_number: value,
    });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === 'week_number');
  }

  it('rejects a negative value', async () => {
    expect(await errorsFor(-1)).not.toHaveLength(0);
  });

  it('rejects a value over the 104 cap', async () => {
    expect(await errorsFor(105)).not.toHaveLength(0);
  });

  it('accepts a normal in-bounds value', async () => {
    expect(await errorsFor(12)).toHaveLength(0);
  });

  it('accepts an omitted value (optional)', async () => {
    expect(await errorsFor(undefined)).toHaveLength(0);
  });
});

/**
 * R91: competency theory_result / practical_result were bare @IsString, so any
 * free-text leaked in. tvet-assessments.service derives overall_result purely
 * from `=== 'competent'`, so an out-of-vocabulary value silently degraded the
 * record to not_yet_competent. Constrain to the persisted vocabulary at the edge.
 */
describe('competency assessment result enum', () => {
  const VALID = ['competent', 'not_yet_competent', 'absent'];

  async function createErrorsFor(value: unknown, field: string) {
    const dto = plainToInstance(CreateCompetencyAssessmentDto, {
      student_id: '11111111-2222-4333-8444-555555555555',
      unit_id: '11111111-2222-4333-8444-555555555556',
      enrollment_id: '11111111-2222-4333-8444-555555555557',
      [field]: value,
    });
    return (await validate(dto)).filter((e) => e.property === field);
  }

  async function updateErrorsFor(value: unknown, field: string) {
    const dto = plainToInstance(UpdateCompetencyAssessmentDto, {
      [field]: value,
    });
    return (await validate(dto)).filter((e) => e.property === field);
  }

  for (const field of ['theory_result', 'practical_result']) {
    it(`create rejects an out-of-vocabulary ${field}`, async () => {
      expect(await createErrorsFor('passed', field)).not.toHaveLength(0);
    });

    it(`update rejects an out-of-vocabulary ${field}`, async () => {
      expect(await updateErrorsFor('passed', field)).not.toHaveLength(0);
    });

    for (const v of VALID) {
      it(`create accepts ${field}='${v}'`, async () => {
        expect(await createErrorsFor(v, field)).toHaveLength(0);
      });
    }

    it(`create accepts an omitted ${field} (optional)`, async () => {
      expect(await createErrorsFor(undefined, field)).toHaveLength(0);
    });
  }
});
