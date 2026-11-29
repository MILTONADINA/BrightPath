import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { shapeDb } from '../alumni/alumni-shape.spec-helper';
import { AlumniEmploymentOutcomesService } from './alumni-employment-outcomes.service';
import { AlumniOutcomeReportsController } from './alumni-outcome-reports.controller';

/** INV-CONTRACT-023: cohort freezing publishes what freezeCohort returns. */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const CTX = { tenantId: TENANT, organizationId: SCHOOL, actorId: ACTOR };

describe('INV-CONTRACT-023 alumni outcome report responses match their published DTOs', () => {
  it('freezeCohort (first write and replay) carries no person id', async () => {
    const db = shapeDb();
    for (const year of [2021, 2022]) {
      db.seed('alumni', { tenant_id: TENANT, graduation_year: year });
    }
    const service = new AlumniEmploymentOutcomesService(db.prisma, {} as never);
    const dto = {
      organization_id: SCHOOL,
      intent_id: '55555555-5555-4555-8555-555555555555',
      purpose: 'RESEARCH' as const,
      period_start: '2025-01-01',
      period_end: '2025-12-31',
      graduation_year_from: 2020,
      graduation_year_to: 2024,
      provenance_ref: 'survey-2025',
      selection_bias_note: 'Respondents only',
    };
    const frozen = await service.freezeCohort(CTX, dto);
    const replayed = await service.freezeCohort(CTX, dto);
    expect(frozen.row_count).toBe(2);
    expect(replayed).toEqual(frozen);
    for (const body of [frozen, replayed]) {
      expect(
        routeResponseMismatches(
          AlumniOutcomeReportsController,
          'freezeCohort',
          body,
        ),
      ).toEqual([]);
    }
  });
});
