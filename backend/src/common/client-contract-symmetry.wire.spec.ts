import {
  compareWireSemantics,
  evaluateClientContract,
  extractOperationSemantics,
  fixtureDecodes,
  type JsonSchema,
  type OpenApiDocument,
} from './client-contract-symmetry.helper';

type Resp = Record<string, JsonSchema | undefined>;
const doc = (
  op: Partial<{
    method: string;
    path: string;
    id: string;
    body: JsonSchema;
    responses: Resp;
    params: { name: string; in: string; required?: boolean }[];
  }> = {},
  schemas: Record<string, JsonSchema> = {},
): OpenApiDocument => ({
  paths: {
    [op.path ?? '/students']: {
      [op.method ?? 'post']: {
        operationId: op.id ?? 'students.create',
        requestBody: op.body
          ? { content: { 'application/json': { schema: op.body } } }
          : undefined,
        responses: Object.fromEntries(
          Object.entries(
            op.responses ?? {
              '201': {
                type: 'object',
                properties: { id: { type: 'string' } },
                required: ['id'],
              },
            },
          ).map(([status, schema]) => [
            status,
            schema ? { content: { 'application/json': { schema } } } : {},
          ]),
        ),
        parameters: op.params,
      },
      parameters: [],
    },
  },
  components: { schemas },
});
const changes = (a: OpenApiDocument, b: OpenApiDocument) =>
  compareWireSemantics(a, b).map((c) => c.detail);

describe('extractOperationSemantics', () => {
  it('flattens request, responses and required params independent of formatting', () => {
    const d = doc(
      {
        body: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            tag: { type: 'string', enum: ['b', 'a'] },
          },
          required: ['name'],
        },
        params: [
          { name: 'z', in: 'query', required: true },
          { name: 'a', in: 'header', required: true },
          { name: 'opt', in: 'query' },
        ],
      },
      {},
    );
    const sem = extractOperationSemantics(d).get('students.create');
    expect(sem).toMatchObject({ method: 'post', path: '/students' });
    expect(sem?.request).toEqual({
      $: 'object',
      name: 'string',
      'name!': 'required',
      tag: 'string[a,b]',
    });
    expect(sem?.responses['201']).toEqual({
      $: 'object',
      id: 'string',
      'id!': 'required',
    });
    expect(sem?.requiredParams).toEqual(['header:a', 'query:z']);
  });
  it('skips operations without an id and non-operation path-item keys', () => {
    const d: OpenApiDocument = {
      paths: { '/x': { get: { responses: {} }, parameters: [] } },
    };
    expect(extractOperationSemantics(d).size).toBe(0);
    expect(extractOperationSemantics({ paths: undefined as never }).size).toBe(
      0,
    );
  });
  it('resolves $ref and merges allOf, with array item shapes and nullable unions', () => {
    const d = doc(
      {
        responses: {
          '200': {
            type: 'object',
            properties: {
              item: { $ref: '#/components/schemas/Item' },
              list: {
                type: 'array',
                items: { $ref: '#/components/schemas/Item' },
              },
              maybe: { type: ['string', 'null'], nullable: true },
            },
          },
        },
      },
      {
        Base: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        Item: {
          allOf: [
            { $ref: '#/components/schemas/Base' },
            { properties: { n: { type: 'integer' } }, required: ['n'] },
          ],
        },
      },
    );
    const shape =
      extractOperationSemantics(d).get('students.create')?.responses['200'];
    expect(shape).toMatchObject({
      'item.id': 'string',
      'item.id!': 'required',
      'item.n': 'integer',
      'item.n!': 'required',
      'list[]': 'object',
      maybe: 'string/null?',
    });
  });
  it('stops on a self-referencing schema instead of looping', () => {
    const d = doc(
      { responses: { '200': { $ref: '#/components/schemas/Loop' } } },
      {
        Loop: {
          type: 'object',
          properties: { next: { $ref: '#/components/schemas/Loop' } },
        },
      },
    );
    expect(
      extractOperationSemantics(d).get('students.create')?.responses['200'],
    ).toBeDefined();
  });
});

