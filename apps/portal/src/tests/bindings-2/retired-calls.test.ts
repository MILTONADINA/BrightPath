/**
 * A screen may stop making a call, or say "not available", only when the backend has no
 * such operation (INV-TRUTH-001). Every call this branch retired is listed here against
 * backend/openapi.json. If one of them appears there, bind the screen to it and move
 * the row out of RETIRED.
 * Not listed: GET /grades/assessment-coverage. It is published, and the mean-score
 * screen had it switched off before this branch, so no call was ever retired.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const openapi: { paths: Record<string, Record<string, unknown>> } = JSON.parse(
  readFileSync(resolve(__dirname, '../../../../../backend/openapi.json'), 'utf8'),
);
const normalize = (path: string) => path.replace(/\{[^}]+\}/g, '{}');
const published = new Set(
  Object.entries(openapi.paths).flatMap(([path, methods]) =>
    Object.keys(methods).map((method) => `${method.toUpperCase()} ${normalize(path)}`)),
);
const stillPublished = (calls: string[]) => calls.filter((call) => published.has(call));

const RETIRED = [
  'GET /api/v1/hod/department/{}/analytics/mean-scores',
  'GET /api/v1/grades/mean-scores',
  'POST /api/v1/grades/mean-scores/compute',
  'POST /api/v1/consents/bulk-check',
  'GET /api/v1/storage/list',
  'GET /api/v1/reports/invoice-data/{}',
];
const BOUND = [
  'GET /api/v1/hod/department',
  'GET /api/v1/hod/department/{}/analytics/coverage',
  'GET /api/v1/hod/department/{}/courses/list',
  'POST /api/v1/consents/batch-check',
  'GET /api/v1/payments/status/{}',
  'GET /api/v1/staff/{}/employment-transitions/current',
];

describe('calls this branch retired', () => {
  it('has no backend operation behind any of them', () => {
    expect(stillPublished(RETIRED)).toEqual([]);
  });

  it('reads the same document that publishes the calls the screens do make', () => {
    expect(stillPublished(BOUND)).toEqual(BOUND);
  });
});
