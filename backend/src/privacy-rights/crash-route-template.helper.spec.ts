import { readFileSync } from 'node:fs';
import {
  catalogueRouteTemplate,
  knownRoutePaths,
  ROUTE_CATALOGUE_PATH,
  routeTemplateMatcher,
  UNKNOWN_ROUTE_TEMPLATE,
} from './crash-route-template.helper';

/** BP-CRASH-EVENT-001 FR-010 (OL-05): templates from the known route shapes. */
describe('crash route templates derive from the known route shapes (BP-CRASH-EVENT-001, OL-05)', () => {
  const match = routeTemplateMatcher([
    '/api/v1/students/:id',
    '/api/v1/students/stats',
    '/api/v1/learners/:learnerId/relationships',
    '/api/v1/files/*',
    '/api/v1',
  ]);

  it('keeps only literals of the matching route; parameters become :id', () => {
    expect(match('GET /api/v1/students/zanele')).toBe(
      'GET /api/v1/students/:id',
    );
    expect(match('/api/v1/learners/Thando/relationships?x=1#f')).toBe(
      '/api/v1/learners/:id/relationships',
    );
    expect(match('/api/v1/files/secret.pdf')).toBe('/api/v1/files/:id');
  });

  it('prefers the most specific route and emits the catalogue spelling', () => {
    expect(match('/API/V1/Students/STATS')).toBe('/api/v1/students/stats');
  });

  it('mirrors a request path without the global prefix', () => {
    expect(match('/students/42')).toBe('/students/:id');
    expect(match('/')).toBe('/');
  });

  it('collapses unknown, non-path and oversized paths to the fixed placeholder', () => {
    expect(match('/api/v1/learners/zanele')).toBe(UNKNOWN_ROUTE_TEMPLATE);
    expect(match('POST /zqshadow/route')).toBe(
      `POST ${UNKNOWN_ROUTE_TEMPLATE}`,
    );
    expect(match('zanele@example.org')).toBe(UNKNOWN_ROUTE_TEMPLATE);
    expect(match('/a'.repeat(40))).toBe(UNKNOWN_ROUTE_TEMPLATE);
    expect(match(null)).toBeNull();
    expect(match('')).toBeNull();
  });

  it('reads only backend-http paths from the catalogue; anything unusable is empty', () => {
    expect(
      knownRoutePaths(
        JSON.stringify({
          operations: [
            { surface: 'backend-http', path: '/api/v1/a' },
            { surface: 'edge-function', path: '/fn' },
            { surface: 'backend-http' },
            null,
          ],
        }),
      ),
    ).toEqual(['/api/v1/a']);
    expect(knownRoutePaths('{}')).toEqual([]);
    expect(knownRoutePaths('not json')).toEqual([]);
    expect(routeTemplateMatcher([])('/api/v1/students/1')).toBe(
      UNKNOWN_ROUTE_TEMPLATE,
    );
  });

  it('the default matcher uses the shipped operation catalogue', () => {
    const paths = knownRoutePaths(readFileSync(ROUTE_CATALOGUE_PATH, 'utf8'));
    expect(paths).toContain('/api/v1/students/:id');
    expect(catalogueRouteTemplate('GET /api/v1/students/zanele')).toBe(
      'GET /api/v1/students/:id',
    );
    expect(catalogueRouteTemplate('GET /api/v1/learners/zanele')).toBe(
      `GET ${UNKNOWN_ROUTE_TEMPLATE}`,
    );
  });

  it('an unreadable catalogue fails closed: every path collapses', () => {
    jest.isolateModules(() => {
      jest.doMock('node:fs', () => ({
        readFileSync: () => {
          throw new Error('ENOENT');
        },
      }));
      const isolated = jest.requireActual<
        typeof import('./crash-route-template.helper')
      >('./crash-route-template.helper');
      expect(isolated.catalogueRouteTemplate('/api/v1/students/1')).toBe(
        UNKNOWN_ROUTE_TEMPLATE,
      );
      jest.dontMock('node:fs');
    });
  });
});
