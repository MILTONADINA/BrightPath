import type { research_results } from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityResearchResultController } from './university-research-result.controller';
import { UniversityResearchResultService } from './university-research-result.service';
import { resultDigest } from './university-research-result.helper';
import {
  AT,
  INTENT,
  ORG,
  PROJECT,
  ROW_ID,
  TENANT,
  USER,
  asPrisma,
  fakePrisma,
  grantingCapability,
  researchContext,
  seedProject,
} from './university-research-shape.spec-helper';

/**
 * INV-CONTRACT-023: a result publishes `resultView` (stored reasons mapped to
 * `{ text, source_ref }`). The committed intent and a fresh write use the
 * same mapper over a `research_results` row.
 */
describe('INV-CONTRACT-023 university research result response matches its published DTO', () => {
  it('issue: the committed result', async () => {
    const fake = fakePrisma();
    seedProject(fake);
    const dto = {
      intent_id: INTENT,
      outcome_label: 'pass',
      reasons: [{ text: 'Defence passed', source_ref: 'decision-1' }],
    };
    const row: research_results = {
      id: ROW_ID,
      tenant_id: TENANT,
      organization_id: ORG,
      project_id: PROJECT,
      version: 1,
      outcome_label: 'pass',
      reasons: [{ text: 'Defence passed', sourceRef: 'decision-1' }],
      award_projection: 'pending',
      issued_by: USER,
      intent_id: INTENT,
      intent_digest: resultDigest(PROJECT, dto),
      created_at: AT,
    };
    fake.research_results.findFirst.mockResolvedValue(row);
    const service = new UniversityResearchResultService(
      asPrisma(fake),
      grantingCapability() as never,
    );
    const body = await service.issue(researchContext(), PROJECT, dto);
    expect(body.reasons).toHaveLength(1);
    expect(
      routeResponseMismatches(
        UniversityResearchResultController,
        'issue',
        body,
      ),
    ).toEqual([]);
  });
});
