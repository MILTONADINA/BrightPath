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

  it('documents the 400, 401, 403, 404, 429 and 503 refusals on every route', () => {
    const missing = operations
      .filter(({ op }) =>
        ['400', '401', '403', '404', '429', '503'].some(
          (code) => !(code in op.responses),
        ),
      )
      .map(({ method, path }) => `${method} ${path}`);
    expect(missing).toEqual([]);
  });

  it('documents the 409 state conflict on every write and on no read', () => {
    const reads = operations.filter(({ method }) => method === 'get');
    const writes = operations.filter(({ method }) => method !== 'get');
    expect(reads.length).toBeGreaterThan(0);
    expect(writes.length).toBeGreaterThan(0);
    expect(
      reads
        .filter(({ op }) => '409' in op.responses)
        .map(({ method, path }) => `${method} ${path}`),
    ).toEqual([]);
    expect(
      writes
        .filter(({ op }) => !('409' in op.responses))
        .map(({ method, path }) => `${method} ${path}`),
    ).toEqual([]);
  });

  it('documents the 422 rule refusal on every write and on no read', () => {
    const reads = operations.filter(({ method }) => method === 'get');
    const writes = operations.filter(({ method }) => method !== 'get');
    expect(
      reads
        .filter(({ op }) => '422' in op.responses)
        .map(({ method, path }) => `${method} ${path}`),
    ).toEqual([]);
    expect(
      writes
        .filter(({ op }) => !('422' in op.responses))
        .map(({ method, path }) => `${method} ${path}`),
    ).toEqual([]);
  });

  it('documents the 410 lapsed hold only on the writes whose handler can throw GoneException', () => {
    expect(
      operations
        .filter(({ op }) => '410' in op.responses)
        .map(({ method, path }) => `${method} ${path}`)
        .sort(),
    ).toEqual([
      'post /api/v1/library/loans',
      'post /api/v1/library/reservations',
    ]);
  });

  it('declares the resolved `borrower` on the borrowing list items', () => {
    const item = spec.components.schemas.LibraryBorrowingListItemResponseDto;
    expect(Object.keys(item.properties)).toContain('borrower');
    const identity = spec.components.schemas.LibraryBorrowerIdentityResponseDto;
    expect(Object.keys(identity.properties).sort()).toEqual(
      ['email', 'id', 'identifier', 'name', 'phone', 'type'].sort(),
    );
    for (const path of [
      '/api/v1/library/borrowings',
      '/api/v1/library/borrowings/student/{studentId}',
    ]) {
      const schema =
        spec.paths[path].get.responses['200'].content['application/json'].schema
          .properties.data.items;
      expect(schema.$ref).toBe(
        '#/components/schemas/LibraryBorrowingListItemResponseDto',
      );
    }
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

  it('publishes the string length every library query and body validator enforces', () => {
    const bounds: Record<string, number> = {
      cursor: 2048,
      category: 100,
      search: 200,
      resource_type: 60,
    };
    const seen = new Set<string>();
    for (const { op, method, path } of operations) {
      for (const parameter of op.parameters ?? []) {
        const bound = bounds[parameter.name];
        if (parameter.in !== 'query' || bound === undefined) continue;
        expect([method, path, parameter.name, parameter.schema.type]).toEqual([
          method,
          path,
          parameter.name,
          'string',
        ]);
        expect(parameter.schema.maxLength).toBeGreaterThan(0);
        expect(parameter.schema.maxLength).toBeLessThanOrEqual(bound);
        if (parameter.name === 'cursor') {
          expect(parameter.schema.maxLength).toBe(bound);
        }
        seen.add(parameter.name);
      }
    }
    expect([...seen].sort()).toEqual(Object.keys(bounds).sort());
    const resource = spec.components.schemas.CreateSharedResourceDto.properties;
    expect(resource.title.maxLength).toBe(200);
    expect(resource.resource_type.maxLength).toBe(60);
    expect(resource.description.maxLength).toBe(2000);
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

  it('caps the data array of every library page response at 100 items', () => {
    const named = Object.entries<any>(spec.components.schemas)
      .filter(([name]) => name.startsWith('Library'))
      .filter(([, schema]) => schema.properties?.data?.type === 'array')
      .map(([name, schema]) => [name, schema.properties.data.maxItems]);
    expect(named.length).toBeGreaterThanOrEqual(3);
    for (const [name, maxItems] of named) {
      expect([name, maxItems]).toEqual([name, 100]);
    }
    const inline = operations
      .filter(({ method }) => method === 'get')
      .map(({ path, op }) => [path, op.responses?.['200']?.content])
      .map(([path, content]) => [
        path,
        // The page hoists the envelope: rows sit directly under `data`.
        content?.['application/json']?.schema?.properties?.data,
      ])
      .filter(([, data]) => data?.type === 'array');
    expect(inline.length).toBeGreaterThanOrEqual(3);
    for (const [path, data] of inline) {
      expect([path, data.maxItems]).toEqual([path, 100]);
    }
  });

  it('declares every path parameter as a uuid', () => {
    const undeclared: string[] = [];
    let seen = 0;
    for (const { path, method, op } of operations) {
      for (const name of path.match(/(?<=\{)[^}]+(?=\})/g) ?? []) {
        seen += 1;
        const parameter = (op.parameters ?? []).find(
          (p: any) => p.in === 'path' && p.name === name,
        );
        if (parameter?.schema?.format !== 'uuid') {
          undeclared.push(`${method} ${path} ${name}`);
        }
      }
    }
    expect(seen).toBeGreaterThanOrEqual(15);
    expect(undeclared).toEqual([]);
  });

  it('documents a typed, paged 200 for the shared-resources list', () => {
    const list = operations.find(
      ({ path, method }) =>
        path === '/api/v1/library/resources' && method === 'get',
    );
    const schema = list?.op.responses['200'].content['application/json'].schema;
    expect(schema.properties.success.enum).toEqual([true]);
    expect(schema.properties.data.maxItems).toBe(100);
    expect(schema.properties.data.items).toEqual({
      $ref: '#/components/schemas/SharedResourceResponseDto',
    });
    expect(schema.properties.meta.required).toEqual([
      'page',
      'limit',
      'hasMore',
    ]);
  });

  it('documents a JSON schema on every success and every 404 of every route', () => {
    const bare: string[] = [];
    const wrongNotFound: string[] = [];
    for (const { path, method, op } of operations) {
      for (const [status, response] of Object.entries<any>(op.responses)) {
        if (/^2\d\d$/.test(status) && status !== '204') {
          if (!response.content?.['application/json']?.schema) {
            bare.push(`${method} ${path} ${status}`);
          }
        }
        if (status === '404') {
          const schema = response.content?.['application/json']?.schema;
          if (schema?.$ref !== '#/components/schemas/LibraryErrorResponseDto') {
            wrongNotFound.push(`${method} ${path}`);
          }
        }
      }
    }
    expect(bare).toEqual([]);
    expect(wrongNotFound).toEqual([]);
  });

  it('documents the errors array the validation pipe returns on a 400', () => {
    const schemas = spec.components.schemas;
    expect(schemas.LibraryErrorResponseDto.properties.errors).toBeDefined();
    expect(schemas.LibraryValidationErrorDto.properties).toEqual(
      expect.objectContaining({
        field: expect.anything(),
        constraints: expect.anything(),
      }),
    );
  });

  it('publishes the bounds the DTO validators enforce', () => {
    const props = (name: string) => spec.components.schemas[name].properties;
    for (const dto of ['CreateBookDto', 'UpdateBookDto']) {
      expect(props(dto).publication_year).toMatchObject({
        minimum: 1000,
        maximum: 2100,
      });
      expect(props(dto).total_copies).toMatchObject({
        minimum: 0,
        maximum: 1000000,
      });
    }
    expect(props('CommitLibraryLoanDto').due_on.pattern).toBe(
      '^\\d{4}-\\d{2}-\\d{2}$',
    );
    expect(props('CommitLibraryLoanDto').due_on.format).toBe('date');
    expect(props('CreateBookDto').publication_year.type).toBe('integer');
    expect(props('UpdateBookDto').publication_year.type).toBe('integer');
    for (const dto of ['CreateBookDto', 'UpdateBookDto']) {
      expect(props(dto).purchase_date.pattern).toBeDefined();
    }
    expect(props('BorrowBookDto').dueDate.pattern).toBeDefined();
    expect(props('GrantResourcePermissionDto').expires_at.format).toBe(
      'date-time',
    );
    expect(props('AssessLibraryFineDto').currency.description).toMatch(
      /supported-currency catalogue/,
    );
    expect(props('AssessLibraryFineDto').currency).toMatchObject({
      minLength: 3,
      maxLength: 3,
      pattern: '^[A-Za-z]{3}$',
    });
  });

  it('publishes the 40-character bound of every request date-time field and the purchase_price pattern and bound', () => {
    const props = (name: string) => spec.components.schemas[name].properties;
    const dateFields: Array<[string, string]> = [
      ['CreateReservationDto', 'expires_at'],
      ['RegisterLibraryLicenceDto', 'expires_at'],
      ['ChangeLibraryLicenceDto', 'expires_at'],
      ['GrantResourcePermissionDto', 'expires_at'],
      ['CreateBookDto', 'purchase_date'],
      ['UpdateBookDto', 'purchase_date'],
      ['BorrowBookDto', 'dueDate'],
    ];
    for (const [dto, field] of dateFields) {
      expect([dto, field, props(dto)[field].maxLength]).toEqual([
        dto,
        field,
        40,
      ]);
    }
    for (const dto of ['CreateBookDto', 'UpdateBookDto']) {
      expect(props(dto).purchase_price).toMatchObject({
        pattern: '^(?:0|[1-9]\\d*)(?:\\.\\d{1,2})?$',
        maxLength: 11,
      });
    }
  });

  it('documents the tenant-wide 403 of the shared-resource create and types book numbers as integers', () => {
    const create = spec.paths['/api/v1/library/resources'].post;
    expect(create.responses['403'].description).toMatch(/organization_id/);
    const schemas = spec.components.schemas;
    expect(
      schemas.CreateSharedResourceDto.properties.organization_id.description,
    ).toMatch(/403/);
    for (const [dto, field] of [
      ['LibraryBookResponseDto', 'publication_year'],
      ['LibraryFineResponseDto', 'days_overdue'],
      ['LibraryTitleResponseDto', 'publication_year'],
    ]) {
      expect([dto, field, schemas[dto]?.properties?.[field]?.type]).toEqual([
        dto,
        field,
        'integer',
      ]);
    }
  });

  it('types every whole-number field of a library schema as integer, never number', () => {
    // A bare `number` is `num` in the Dart client, which then reads a version
    // or a count as a double and cannot pass it back into an int field.
    const schemas: Record<string, any> = spec.components.schemas;
    const reachable = new Set<string>();
    const visit = (node: unknown): void => {
      if (Array.isArray(node)) return node.forEach(visit);
      if (node === null || typeof node !== 'object') return;
      for (const [key, value] of Object.entries(node)) {
        if (key === '$ref' && typeof value === 'string') {
          const name = value.split('/').pop() as string;
          if (!reachable.has(name)) {
            reachable.add(name);
            visit(schemas[name]);
          }
        } else {
          visit(value);
        }
      }
    };
    operations.forEach(({ op }) => visit(op));
    expect(reachable.size).toBeGreaterThan(20);
    const numbers: string[] = [];
    for (const name of reachable) {
      for (const [field, schema] of Object.entries<any>(
        schemas[name]?.properties ?? {},
      )) {
        if (schema.type === 'number') numbers.push(`${name}.${field}`);
      }
    }
    expect(numbers).toEqual([]);
  });
});
