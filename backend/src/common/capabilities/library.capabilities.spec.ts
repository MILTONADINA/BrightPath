import { readFileSync } from 'fs';
import { join } from 'path';
import { LIBRARY_CAPABILITIES } from './library.capabilities';

/**
 * FR-007 (BP-GLOBAL-AC-013): the library.* capability vocabulary is one
 * backend constant, and the committed OpenAPI document publishes that same
 * vocabulary on every library operation, so generated clients consume it
 * unchanged.
 */
type OpenApiOperation = { 'x-library-capabilities'?: string[] };
type OpenApiDocument = {
  paths: Record<string, Record<string, OpenApiOperation>>;
};

describe('FR-007 BP-GLOBAL-AC-013 library capability vocabulary', () => {
  it('defines exactly the mutation capabilities named by the feature-23 operations', () => {
    expect([...LIBRARY_CAPABILITIES]).toEqual([
      'library.catalogue.write',
      'library.copy.write',
      'library.licence.write',
      'library.reserve',
      'library.loan.commit',
      'library.return.record',
      'library.loss.record',
      'library.loss.review',
      'library.loss.correct',
      'library.fine.assess',
      'library.fine.decide-appeal',
    ]);
    expect(new Set(LIBRARY_CAPABILITIES).size).toBe(
      LIBRARY_CAPABILITIES.length,
    );
    for (const capability of LIBRARY_CAPABILITIES) {
      expect(capability).toMatch(/^library\.[a-z]+(\.[a-z-]+)*$/);
    }
  });

  it('publishes the same vocabulary on the LibraryController operations in the committed OpenAPI document', () => {
    const doc = JSON.parse(
      readFileSync(join(__dirname, '..', '..', '..', 'openapi.json'), 'utf8'),
    ) as OpenApiDocument;
    const published = Object.entries(doc.paths)
      .filter(([path]) => path.startsWith('/api/v1/library/books'))
      .flatMap(([, methods]) => Object.values(methods));
    expect(published.length).toBeGreaterThan(0);
    for (const operation of published) {
      expect(operation['x-library-capabilities']).toEqual([
        ...LIBRARY_CAPABILITIES,
      ]);
    }
  });
});
