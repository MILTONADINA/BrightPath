import { assertSupportedSchema } from './json-schema-subset';

describe('assertSupportedSchema', () => {
  it('walks $defs, properties, items and object additionalProperties', () => {
    expect(() =>
      assertSupportedSchema(
        {
          type: 'object',
          $defs: { d: { type: 'string' } },
          properties: { a: { type: 'array', items: { type: 'integer' } } },
          additionalProperties: { type: 'string' },
        } as never,
        '',
      ),
    ).not.toThrow();
  });

  it('rejects an unsupported keyword nested under additionalProperties, naming its path', () => {
    expect(() =>
      assertSupportedSchema({ type: 'object', additionalProperties: { type: 'string', oneOf: [] } } as never, ''),
    ).toThrow('unsupported JSON Schema keyword oneOf at /additionalProperties');
    expect(() => assertSupportedSchema({ type: 'object', additionalProperties: false } as never, '')).not.toThrow();
  });
});
