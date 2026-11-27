import { BRIGHTPATH_VALIDATION_PIPE_OPTIONS } from '../common/validation/brightpath-validation.pipe';
import {
  featureDtoFindings,
  moduleControllers,
} from '../common/testing/feature-route-dto-census.spec-helper';
import { LocalePolicyModule } from './locale-policy.module';
import { variantsForInstitution } from '../settings/locale-policy.helper';

/**
 * Feature 24 FR-002 (BP-GLOBAL-AC-002), proven over the LIVE route metadata of
 * every controller LocalePolicyModule registers (level structures, subjects,
 * settings, rights cases and erasure): each input is a bounded class-validator DTO or a
 * piped UUID, the strict global pipe refuses an unknown field of every
 * reachable DTO before any handler runs and never echoes it, and every list
 * route is capped at 100 with declared completeness.
 */
describe('NOT_PROVEN (see the test title): feature 24 BP-GLOBAL-AC-002 FR-002 locale-policy endpoint inputs', () => {
  it('NOT_PROVEN (the census reads DTO and Swagger metadata only and drives no list service, so a list that misreports completeness passes; closed vocabularies are not checked; only the settings variant view is driven): feature 24 BP-GLOBAL-AC-002 FR-002: every locale-policy endpoint takes a bounded whitelisted DTO or piped id, unknown fields are refused before the handler without echo, and every list is capped at 100 with declared completeness', async () => {
    expect(BRIGHTPATH_VALIDATION_PIPE_OPTIONS).toMatchObject({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const controllers = moduleControllers(LocalePolicyModule);
    expect(controllers.length).toBe(4);
    const { findings, routes, dtos } = await featureDtoFindings(controllers);
    expect(routes.length).toBe(14);
    expect(dtos.size).toBeGreaterThanOrEqual(14);
    expect(findings).toEqual([]);

    // The unpaged settings view really holds its 100-item cap and declares truncation.
    const findMany = jest.fn().mockResolvedValue(
      Array.from({ length: 101 }, (_, i) => ({
        id: `v-${i}`,
        kind: 'curriculum',
        code: `c-${i}`,
        name: 'Variant',
        version: '1',
        status: 'admitted',
        admitted_by_decision: true,
      })),
    );
    const view = await variantsForInstitution(
      { institution_schema_variants: { findMany } } as never,
      'primary',
    );
    expect(view.variants).toHaveLength(100);
    expect(view.truncated).toBe(true);
    expect(findMany.mock.calls[0][0].take).toBe(101);
  });
});
