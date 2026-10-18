import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * The BPA-LIBRARY OpenAPI contract: every route documents its refusals, and the
 * pagination parameters carry the same integer type and bounds the validators
 * enforce. `openapi.json` is held current by the openapi-freshness gate.
 */
const spec = JSON.parse(
  readFileSync(join(__dirname, '..', '..', 'openapi.json'), 'utf8'),
);
const operations: Array<{ path: string; method: string; op: any }> = [];
for (const [path, item] of Object.entries<Record<string, any>>(spec.paths)) {
  if (!path.startsWith('/api/v1/library')) continue;
  for (const [method, op] of Object.entries(item)) {
    operations.push({ path, method, op });
  }
}

describe('BPA-LIBRARY OpenAPI contract', () => {
  it('documents the library routes', () => {
    expect(operations.length).toBeGreaterThanOrEqual(26);
  });

  it('documents the 400, 401, 403, 404, 409 and 429 refusals on every route', () => {
    const missing = operations
      .filter(({ op }) =>
        ['400', '401', '403', '404', '409', '429'].some(
          (code) => !(code in op.responses),
        ),
      )
      .map(({ method, path }) => `${method} ${path}`);
    expect(missing).toEqual([]);
  });

  it('types the page and limit query parameters as bounded integers', () => {
    const seen: string[] = [];
    for (const { op, method, path } of operations) {
      for (const parameter of op.parameters ?? []) {
        if (parameter.in !== 'query') continue;
        if (parameter.name === 'limit') {
          expect([method, path, parameter.schema]).toEqual([
            method,
            path,
            expect.objectContaining({ type: 'integer', maximum: 100 }),
          ]);
          seen.push(`limit ${path}`);
        }
        if (parameter.name === 'page') {
          expect([method, path, parameter.schema]).toEqual([
            method,
            path,
            expect.objectContaining({
              type: 'integer',
              minimum: 1,
              maximum: 100000,
            }),
          ]);
          seen.push(`page ${path}`);
        }
      }
    }
    expect(seen.length).toBeGreaterThanOrEqual(8);
  });

  it('bounds the page of every library page response the same way', () => {
    const pageSchemas = Object.entries<any>(spec.components.schemas)
      .filter(([name]) => name.startsWith('Library'))
      .map(([name, schema]) => [name, schema.properties?.page])
      .filter(([, page]) => page !== undefined);
    expect(pageSchemas.length).toBeGreaterThan(0);
    for (const [name, page] of pageSchemas) {
      expect([name, page]).toEqual([
        name,
        expect.objectContaining({ type: 'integer', maximum: 100000 }),
      ]);
    }
  });
});
