import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  AlumniOutcomesEmploymentQueryDto,
  AlumniOutcomesFreezeCohortDto,
} from './alumni-outcomes-employment.dto';

const UUID = '11111111-1111-4111-8111-111111111111';

describe('alumni employment dtos', () => {
  it('accepts a freeze and coerces the complete-population flag', async () => {
    const freeze = plainToInstance(AlumniOutcomesFreezeCohortDto, {
      organization_id: UUID,
      intent_id: UUID,
      purpose: 'RESEARCH',
      period_start: '2026-01-01',
      period_end: '2026-12-31',
      graduation_year_from: 2020,
      graduation_year_to: 2024,
      provenance_ref: 'source-1',
      selection_bias_note: 'survey respondents only',
    });
    expect(await validate(freeze)).toHaveLength(0);
    const query = plainToInstance(AlumniOutcomesEmploymentQueryDto, {
      organization_id: UUID,
      cohort_id: UUID,
      claim_complete_population: 'true',
    });
    expect(await validate(query)).toHaveLength(0);
    expect(query.claim_complete_population).toBe(true);
    const off = plainToInstance(AlumniOutcomesEmploymentQueryDto, {
      organization_id: UUID,
      cohort_id: UUID,
      claim_complete_population: 'false',
    });
    expect(off.claim_complete_population).toBe(false);
  });
});
