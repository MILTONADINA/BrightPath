import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SERVICE_UNAVAILABLE_DESCRIPTION } from '../openapi-service-unavailable';

type Response = {
  description?: string;
  content?: Record<string, { schema?: { $ref?: string } }>;
};
type Doc = {
  paths: Record<
    string,
    Record<string, { responses?: Record<string, Response> }>
  >;
};

/**
 * The published contract must give every transport error status a machine-
 * readable body (the global error envelope, with `error.code`), so a generated
 * client can branch on e.g. TRANSPORT.INTENT.CONFLICT instead of parsing text.
 */
const doc = JSON.parse(
  readFileSync(join(__dirname, '..', '..', 'openapi.json'), 'utf8'),
) as Doc;
const ERROR_REF = '#/components/schemas/TransportErrorResponseDto';

const errorResponses: Array<[string, string]> = [];
for (const [path, operations] of Object.entries(doc.paths)) {
  if (!path.startsWith('/api/v1/transport')) continue;
  for (const [method, operation] of Object.entries(operations)) {
    for (const [status, response] of Object.entries(
      operation.responses ?? {},
    )) {
      // The repo-wide fail-closed 503 fallback (applyGlobalServiceUnavailable)
      // is owned by the global document pass, not by the transport module.
      const globalFallback =
        status === '503' &&
        response.description === SERVICE_UNAVAILABLE_DESCRIPTION;
      if (/^(4|5)\d\d$/.test(status) && !globalFallback) {
        errorResponses.push([`${method.toUpperCase()} ${path}`, status]);
      }
    }
  }
}

describe('transport error responses publish a schema', () => {
  it('finds the transport error responses', () => {
    expect(errorResponses.length).toBeGreaterThan(100);
    expect(errorResponses.map(([, status]) => status)).toEqual(
      expect.arrayContaining(['400', '401', '403', '404', '409', '413', '503']),
    );
  });

  it.each(errorResponses)(
    '%s %s references the error envelope',
    (route, status) => {
      const [method, path] = route.split(' ');
      const response =
        doc.paths[path][method.toLowerCase()].responses?.[status];
      expect(response?.content?.['application/json']?.schema?.$ref).toBe(
        ERROR_REF,
      );
    },
  );

  it('describes the envelope with a machine-readable error.code', () => {
    const schemas = (
      JSON.parse(
        readFileSync(join(__dirname, '..', '..', 'openapi.json'), 'utf8'),
      ) as {
        components: {
          schemas: Record<string, { properties: Record<string, unknown> }>;
        };
      }
    ).components.schemas;
    expect(Object.keys(schemas.TransportErrorResponseDto.properties)).toEqual(
      expect.arrayContaining(['success', 'error', 'meta']),
    );
    expect(Object.keys(schemas.TransportErrorBodyDto.properties)).toEqual(
      expect.arrayContaining(['code', 'message']),
    );
  });
});
