import {
  featureDtoFindings,
  moduleControllers,
} from '../common/testing/feature-route-dto-census.spec-helper';
import {
  listHandlers,
  vocabularyFindings,
} from '../common/testing/feature-list-proof.spec-helper';
import { RESPONSE_DTO_KEY } from '../common/validation/response-projection';
import {
  ProgressionPolicyPageDto,
  ProgressionPolicyViewDto,
} from './dto/progression-policy.dto';
import { ProgressionPoliciesController } from './progression-policies.controller';
import { ProgressionPolicyModule } from './progression-policy.module';

/**
 * BP-GLOBAL-AC-002 for the progression policy routes, which live in their own
 * module: every input is a bounded, whitelisted DTO or a piped scalar, the one
 * list is capped at 100 with declared completeness, and no route replaces the
 * strict pipe. Paging over real rows is in progression-policies.http.spec.ts.
 */
describe('progression policy route inputs', () => {
  const controllers = moduleControllers(ProgressionPolicyModule);

  it('has no unvalidated, unbounded or uncapped input', async () => {
    const { findings, routes, dtos } = await featureDtoFindings(controllers);
    expect(routes).toHaveLength(6);
    expect(dtos.size).toBeGreaterThanOrEqual(3);
    expect(findings).toEqual([]);
    expect((await vocabularyFindings(routes)).findings).toEqual([]);
  });

  it('has exactly two lists', () => {
    expect(listHandlers(controllers)).toHaveLength(2);
  });

  it('projects every response onto its published view', () => {
    const view = (name: 'draft' | 'approve' | 'list' | 'read') =>
      Reflect.getMetadata(
        RESPONSE_DTO_KEY,
        ProgressionPoliciesController.prototype[name],
      );
    expect(view('draft')).toBe(ProgressionPolicyViewDto);
    expect(view('approve')).toBe(ProgressionPolicyViewDto);
    expect(view('list')).toBe(ProgressionPolicyPageDto);
    expect(view('read')).toBe(ProgressionPolicyViewDto);
  });
});
