import 'reflect-metadata';
import {
  API_REPLAY_BODY_POLICY_KEY,
  API_REPLAY_OPENAPI_EXTENSION,
  API_REPLAY_PARAM_POLICY_KEY,
  API_REPLAY_POLICY_KEY,
  ApiReplayPolicy,
  ApiReplayPolicyByBody,
  ApiReplayPolicyByParam,
  apiReplayBodyOpenApiExtension,
  apiReplayOpenApiExtension,
  apiReplayParamOpenApiExtension,
  apiReplayPolicyForBody,
  apiReplayPolicyForParams,
  resolveApiReplayBodyPolicy,
  resolveApiReplayParamPolicy,
  resolveApiReplayPolicy,
  type ApiReplayPolicyInput,
} from './api-replay-policy.decorator';

const create: ApiReplayPolicyInput = {
  catalogueOperationId: 'fees.invoice.create',
  semantic: 'CREATE',
  schoolScoped: true,
  digestVersion: 1,
};
const provider: ApiReplayPolicyInput = {
  catalogueOperationId: 'comms.send',
  semantic: 'PROVIDER_EFFECT',
  clientPolicy: 'NEVER',
  schoolScoped: false,
  digestVersion: 2,
  baseVersionFields: ['_base_updated_at'],
};

describe('resolveApiReplayPolicy', () => {
  it('fills the fail-closed default client policy for the semantic', () => {
    expect(resolveApiReplayPolicy(create).clientPolicy).toBe('AFTER_REFRESH');
    expect(
      resolveApiReplayPolicy({ ...create, semantic: 'PROVIDER_EFFECT' })
        .clientPolicy,
    ).toBe('RECONCILE_BEFORE_RETRY');
  });
  it('keeps an explicit client policy', () => {
    expect(resolveApiReplayPolicy(provider).clientPolicy).toBe('NEVER');
  });
});

describe('apiReplayOpenApiExtension', () => {
  it('publishes snake_case fields and omits empty base_version_fields', () => {
    expect(apiReplayOpenApiExtension(resolveApiReplayPolicy(create))).toEqual({
      catalogue_operation_id: 'fees.invoice.create',
      replay_semantic: 'CREATE',
      client_replay_policy: 'AFTER_REFRESH',
      digest_version: 1,
      school_scoped: true,
    });
    expect(
      apiReplayOpenApiExtension(
        resolveApiReplayPolicy({ ...create, baseVersionFields: [] }),
      ),
    ).not.toHaveProperty('base_version_fields');
  });
  it('copies base version fields', () => {
    const ext = apiReplayOpenApiExtension(resolveApiReplayPolicy(provider));
    expect(ext.base_version_fields).toEqual(['_base_updated_at']);
    expect(ext.school_scoped).toBe(false);
  });
});

describe('ApiReplayPolicy decorators', () => {
  it('ApiReplayPolicy stores the resolved declaration and the OpenAPI extension', () => {
    class C {
      @ApiReplayPolicy(create) m() {}
    }
    const fn = C.prototype.m;
    expect(Reflect.getMetadata(API_REPLAY_POLICY_KEY, fn)).toEqual({
      ...create,
      clientPolicy: 'AFTER_REFRESH',
    });
    expect(Reflect.getMetadata('swagger/apiExtension', fn)).toBeDefined();
    expect(
      JSON.stringify(Reflect.getMetadata('swagger/apiExtension', fn)),
    ).toContain(API_REPLAY_OPENAPI_EXTENSION);
    expect(
      JSON.stringify(Reflect.getMetadata('swagger/apiParameters', fn)),
    ).toContain('Idempotency-Key');
  });
  it('ApiReplayPolicyByParam stores the declaration keyed per parameter value', () => {
    class C {
      @ApiReplayPolicyByParam({
        param: 'table',
        operations: { students: create },
      })
      m() {}
    }
    const decl = Reflect.getMetadata(
      API_REPLAY_PARAM_POLICY_KEY,
      C.prototype.m,
    );
    expect(decl.param).toBe('table');
    expect(decl.operations.students.clientPolicy).toBe('AFTER_REFRESH');
    expect(
      Reflect.getMetadata(API_REPLAY_POLICY_KEY, C.prototype.m),
    ).toBeUndefined();
  });
  it('ApiReplayPolicyByBody stores the declaration keyed per body value', () => {
    class C {
      @ApiReplayPolicyByBody({
        field: 'operation_id',
        operations: { 'a.b': provider },
      })
      m() {}
    }
    const decl = Reflect.getMetadata(API_REPLAY_BODY_POLICY_KEY, C.prototype.m);
    expect(decl.field).toBe('operation_id');
    expect(decl.operations['a.b'].clientPolicy).toBe('NEVER');
  });
});

