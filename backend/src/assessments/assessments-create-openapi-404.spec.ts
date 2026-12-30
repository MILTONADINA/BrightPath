import { DECORATORS } from '@nestjs/swagger';
import { AssessmentsController } from './assessments.controller';

// Ledger assessments-13: POST /assessments can answer 404 TENANT_NOT_FOUND
// (assessment-tenant-guard.ts, ErrorCode.TENANT_NOT_FOUND -> 404) when the
// caller has no tenant context, so the OpenAPI document must declare it.
describe('assessments-13 create route OpenAPI responses', () => {
  it('assessments-13 POST /assessments documents the 404 TENANT_NOT_FOUND response', () => {
    const responses = Reflect.getMetadata(
      DECORATORS.API_RESPONSE,
      AssessmentsController.prototype.create,
    );
    expect(Object.keys(responses ?? {})).toContain('404');
    expect(responses?.['404']?.description).toMatch(/tenant/i);
  });
});
