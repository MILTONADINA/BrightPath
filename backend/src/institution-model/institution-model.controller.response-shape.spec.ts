import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { InstitutionModelController } from './institution-model.controller';
import {
  SCHOOL,
  buildInstitutionModel,
  req,
  schoolCtx,
} from './institution-model.spec-fixture';

/**
 * INV-CONTRACT-023: the classification replay route publishes the report
 * `InstitutionModelClaimsService.replay` returns, with and without refusals,
 * driven through the real controller.
 */
describe('INV-CONTRACT-023 institution-model replay response matches its published DTO', () => {
  it('replayClaims: a clean page and a page with a refused stored promotion', async () => {
    const model = buildInstitutionModel();
    await model.claims.recordClaim(schoolCtx, {
      organization_id: SCHOOL,
      intent_id: '82000000-0000-4000-8000-0000000000aa',
      claim_id: 'CLAIM-REG-001',
      source_class: 'sketch',
      source_trace: ['BLUEPRINT.md#chapter-19'],
    });
    const query = { organization_id: SCHOOL, limit: 100, page: 1 };
    const clean = await model.controller.replayClaims(req as never, query);
    expect(clean.refusals).toEqual([]);
    model.rowsOf('institution_source_claims').push({
      id: 'stale-1',
      _seq: 999,
      tenant_id: schoolCtx.tenantId,
      organization_id: SCHOOL,
      claim_id: 'CLAIM-REG-003',
      source_class: 'candidate',
      source_trace: ['BLUEPRINT.md#chapter-20'],
      requested_status: 'approved',
      matrix_evidence_ref: null,
      created_at: new Date(),
    });
    const refused = await model.controller.replayClaims(req as never, query);
    expect(refused.refusals).toHaveLength(1);
    for (const body of [clean, refused]) {
      expect(
        routeResponseMismatches(
          InstitutionModelController,
          'replayClaims',
          body,
        ),
      ).toEqual([]);
    }
  });
});
