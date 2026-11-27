import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import {
  compiledBindingsOf,
  handlerBindings,
  isRouteHandler,
  joinRoutePath,
  requestBinding,
} from './release-catalogue-binding.helper';

function handler(method: RequestMethod, path: unknown) {
  const fn = () => undefined;
  Reflect.defineMetadata(METHOD_METADATA, method, fn);
  Reflect.defineMetadata(PATH_METADATA, path, fn);
  return fn;
}

describe('release catalogue binding identity', () => {
  it('joins paths and ignores a function that is not a route', () => {
    expect(joinRoutePath('api/v1', '', 'schools', '/')).toBe('/api/v1/schools');
    expect(isRouteHandler(() => undefined)).toBe(false);
    expect(
      handlerBindings('not-a-class', handler(RequestMethod.GET, 'x')),
    ).toEqual([]);
    class Empty {}
    expect(handlerBindings(Empty, () => undefined)).toEqual([]);
  });

  it('lists every binding and disambiguates a request path', () => {
    class Ctrl {}
    Reflect.defineMetadata(PATH_METADATA, ['', 'alt'], Ctrl);
    const get = handler(RequestMethod.GET, ['one', '']);
    const bindings = handlerBindings(Ctrl, get);
    expect(bindings).toEqual([
      'GET /api/v1',
      'GET /api/v1/alt',
      'GET /api/v1/alt/one',
      'GET /api/v1/one',
    ]);
    expect(requestBinding(Ctrl, get, '/api/v1/one')).toBe('GET /api/v1/one');
    expect(requestBinding(Ctrl, get, undefined)).toBeNull();
    expect(requestBinding(Ctrl, get, '/api/v1/missing')).toBeNull();
    const only = handler(RequestMethod.POST, 'solo');
    class One {}
    Reflect.defineMetadata(PATH_METADATA, 'root', One);
    expect(requestBinding(One, only, undefined)).toBe('POST /api/v1/root/solo');
    const found = compiledBindingsOf(
      [{ metatype: One, handlers: [only, () => undefined] }],
      'member-a',
    );
    expect(found).toEqual([
      { binding: 'POST /api/v1/root/solo', artifact_member: 'member-a' },
    ]);
  });

  it('drops a method code that is not a verb name', () => {
    class Ctrl {}
    Reflect.defineMetadata(PATH_METADATA, 'root', Ctrl);
    const fn = () => undefined;
    Reflect.defineMetadata(METHOD_METADATA, 99, fn);
    Reflect.defineMetadata(PATH_METADATA, 'x', fn);
    expect(handlerBindings(Ctrl, fn)).toEqual([]);
    expect(handlerBindings(Ctrl, handler(RequestMethod.GET, []))).toEqual([
      'GET /api/v1/root',
    ]);
  });
});
