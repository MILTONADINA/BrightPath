import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { shapeDb } from '../alumni/alumni-shape.spec-helper';
import { AlumniRegulatorSubmissionsController } from './alumni-regulator-submissions.controller';
import { AlumniRegulatorSubmissionsService } from './alumni-regulator-submissions.service';

// The approved-schema registry is empty in this build; the shape proof needs
// a submission that passes validation, as the service cov spec does.
jest.mock('./alumni-regulator-schema.helper', () => ({
  assertRegulatorSubmissionValid: jest.fn(),
}));

/** INV-CONTRACT-023: regulator submission publishes what submit returns. */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const CTX = { tenantId: TENANT, organizationId: SCHOOL, actorId: ACTOR };
const COHORT = '66666666-6666-4666-8666-666666666666';

describe('INV-CONTRACT-023 alumni regulator submission responses match their published DTOs', () => {
  it('submit: first write, intent replay and duplicate dataset', async () => {
    const db = shapeDb();
    db.seed('alumni_outcome_cohorts', {
      id: COHORT,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      purpose: 'REGULATORY',
      member_digest: 'a'.repeat(64),
    });
    const service = new AlumniRegulatorSubmissionsService(db.prisma);
    const input = {
      organization_id: SCHOOL,
      regulator: 'REG-A',
      schema_regulator: 'REG-A',
      schema_version: '2',
      authority_ref: 'AUTH-A',
      cohort_id: COHORT,
      dataset_fields: ['employment_status'],
    };
    const first = {
      ...input,
      intent_id: '55555555-5555-4555-8555-555555555555',
    };
    const submitted = await service.submit(CTX, first);
    const replayed = await service.submit(CTX, first);
    const duplicate = await service.submit(CTX, {
      ...input,
      intent_id: '77777777-7777-4777-8777-777777777777',
    });
    expect(replayed).toEqual(submitted);
    expect(duplicate).toEqual(submitted);
    for (const body of [submitted, replayed, duplicate]) {
      expect(
        routeResponseMismatches(
          AlumniRegulatorSubmissionsController,
          'submit',
          body,
        ),
      ).toEqual([]);
    }
  });
});
