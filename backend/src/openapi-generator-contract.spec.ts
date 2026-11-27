import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

type OpenApiOperation = {
  operationId?: string;
  parameters?: Array<{ in?: string; name?: string }>;
  requestBody?: {
    content?: Record<string, { schema?: unknown }>;
  };
};

type OpenApiPathItem = Record<string, unknown> & {
  parameters?: Array<{ in?: string; name?: string }>;
};

type OpenApiDocument = {
  paths: Record<string, OpenApiPathItem>;
  components?: {
    schemas?: Record<
      string,
      {
        additionalProperties?: boolean;
        items?: unknown;
        properties?: Record<string, unknown>;
        required?: string[];
        type?: string;
      }
    >;
  };
};

const HTTP_METHODS = new Set([
  'delete',
  'get',
  'head',
  'options',
  'patch',
  'post',
  'put',
  'trace',
]);

function loadDocument(): OpenApiDocument {
  return JSON.parse(
    readFileSync(resolve(process.cwd(), 'openapi.json'), 'utf8'),
  ) as OpenApiDocument;
}

describe('generated-client OpenAPI contract', () => {
  const document = loadDocument();

  it('gives every operation a unique operationId', () => {
    const owners = new Map<string, string[]>();
    for (const [path, item] of Object.entries(document.paths)) {
      for (const [method, value] of Object.entries(item)) {
        if (!HTTP_METHODS.has(method) || typeof value !== 'object' || !value)
          continue;
        const operation = value as OpenApiOperation;
        if (!operation.operationId) continue;
        const routes = owners.get(operation.operationId) ?? [];
        routes.push(`${method.toUpperCase()} ${path}`);
        owners.set(operation.operationId, routes);
      }
    }

    expect(
      [...owners]
        .filter(([, routes]) => routes.length > 1)
        .map(([operationId, routes]) => ({ operationId, routes })),
    ).toEqual([]);
  });

  it('declares every path placeholder as a path parameter', () => {
    const missing: string[] = [];
    for (const [path, item] of Object.entries(document.paths)) {
      const placeholders = [...path.matchAll(/\{([^}]+)\}/g)].map(
        (match) => match[1],
      );
      for (const [method, value] of Object.entries(item)) {
        if (!HTTP_METHODS.has(method) || typeof value !== 'object' || !value)
          continue;
        const operation = value as OpenApiOperation;
        const parameters = [
          ...(item.parameters ?? []),
          ...(operation.parameters ?? []),
        ];
        for (const placeholder of placeholders) {
          if (
            !parameters.some(
              (parameter) =>
                parameter.in === 'path' && parameter.name === placeholder,
            )
          ) {
            missing.push(`${method.toUpperCase()} ${path}: ${placeholder}`);
          }
        }
      }
    }

    expect(missing).toEqual([]);
  });

  it('publishes grade bulk-upsert as CreateGradeDto objects, not strings', () => {
    const operation = document.paths['/api/v1/grades/bulk-upsert']
      ?.post as OpenApiOperation;
    const schema = operation.requestBody?.content?.['application/json']?.schema;

    expect(schema).toEqual({
      type: 'array',
      maxItems: 100,
      items: { $ref: '#/components/schemas/CreateGradeDto' },
    });
  });

  it('publishes bulk-import rows as arrays of free-form objects', () => {
    for (const name of ['BulkImportRequestDto', 'CreateBulkImportJobDto']) {
      expect(
        document.components?.schemas?.[name]?.properties?.rows,
      ).toMatchObject({
        type: 'array',
        minItems: 1,
        maxItems: 500,
        items: { type: 'object', additionalProperties: true },
      });
    }
  });

  it('publishes the real public contact payload instead of an empty object', () => {
    const schema = document.components?.schemas?.ContactDto;

    expect(Object.keys(schema?.properties ?? {}).sort()).toEqual([
      'country',
      'email',
      'message',
      'name',
      'schoolName',
      'subject',
      'type',
    ]);
    expect(schema?.required?.sort()).toEqual(['email', 'message', 'name']);
  });
});
