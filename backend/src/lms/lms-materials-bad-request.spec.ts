import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const document = JSON.parse(
  readFileSync(resolve(__dirname, '../../openapi.json'), 'utf8'),
) as { paths: Record<string, Record<string, { responses: object }>> };

/** ParseUUIDPipe and the DTOs can answer 400 here, so the contract must say so. */
describe('LMS material operations publish their 400', () => {
  it.each([
    ['get', '/api/v1/lms/materials/detailed'],
    ['patch', '/api/v1/lms/materials/{id}'],
    ['delete', '/api/v1/lms/materials/{id}'],
    ['delete', '/api/v1/lms/materials/{id}/file'],
    ['get', '/api/v1/lms/materials/{id}/download'],
    ['post', '/api/v1/lms/materials/{materialId}/progress'],
  ])('%s %s', (verb, path) => {
    expect(Object.keys(document.paths[path][verb].responses)).toContain('400');
  });
});
