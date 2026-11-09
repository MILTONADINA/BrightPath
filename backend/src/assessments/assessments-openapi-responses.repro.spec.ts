import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * Adjudication repro (INV-CONTRACT-001; cycle-2 r1 low, r2 low). The committed
 * OpenAPI document must list the error statuses these handlers can produce:
 * GET /api/v1/assessments returns 400 for ParseUUIDPipe/limit/cursor failures,
 * and POST /api/v1/assessments can return 404 TENANT_NOT_FOUND.
 */
const doc = JSON.parse(
  readFileSync(join(__dirname, '../../openapi.json'), 'utf8'),
) as {
  paths: Record<string, Record<string, { responses: Record<string, unknown> }>>;
};

describe('assessments OpenAPI error responses (repro)', () => {
  it('documents 400 for GET /api/v1/assessments', () => {
    expect(
      Object.keys(doc.paths['/api/v1/assessments'].get.responses),
    ).toContain('400');
  });

  it('documents 404 for POST /api/v1/assessments', () => {
    expect(
      Object.keys(doc.paths['/api/v1/assessments'].post.responses),
    ).toContain('404');
  });
});
