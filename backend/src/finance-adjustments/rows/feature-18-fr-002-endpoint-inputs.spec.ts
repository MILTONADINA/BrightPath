import { BRIGHTPATH_VALIDATION_PIPE_OPTIONS } from '../../common/validation/brightpath-validation.pipe';
import {
  featureDtoFindings,
  moduleControllers,
  pipeRefusal,
} from '../../common/testing/feature-route-dto-census.spec-helper';
import { FinanceAdjustmentsModule } from '../finance-adjustments.module';
import { FinanceAdjustmentsCorrectionListQueryDto } from '../dto/finance-adjustments-correction.dto';

/**
 * Feature 18 FR-002 (BP-GLOBAL-AC-002), proven over the LIVE route metadata of
 * every controller FinanceAdjustmentsModule registers: each body, query and
 * path input is a bounded class-validator DTO (or a piped UUID), the strict
 * global pipe refuses an unknown field of every reachable DTO before any
 * handler runs and never echoes the rejected value, and every list route is
 * capped at 100 per page with declared completeness.
 */
describe('NOT_PROVEN (see the test title): feature 18 BP-GLOBAL-AC-002 FR-002 finance-adjustments endpoint inputs', () => {
  it('NOT_PROVEN (the census reads DTO and Swagger metadata only and drives no list service, so a list that misreports completeness passes; closed vocabularies are not checked): feature 18 BP-GLOBAL-AC-002 FR-002: every finance-adjustments endpoint takes a bounded whitelisted DTO or piped id, unknown fields are refused before the handler without echo, and every list is capped at 100 with declared completeness', async () => {
    expect(BRIGHTPATH_VALIDATION_PIPE_OPTIONS).toMatchObject({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const controllers = moduleControllers(FinanceAdjustmentsModule);
    expect(controllers.length).toBe(5);
    const { findings, routes, dtos } = await featureDtoFindings(controllers);
    expect(routes.length).toBe(23);
    expect(dtos.size).toBeGreaterThanOrEqual(20);
    expect(findings).toEqual([]);

    // The census can fail: an over-cap page is refused on its limit field.
    const refusal = await pipeRefusal(
      FinanceAdjustmentsCorrectionListQueryDto,
      'query',
      { limit: '101' },
    );
    expect(JSON.stringify(refusal?.getResponse())).toContain('"path":"limit"');
  });
});
