import 'reflect-metadata';
import { Controller, Get, Post } from '@nestjs/common';
import {
  compiledBindingsOf,
  handlerBindings,
  isRouteHandler,
  joinRoutePath,
  requestBinding,
} from './release-catalogue-binding.helper';

@Controller('things')
class ThingsController {
  @Get(['a', 'b'])
  multi() {
    return 1;
  }
  @Post()
  single() {
    return 2;
  }
  plain() {
    return 3;
  }
}

describe('release-catalogue-binding helper', () => {
  const proto = ThingsController.prototype as unknown as Record<
    string,
    unknown
  >;

  it('joins route path segments', () => {
    expect(joinRoutePath('api/v1', '/things/', '')).toBe('/api/v1/things');
  });

  it('detects route handlers only with route metadata', () => {
    expect(isRouteHandler(proto.multi)).toBe(true);
    expect(isRouteHandler(proto.plain)).toBe(false);
    expect(isRouteHandler('x')).toBe(false);
  });

  it('returns every binding of a multi-path handler, sorted', () => {
    expect(handlerBindings(ThingsController, proto.multi)).toEqual([
      'GET /api/v1/things/a',
      'GET /api/v1/things/b',
    ]);
    expect(handlerBindings(ThingsController, proto.plain)).toEqual([]);
    expect(handlerBindings('nope', proto.multi)).toEqual([]);
  });

  it('requestBinding picks the single binding or disambiguates by matched path', () => {
    expect(requestBinding(ThingsController, proto.single, undefined)).toBe(
      'POST /api/v1/things',
    );
    expect(requestBinding(ThingsController, proto.plain, '/x')).toBeNull();
    expect(requestBinding(ThingsController, proto.multi, undefined)).toBeNull();
    expect(
      requestBinding(ThingsController, proto.multi, '/api/v1/things/b'),
    ).toBe('GET /api/v1/things/b');
    expect(
      requestBinding(ThingsController, proto.multi, '/api/v1/things/zzz'),
    ).toBeNull();
  });

  it('compiledBindingsOf deduplicates and sorts across controllers', () => {
    const out = compiledBindingsOf(
      [
        {
          metatype: ThingsController,
          handlers: [proto.multi, proto.single, proto.plain],
        },
        { metatype: ThingsController, handlers: [proto.single] },
      ],
      'member-1',
    );
    expect(out.map((b) => b.binding)).toEqual([
      'GET /api/v1/things/a',
      'GET /api/v1/things/b',
      'POST /api/v1/things',
    ]);
    expect(out.every((b) => b.artifact_member === 'member-1')).toBe(true);
  });
});
