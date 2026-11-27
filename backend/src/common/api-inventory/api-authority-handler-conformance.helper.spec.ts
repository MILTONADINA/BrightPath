import { apiAuthorityOperationKey } from './api-authority-inventory.builder';
import { detectApiAuthorityHandlerContractViolations as detect } from './api-authority-handler-conformance.helper';

function doc(
  schema: Record<string, unknown>,
  schemas: Record<string, unknown> = {},
) {
  return {
    paths: {
      '/x': {
        get: {
          responses: { '200': { content: { 'application/json': { schema } } } },
        },
      },
    },
    components: { schemas },
  } as Parameters<typeof detect>[0];
}

const KEY = apiAuthorityOperationKey('GET', '/x');
const check = (schema: Record<string, unknown>, body: unknown, schemas = {}) =>
  detect(doc(schema, schemas), [
    { method: 'GET', path: '/x', status: 200, body },
  ]);

describe('detectApiAuthorityHandlerContractViolations', () => {
  it('accepts a conforming body and flags an undeclared status', () => {
    expect(check({ type: 'string' }, 'ok')).toEqual([]);
    expect(
      detect(doc({ type: 'string' }), [
        { method: 'GET', path: '/x', status: 500, body: 'x' },
      ]),
    ).toEqual([KEY]);
  });

  it('enforces nullability', () => {
    expect(check({ type: 'string' }, null)).toEqual([KEY]);
    expect(check({ type: 'string', nullable: true }, null)).toEqual([]);
  });

  it('requires a body to match some oneOf/anyOf alternative', () => {
    const alt = { oneOf: [{ type: 'string' }, { type: 'integer' }] };
    expect(check(alt, 3)).toEqual([]);
    expect(check(alt, true)).toEqual([KEY]);
    expect(check({ anyOf: [{ type: 'boolean' }] }, false)).toEqual([]);
  });

  it('checks every allOf part, enums and number/integer types', () => {
    expect(check({ allOf: [{ type: 'number' }, { enum: [1, 2] }] }, 3)).toEqual(
      [KEY],
    );
    expect(check({ type: 'number' }, 1.5)).toEqual([]);
    expect(check({ type: 'integer' }, 1.5)).toEqual([KEY]);
    expect(check({ type: 'number' }, '1')).toEqual([KEY]);
  });

  it('checks arrays item by item and rejects non-arrays', () => {
    const arr = { type: 'array', items: { type: 'string' } };
    expect(check(arr, ['a', 'b'])).toEqual([]);
    expect(check(arr, ['a', 1])).toEqual([KEY]);
    expect(check(arr, 'a')).toEqual([KEY]);
    expect(check({ type: 'array' }, [1, 'x'])).toEqual([]);
  });

  it('resolves $ref and checks required and typed object properties', () => {
    const schemas = {
      Item: {
        type: 'object',
        required: ['id'],
        properties: { id: { type: 'string' }, n: { type: 'integer' } },
      },
    };
    const ref = { $ref: '#/components/schemas/Item' };
    expect(check(ref, { id: 'a', n: 1 }, schemas)).toEqual([]);
    expect(check(ref, { n: 1 }, schemas)).toEqual([KEY]);
    expect(check(ref, { id: 'a', n: 'x' }, schemas)).toEqual([KEY]);
    expect(check(ref, [], schemas)).toEqual([KEY]);
    // An unknown $ref resolves to an empty (permissive) schema.
    expect(
      check({ $ref: '#/components/schemas/Missing' }, 42, schemas),
    ).toEqual([]);
  });

  it('stops descending past the depth bound', () => {
    let deep: Record<string, unknown> = { type: 'integer' };
    for (let i = 0; i < 12; i += 1) deep = { allOf: [deep] };
    expect(check(deep, 'not-a-number')).toEqual([]);
  });

  it('skips the body check when the response declares no JSON schema', () => {
    const d = {
      paths: { '/x': { get: { responses: { '204': {} } } } },
    } as Parameters<typeof detect>[0];
    expect(
      detect(d, [{ method: 'GET', path: '/x', status: 204, body: undefined }]),
    ).toEqual([]);
  });
});
