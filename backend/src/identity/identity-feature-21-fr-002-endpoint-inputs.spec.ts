import { BRIGHTPATH_VALIDATION_PIPE_OPTIONS } from '../common/validation/brightpath-validation.pipe';
import {
  featureDtoFindings,
  moduleControllers,
} from '../common/testing/feature-route-dto-census.spec-helper';
import { IdentityModule } from './identity.module';
import { PAYER_ITEMS_MAX } from './learner-relationship-payer-items.helper';

/**
 * Feature 21 FR-002 (BP-GLOBAL-AC-002) over the LIVE route metadata of every
 * controller IdentityModule registers. What IS true: every input is a bounded
 * class-validator DTO or a piped id, the strict pipe refuses an unknown field
 * of every reachable DTO before any handler without echoing it, and every
 * paged list is capped at 100 with declared completeness. The one gap keeps
 * the row unproven: GET identity/contexts returns every live context in one
 * response with no page cap (IdentityContextListDto publishes `complete` as
 * "Always true"); capping it changes that published contract and therefore
 * the generated Dart SDK (packages/dart-sdk), outside this backend lane.
 */
describe('feature 21 FR-002 identity endpoint inputs (unproven row, see the test title)', () => {
  it('feature 21 BP-GLOBAL-AC-002 FR-002 NOT_PROVEN (GET identity/contexts is an uncapped list; a 100 cap changes the published IdentityContextListDto contract and the generated Dart SDK): every other identity input is a bounded whitelisted DTO and every paged list is capped at 100', async () => {
    expect(BRIGHTPATH_VALIDATION_PIPE_OPTIONS).toMatchObject({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const controllers = moduleControllers(IdentityModule);
    expect(controllers.length).toBe(7);
    const { findings, routes, dtos } = await featureDtoFindings(controllers);
    expect(routes.length).toBe(22);
    expect(dtos.size).toBeGreaterThanOrEqual(18);
    expect([...findings].sort()).toEqual(
      [
        'GET LearnerRelationshipsSelfController.myObligations relationships/me/obligations: page size is fixed by the server',
        'GET IdentityAccountController.listContexts contexts: page size is not capped at 100',
      ].sort(),
    );
    // The payer obligation page is server-fixed at 100 items.
    expect(PAYER_ITEMS_MAX).toBe(100);
  });
});
