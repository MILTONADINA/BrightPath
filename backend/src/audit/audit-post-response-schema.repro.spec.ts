import { AuditController } from './audit.controller';

/**
 * Repro for convergence module "audit", finding audit.controller.ts:51 (cycles
 * 1 and 2, low, INV-CONTRACT-023). POST /audit-logs has no success response
 * decorator, so OpenAPI publishes no schema for the raw audit_logs row that
 * AuditService.record returns (audit.service.ts:121). Note: INV-CONTRACT-023's
 * Applies-to line is finance-scoped, so clause applicability is arguable; this
 * spec only shows the factual gap.
 */
const SWAGGER_API_RESPONSE_KEY = 'swagger/apiResponse';

describe('REPRO audit.controller.ts:51 - POST /audit-logs publishes no success schema', () => {
  it('declares a success response with a schema for create()', () => {
    const responses = Reflect.getMetadata(
      SWAGGER_API_RESPONSE_KEY,
      AuditController.prototype.create,
    ) as Record<string, { type?: unknown; schema?: unknown }> | undefined;
    const success = responses?.['200'] ?? responses?.['201'];

    expect(success).toBeDefined();
    expect(success?.type ?? success?.schema).toBeDefined();
  });
});
