import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { putFieldPublication } from './alumni-onboarding-binding.helper';
import { AlumniOnboardingEventsContributionController } from './alumni-onboarding-events-contribution.controller';
import { shapeAudit, shapeDb } from './alumni-shape.spec-helper';

/** INV-CONTRACT-023: a field-publication choice publishes what putFieldPublication returns. */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const PRINCIPAL = '44444444-4444-4444-8444-444444444444';

describe('INV-CONTRACT-023 alumni field publication responses match their published DTOs', () => {
  it('putField: a private choice and a wider choice awaiting review', async () => {
    const db = shapeDb();
    db.seed('alumni_identity_bindings', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      principal_id: PRINCIPAL,
    });
    const ports = {
      catalogue: async () => ({
        fields: ['employer'],
        audiences: ['SCHOOL_COMMUNITY'],
      }),
      recordFieldChoice: async () => ({ version: 2, requiresReview: true }),
    };
    const put = (audience: string) =>
      putFieldPublication({ prisma: db.prisma, audit: shapeAudit() }, ports, {
        tenantId: TENANT,
        organizationId: SCHOOL,
        principalId: PRINCIPAL,
        field: 'employer',
        value: 'Kenya Power',
        audience,
        purposes: ['DIRECTORY'],
        intentId: 'd3333333-3333-4333-8333-333333333333',
        expectedVersion: 1,
      });
    const choices = [await put('PRIVATE'), await put('SCHOOL_COMMUNITY')];
    expect(choices.map((c) => c.requires_review)).toEqual([false, true]);
    for (const value of choices) {
      expect(
        routeResponseMismatches(
          AlumniOnboardingEventsContributionController,
          'putField',
          value,
        ),
      ).toEqual([]);
    }
  });
});
