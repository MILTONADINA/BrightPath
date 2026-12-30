import { validateJsonSchema } from './json-schema-subset';

describe('json schema subset edges', () => {
  it('reports an unresolvable ref, const, enum, string, number and array bounds', () => {
    expect(() => validateJsonSchema({ $ref: '#/$defs/missing' }, 1)).toThrow(
      'unresolvable $ref',
    );

    const violations = validateJsonSchema(
      {
        $defs: {
          name: {
            type: 'string',
            const: 'Ada',
            enum: ['Ada'],
            minLength: 2,
            maxLength: 1,
            pattern: 'Z',
            format: 'uuid',
          },
        },
        type: 'object',
        required: ['name', 'when'],
        properties: {
          name: { $ref: '#/$defs/name' },
          count: { type: 'number', minimum: 5, maximum: 1 },
          tags: {
            type: 'array',
            minItems: 3,
            maxItems: 1,
            uniqueItems: true,
            items: { type: 'string', format: 'date-time' },
          },
        },
        additionalProperties: { type: 'integer' },
      },
      {
        name: 'Be',
        count: 3,
        tags: ['not-a-date', 'not-a-date'],
        extra: 1.5,
      },
    );
    const keywords = violations.map((v) => v.keyword);
    for (const keyword of [
      'const',
      'enum',
      'format',
      'maxItems',
      'maxLength',
      'maximum',
      'minItems',
      'minimum',
      'pattern',
      'required',
      'type',
      'uniqueItems',
    ]) {
      expect(keywords).toContain(keyword);
    }
    expect(validateJsonSchema({ type: 'string' }, undefined)).toEqual([]);
  });

  it('escapes pointer segments and accepts a number typed as integer', () => {
    const violations = validateJsonSchema(
      {
        type: 'object',
        additionalProperties: false,
        properties: { 'a/b': { type: 'integer' } },
      },
      { 'a/b': 2, 'c~d': true },
    );
    expect(violations).toEqual([
      { path: '/c~0d', keyword: 'additionalProperties' },
    ]);
  });
});
