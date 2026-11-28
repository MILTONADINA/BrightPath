import { BRIGHTPATH_VALIDATION_PIPE_OPTIONS } from '../../common/validation/brightpath-validation.pipe';
import {
  featureDtoFindings,
  moduleControllers,
} from '../../common/testing/feature-route-dto-census.spec-helper';
import { LearnerMembershipModule } from '../learner-membership.module';

/**
 * Feature 22 FR-002 (BP-GLOBAL-AC-002), proven over the LIVE route metadata of
 * every controller LearnerMembershipModule registers (decisions, corrections,
 * re-entries, batches, transfers, history): each input is a bounded
 * class-validator DTO or a piped UUID, the strict global pipe refuses an
 * unknown field of every reachable DTO before any handler runs and never
 * echoes it, and every list route is capped at 100 with declared completeness.
 */
describe('NOT_PROVEN (see the test title): feature 22 BP-GLOBAL-AC-002 FR-002 learner-membership endpoint inputs', () => {
  it('NOT_PROVEN (the census reads DTO and Swagger metadata only and drives no list service, so a list that misreports completeness passes; closed vocabularies are not checked): feature 22 BP-GLOBAL-AC-002 FR-002: every learner-membership endpoint takes a bounded whitelisted DTO or piped id, unknown fields are refused before the handler without echo, and every list is capped at 100 with declared completeness', async () => {
    expect(BRIGHTPATH_VALIDATION_PIPE_OPTIONS).toMatchObject({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const controllers = moduleControllers(LearnerMembershipModule);
    expect(controllers.length).toBe(3);
    const { findings, routes, dtos } = await featureDtoFindings(controllers);
    expect(routes.length).toBe(18);
    expect(dtos.size).toBeGreaterThanOrEqual(18);
    expect(findings).toEqual([]);
  });
});
