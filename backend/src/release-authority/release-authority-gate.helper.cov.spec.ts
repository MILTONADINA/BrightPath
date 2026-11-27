import 'reflect-metadata';
import {
  catalogueOperationIdForRoute,
  deploymentTargetFromEnvironment,
  usesRawResponse,
} from './release-authority-gate.helper';

describe('usesRawResponse', () => {
  it('is false without a controller or handler', () => {
    expect(usesRawResponse(undefined, function h() {})).toBe(false);
    expect(usesRawResponse({}, undefined)).toBe(false);
  });
  it('detects @Res and @Next route arguments only', () => {
    const controller = {};
    function raw() {}
    function plain() {}
    function next() {}
    Reflect.defineMetadata(
      '__routeArguments__',
      { '1:0': {} },
      controller,
      'raw',
    );
    Reflect.defineMetadata(
      '__routeArguments__',
      { '3:0': {} },
      controller,
      'plain',
    );
    Reflect.defineMetadata(
      '__routeArguments__',
      { '2:0': {} },
      controller,
      'next',
    );
    expect(usesRawResponse(controller, raw)).toBe(true);
    expect(usesRawResponse(controller, next)).toBe(true);
    expect(usesRawResponse(controller, plain)).toBe(false);
    expect(usesRawResponse(controller, function missing() {})).toBe(false);
  });
});

describe('deploymentTargetFromEnvironment', () => {
  it('identifies a Vercel target from platform variables', () => {
    expect(
      deploymentTargetFromEnvironment({
        VERCEL: '1',
        VERCEL_PROJECT_ID: 'prj_1',
        VERCEL_ENV: 'production',
      }),
    ).toEqual({
      kind: 'VERCEL',
      project_id: 'prj_1',
      environment: 'production',
    });
  });
  it('yields null for a malformed or missing Vercel identity', () => {
    expect(
      deploymentTargetFromEnvironment({ VERCEL_ENV: 'production' }),
    ).toBeNull();
    expect(
      deploymentTargetFromEnvironment({
        VERCEL: '1',
        VERCEL_PROJECT_ID: 'bad id!',
        VERCEL_ENV: 'production',
      }),
    ).toBeNull();
  });
  it('identifies a self-hosted target and rejects incomplete ones', () => {
    expect(
      deploymentTargetFromEnvironment({
        BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: 'inst-1',
        BRIGHTPATH_RELEASE_ENVIRONMENT: 'staging',
      }),
    ).toEqual({
      kind: 'SELF_HOSTED',
      instance_id: 'inst-1',
      environment: 'staging',
    });
    expect(
      deploymentTargetFromEnvironment({
        BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: 'inst-1',
      }),
    ).toBeNull();
  });
});

describe('catalogueOperationIdForRoute', () => {
  it('names the catalogue operation for a valid method and route', () => {
    expect(catalogueOperationIdForRoute('GET', '/api/v1/x/:id')).toBe(
      'backend:GET /api/v1/x/:id',
    );
  });
  it('returns null for non-string, lowercase or relative input', () => {
    expect(catalogueOperationIdForRoute(undefined, '/x')).toBeNull();
    expect(catalogueOperationIdForRoute('GET', undefined)).toBeNull();
    expect(catalogueOperationIdForRoute('get', '/x')).toBeNull();
    expect(catalogueOperationIdForRoute('GET', 'x')).toBeNull();
  });
});
