import {
  featureDtoFindings,
  moduleControllers,
} from '../common/testing/feature-route-dto-census.spec-helper';
import {
  listHandlers,
  vocabularyFindings,
} from '../common/testing/feature-list-proof.spec-helper';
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
    expect(routes).toHaveLength(4);
    expect(dtos.size).toBeGreaterThanOrEqual(3);
    expect(findings).toEqual([]);
    expect((await vocabularyFindings(routes)).findings).toEqual([]);
  });

  it('has exactly one list', () => {
    expect(listHandlers(controllers)).toHaveLength(1);
  });
});