describe('compareWireSemantics (an old client must keep working)', () => {
  const body = (
    required: string[],
    extra: Record<string, JsonSchema> = {},
  ): JsonSchema => ({
    type: 'object',
    properties: { name: { type: 'string' }, ...extra },
    required,
  });
  const old = doc({ body: body(['name']) });

  it('allows purely additive changes', () => {
    const next = doc({
      body: body(['name'], { nick: { type: 'string' } }),
      responses: {
        '201': {
          type: 'object',
          properties: { id: { type: 'string' }, extra: { type: 'string' } },
          required: ['id'],
        },
        '202': { type: 'object' },
      },
    });
    expect(changes(old, next)).toEqual([]);
  });
  it('flags a moved route', () => {
    expect(changes(old, doc({ body: body(['name']), method: 'put' }))).toEqual([
      'route post /students -> put /students',
    ]);
    expect(
      changes(old, doc({ body: body(['name']), path: '/learners' })),
    ).toEqual(['route post /students -> post /learners']);
  });
  it('flags a newly required request field and a newly required parameter', () => {
    expect(
      changes(
        old,
        doc({ body: body(['name', 'nick'], { nick: { type: 'string' } }) }),
      ),
    ).toEqual(['request newly requires nick!']);
    const withParam = doc({
      body: body(['name']),
      params: [{ name: 'tenant', in: 'header', required: true }],
    });
    expect(changes(old, withParam)).toEqual([
      'parameter newly required header:tenant',
    ]);
    expect(changes(withParam, withParam)).toEqual([]);
  });
  it('flags a removed success response but not a removed error response', () => {
    const o = doc({
      responses: { '201': { type: 'object' }, '404': { type: 'object' } },
    });
    const n = doc({ responses: { '404': { type: 'object' } } });
    expect(changes(o, n)).toEqual(['response 201 removed']);
    expect(
      changes(o, doc({ responses: { '201': { type: 'object' } } })),
    ).toEqual([]);
  });
  it('flags a dropped or retyped response field', () => {
    const o = doc({
      responses: {
        '200': {
          type: 'object',
          properties: { id: { type: 'string' }, n: { type: 'integer' } },
        },
      },
    });
    expect(
      changes(
        o,
        doc({
          responses: {
            '200': { type: 'object', properties: { id: { type: 'string' } } },
          },
        }),
      ),
    ).toEqual(['response 200 drops n']);
    expect(
      changes(
        o,
        doc({
          responses: {
            '200': {
              type: 'object',
              properties: { id: { type: 'integer' }, n: { type: 'integer' } },
            },
          },
        }),
      ),
    ).toEqual(['response 200 id: string -> integer']);
  });
  it('lets a response enum shrink but not grow, change type, or lose nullability', () => {
    const enumDoc = (values: string[], extra: Partial<JsonSchema> = {}) =>
      doc({
        responses: {
          '200': {
            type: 'object',
            properties: { s: { type: 'string', enum: values, ...extra } },
          },
        },
      });
    expect(changes(enumDoc(['a', 'b']), enumDoc(['a']))).toEqual([]);
    expect(changes(enumDoc(['a']), enumDoc(['a', 'b']))).toEqual([
      'response 200 s: string[a] -> string[a,b]',
    ]);
    expect(
      changes(enumDoc(['a']), enumDoc(['a'], { type: 'integer' })),
    ).toHaveLength(1);
    expect(
      changes(enumDoc(['a']), enumDoc(['a'], { nullable: true })),
    ).toHaveLength(1);
    // an enum that appears where there was none is also a narrowing of what the client may see
    const plain = doc({
      responses: {
        '200': { type: 'object', properties: { s: { type: 'string' } } },
      },
    });
    expect(changes(plain, enumDoc(['a']))).toHaveLength(1);
  });
  it('ignores operations that exist in only one document (removal is another gate)', () => {
    expect(changes(old, doc({ id: 'students.other' }))).toEqual([]);
  });
});

