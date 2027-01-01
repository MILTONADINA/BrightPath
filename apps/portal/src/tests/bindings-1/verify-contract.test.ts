import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { API_OPERATIONS } from '@brightpath/shared/api';

const root = resolve(process.cwd(), '../..');
const catalogue: { operations: Array<{ method: string; path: string; source: string }> } =
  JSON.parse(readFileSync(resolve(root, 'backend/operation-catalogue.json'), 'utf8'));
const normalize = (path: string) => path.replace(/\{[^}]+\}|:[^/]+/g, ':param');
const bindings = [
  ['J062', 'GET', '/analytics/risk/scores/:param'],
  ['J064', 'POST', '/communication/notifications/bulk'],
  ['J067', 'POST', '/platform/custom-reports'],
  ['J069', 'POST', '/security/login-attempts'],
  ['J071', 'POST', '/university/course-registrations'],
  ['J073', 'GET', '/university/transcripts/:param'],
  ['J075', 'GET', '/platform/feature-flags'],
  ['J077', 'GET', '/reports/report-card-data/:param/:param'],
  ['J079', 'GET', '/reports/timetable-data/:param'],
  ['J081', 'POST', '/students/:param/validate-option-group'],
];

describe('predecessor verification: method-aware compiled catalogue and generated vocabulary', () => {
  it.each(bindings)('%s %s %s has no matching operation', (id, method, path) => {
    const fullPath = `/api/v1${path}`;
    expect(catalogue.operations.filter((op) => op.method === method && normalize(op.path) === fullPath)).toEqual([]);
    expect(Object.values(API_OPERATIONS).filter((op) => op.method === method && normalize(op.path) === fullPath)).toEqual([]);
    console.info(`${id}: ${method} ${fullPath} absent from compiled catalogue and generated vocabulary`);
  });

  it.each([
    ['J057', '/tvet/competency-rule-versions/:param'],
    ['J058', '/tvet/students/:param/units/:param/attempts'],
    ['J060', '/tvet/students/:param/awards/decisions'],
  ])('%s GET %s is one operation of both projections', (_id, path) => {
    const same = (op: { method: string; path: string }) =>
      op.method === 'GET' && normalize(op.path) === `/api/v1${path}`;
    expect(catalogue.operations.filter(same)).toHaveLength(1);
    expect(Object.values(API_OPERATIONS).filter(same)).toHaveLength(1);
  });

  it('J056 the stored platform request figures are published', () => {
    const route = { method: 'GET', path: '/api/v1/platform/performance' };
    expect(catalogue.operations).toContainEqual(expect.objectContaining(route));
    expect(Object.values(API_OPERATIONS)).toContainEqual(expect.objectContaining(route));
  });

  it('J075 canonical flags route exists in both projections with its controller source', () => {
    const generated = API_OPERATIONS.FeatureFlagsController_getAllFlags;
    expect(generated).toMatchObject({ method: 'GET', path: '/api/v1/feature-flags' });
    expect(catalogue.operations).toContainEqual(expect.objectContaining({
      method: generated.method, path: generated.path,
      source: 'backend/src/feature-flags/feature-flags.controller.ts',
    }));
    console.info('J075: GET /api/v1/feature-flags is catalogued; controller backend/src/feature-flags/feature-flags.controller.ts:45');
  });
});
