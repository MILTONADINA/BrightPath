import type { OpenAPIObject } from '@nestjs/swagger';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';

// The handler already returns a success-shaped body, so the global response
// interceptor passes it through without adding data or meta fields.
export const TEST_DATA_CLEANUP_SUCCESS_SCHEMA: SchemaObject = {
  type: 'object',
  required: ['success', 'message'],
  properties: {
    success: { type: 'boolean', enum: [true] },
    message: { type: 'string', example: 'Test data cleaned up' },
  },
};

/**
 * INV-SEC-103 / INV-CONTRACT-032: preserve the released operation without
 * registering its destructive controller. This is contract data only, not a
 * Nest module, handler or runtime opt-in. Global response transforms still run.
 */
export function retainDeprecatedTestDataContract(
  document: OpenAPIObject,
): OpenAPIObject {
  const path = '/api/v1/admin/test-data/cleanup';
  document.paths[path] ??= {};
  document.paths[path].delete ??= {
    operationId: 'AdminController_cleanupTestData',
    deprecated: true,
    parameters: [],
    summary: 'Clean up test data (explicit dev/test only)',
    description:
      'Deprecated development/test utility. Not registered by default; returns ' +
      '404 unless ADMIN_TEST_DATA_CLEANUP_ENABLED=true in an explicit, ' +
      'non-release-restricted development/test runtime. Never available in production.',
    tags: ['Admin'],
    security: [{ 'supabase-jwt': [] }],
    responses: {
      '200': {
        description: 'Test data cleaned up',
        content: {
          'application/json': { schema: TEST_DATA_CLEANUP_SUCCESS_SCHEMA },
        },
      },
      '401': { description: 'Unauthorized' },
      '403': { description: 'Forbidden - admin only' },
      '404': { description: 'Not registered in this runtime' },
    },
  };
  return document;
}