describe('evaluateClientContract', () => {
  const fresh = { projections: [], generator: undefined } as never;
  it('binds a stable digest of the operation set and reports wire findings', () => {
    const a = doc();
    const first = evaluateClientContract(fresh, a, a);
    const second = evaluateClientContract(fresh, a, a);
    expect(first.operationSetDigest).toBe(second.operationSetDigest);
    const changed = evaluateClientContract(fresh, a, doc({ method: 'put' }));
    expect(
      changed.findings.some((f) =>
        JSON.stringify(f).includes('contract_wire_semantics_changed'),
      ),
    ).toBe(true);
    expect(changed.passes).toBe(false);
    expect(changed.operationSetDigest).not.toBe(first.operationSetDigest);
  });
});

describe('fixtureDecodes', () => {
  const d: OpenApiDocument = {
    paths: {},
    components: { schemas: { Id: { type: 'string' } } },
  };
  const obj: JsonSchema = {
    type: 'object',
    properties: {
      id: { $ref: '#/components/schemas/Id' },
      n: { type: 'integer' },
      tags: { type: 'array', items: { type: 'string' } },
    },
    required: ['id'],
  };
  it('requires the fields the old client requires and checks present ones', () => {
    expect(fixtureDecodes(d, obj, { id: 'a' })).toBe(true);
    expect(fixtureDecodes(d, obj, { id: 'a', n: 2, tags: ['x'] })).toBe(true);
    expect(fixtureDecodes(d, obj, { n: 2 })).toBe(false);
    expect(fixtureDecodes(d, obj, { id: 'a', n: 2.5 })).toBe(false);
    expect(fixtureDecodes(d, obj, { id: 'a', tags: ['x', 1] })).toBe(false);
    expect(fixtureDecodes(d, obj, { id: 7 })).toBe(false);
  });
  it('rejects wrong container kinds', () => {
    expect(fixtureDecodes(d, obj, [])).toBe(false);
    expect(fixtureDecodes(d, obj, 'x')).toBe(false);
    expect(
      fixtureDecodes(d, { type: 'array', items: { type: 'string' } }, 'x'),
    ).toBe(false);
    expect(fixtureDecodes(d, { items: { type: 'string' } }, ['a'])).toBe(true);
  });
  it('accepts null only where nullable, and enforces enums', () => {
    expect(fixtureDecodes(d, { type: 'string' }, null)).toBe(false);
    expect(fixtureDecodes(d, { type: 'string', nullable: true }, null)).toBe(
      true,
    );
    expect(fixtureDecodes(d, { type: 'string', enum: ['a'] }, 'b')).toBe(false);
    expect(fixtureDecodes(d, { type: 'string', enum: ['a'] }, 'a')).toBe(true);
  });
  it('checks scalar kinds and is permissive for unknown or missing schemas', () => {
    expect(fixtureDecodes(d, { type: 'number' }, 1.5)).toBe(true);
    expect(fixtureDecodes(d, { type: 'number' }, '1.5')).toBe(false);
    expect(fixtureDecodes(d, { type: 'boolean' }, 'true')).toBe(false);
    expect(fixtureDecodes(d, { type: 'boolean' }, false)).toBe(true);
    expect(fixtureDecodes(d, { type: 'integer' }, '3')).toBe(false);
    expect(fixtureDecodes(d, {}, { anything: 1 })).toBe(true);
    expect(fixtureDecodes(d, { $ref: '#/components/schemas/Missing' }, 1)).toBe(
      true,
    );
  });
  it('stops descending past the depth bound instead of recursing forever', () => {
    const loop: OpenApiDocument = {
      paths: {},
      components: {
        schemas: {
          L: {
            type: 'object',
            properties: { next: { $ref: '#/components/schemas/L' } },
          },
        },
      },
    };
    let v: Record<string, unknown> = {};
    const root = v;
    for (let i = 0; i < 20; i += 1) {
      const n = {};
      v.next = n;
      v = n;
    }
    expect(fixtureDecodes(loop, { $ref: '#/components/schemas/L' }, root)).toBe(
      true,
    );
  });
});