describe('param declarations', () => {
  const decl = resolveApiReplayParamPolicy({
    param: 'table',
    operations: { students: create, payments: provider },
  });
  it('rejects a blank parameter name', () => {
    expect(() =>
      resolveApiReplayParamPolicy({ param: '  ', operations: {} }),
    ).toThrow(/path parameter name/);
  });
  it('selects by parameter value and refuses everything else', () => {
    expect(
      apiReplayPolicyForParams(decl, { table: 'payments' })
        ?.catalogueOperationId,
    ).toBe('comms.send');
    expect(apiReplayPolicyForParams(decl, { table: 'unknown' })).toBeNull();
    expect(apiReplayPolicyForParams(decl, { table: 5 })).toBeNull();
    expect(apiReplayPolicyForParams(decl, {})).toBeNull();
    expect(apiReplayPolicyForParams(decl, undefined)).toBeNull();
  });
  it('does not resolve inherited prototype keys', () => {
    expect(apiReplayPolicyForParams(decl, { table: 'toString' })).toBeNull();
    expect(apiReplayPolicyForParams(decl, { table: '__proto__' })).toBeNull();
    expect(apiReplayPolicyForParams(decl, { table: 'constructor' })).toBeNull();
  });
  it('publishes one extension entry per value and marks undeclared as refused', () => {
    const ext = apiReplayParamOpenApiExtension(decl);
    expect(ext.dispatch_param).toBe('table');
    expect(ext.undeclared_value).toBe('REFUSED');
    expect(Object.keys(ext.operations)).toEqual(['students', 'payments']);
    expect(ext.operations.payments.base_version_fields).toEqual([
      '_base_updated_at',
    ]);
  });
});

describe('body declarations', () => {
  const decl = resolveApiReplayBodyPolicy({
    field: 'operation_id',
    operations: { 'fees.invoice.create': create },
  });
  it('rejects a blank field name', () => {
    expect(() =>
      resolveApiReplayBodyPolicy({ field: '', operations: {} }),
    ).toThrow(/body field name/);
  });
  it('selects by body field value', () => {
    expect(
      apiReplayPolicyForBody(decl, { operation_id: 'fees.invoice.create' })
        ?.semantic,
    ).toBe('CREATE');
  });
  it.each([
    ['unlisted value', { operation_id: 'x' }],
    ['missing field', {}],
    ['non-string value', { operation_id: 1 }],
    ['array body', ['fees.invoice.create']],
    ['null body', null],
    ['string body', 'fees.invoice.create'],
    ['inherited key', { operation_id: 'constructor' }],
  ])('refuses %s', (_n, body) => {
    expect(apiReplayPolicyForBody(decl, body)).toBeNull();
  });
  it('publishes the body dispatch extension', () => {
    const ext = apiReplayBodyOpenApiExtension(decl);
    expect(ext).toMatchObject({
      dispatch_body_field: 'operation_id',
      undeclared_value: 'REFUSED',
    });
    expect(ext.operations['fees.invoice.create'].replay_semantic).toBe(
      'CREATE',
    );
  });
});
