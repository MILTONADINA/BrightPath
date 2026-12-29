import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { shapeDb } from '../alumni/alumni-shape.spec-helper';
import { AlumniMetricsController } from './alumni-metrics.controller';
import { AlumniMetricsService } from './alumni-metrics.service';
import { COMPLETE_DEFINITION } from './alumni-outcomes.spec-helper';
import { unboundEvidence } from './governed-evidence/evidence-double.spec-helper';

/** INV-CONTRACT-023: metric activation publishes what AlumniMetricsService.activate returns. */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const CTX = { tenantId: TENANT, organizationId: SCHOOL, actorId: ACTOR };

describe('INV-CONTRACT-023 alumni metric responses match their published DTOs', () => {
  it('activate (first write and replay) is id, ACTIVE and version', async () => {
    const db = shapeDb();
    // No read here: the governed evidence service is never reached.
    const service = new AlumniMetricsService(db.prisma, unboundEvidence());
    const dto = {
      organization_id: SCHOOL,
      intent_id: '55555555-5555-4555-8555-555555555555',
      name: 'Employment within 12 months',
      event_inventory_ref: 'INV-1',
      purpose: 'school leadership review',
      legal_basis_ref: 'LB-08/legitimate-interest',
      population: 'graduates 2020-2024',
      denominator_rule: 'all cohort members',
      nonresponse_rule: 'reported separately',
      window: '2025-01..2025-12',
      retention: '5y then delete',
      min_cohort: 10,
      access_rule: 'leadership only',
      correction_route: 'registrar correction',
      kill_switch_owner_ref: 'owner:registrar',
    };
    // Every FR-001 element is bound (the fixture of COMPLETE_DEFINITION).
    expect(Object.keys(dto)).toEqual(
      expect.arrayContaining(Object.keys(COMPLETE_DEFINITION)),
    );
    const activated = await service.activate(CTX, dto);
    const replayed = await service.activate(CTX, dto);
    expect(replayed).toEqual(activated);
    for (const body of [activated, replayed]) {
      expect(
        routeResponseMismatches(AlumniMetricsController, 'activate', body),
      ).toEqual([]);
    }
  });
});
