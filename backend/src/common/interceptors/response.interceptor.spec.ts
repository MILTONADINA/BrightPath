import { ResponseInterceptor } from './response.interceptor';
import { of } from 'rxjs';

describe('ResponseInterceptor', () => {
  let interceptor;

  beforeEach(() => {
    interceptor = new ResponseInterceptor();
  });

  it('should be defined', () => {
    expect(interceptor).toBeDefined();
  });

  it('should wrap plain data in standard response format', (done) => {
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'GET' }),
        getResponse: () => ({ statusCode: 200 }),
      }),
    };
    const handler = { handle: () => of({ id: '1', name: 'Test' }) };
    interceptor.intercept(context, handler).subscribe((result) => {
      expect(result.success).toBe(true);
      expect(result.data).toEqual({ id: '1', name: 'Test' });
      done();
    });
  });

  it('should pass through already formatted data', (done) => {
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'GET' }),
        getResponse: () => ({ statusCode: 200 }),
      }),
    };
    const handler = { handle: () => of({ success: true, data: 'formatted' }) };
    interceptor.intercept(context, handler).subscribe((result) => {
      expect(result.success).toBe(true);
      done();
    });
  });

  describe('DELETE message (line 74)', () => {
    it('should set Deleted successfully', async () => {
      const { ResponseInterceptor } = require('./response.interceptor');
      const i = new ResponseInterceptor();
      const ctx = {
        switchToHttp: () => ({
          getRequest: () => ({ method: 'DELETE' }),
          getResponse: () => ({ statusCode: 200 }),
        }),
      } as any;
      const next = { handle: () => require('rxjs').of({ id: 1 }) };
      const r = await i.intercept(ctx, next).toPromise();
      expect(r.message).toBe('Deleted successfully');
    });
  });
  describe('PATCH message (line 76)', () => {
    it('should set Updated successfully', async () => {
      const { ResponseInterceptor } = require('./response.interceptor');
      const i = new ResponseInterceptor();
      const ctx = {
        switchToHttp: () => ({
          getRequest: () => ({ method: 'PATCH' }),
          getResponse: () => ({ statusCode: 200 }),
        }),
      } as any;
      const next = { handle: () => require('rxjs').of({ id: 1 }) };
      const r = await i.intercept(ctx, next).toPromise();
      expect(r.message).toBe('Updated successfully');
    });
  });

  // Feature 79 PRODUCT-D4 anchor (BP-BLUEPRINT-0424-AC-001, FR-009, US-79.3).
  it('sets no-store on sensitive authenticated responses and leaves public static policy to the header evidence check', async () => {
    const { SENSITIVE_NO_STORE_CACHE_CONTROL } = require('./response.interceptor');
    const makeResponse = (initial: Record<string, string>, headersSent = false) => {
      const headers: Record<string, string> = { ...initial };
      return {
        statusCode: 200,
        headersSent,
        headers,
        getHeader: jest.fn((name: string) => headers[name.toLowerCase()]),
        setHeader: jest.fn((name: string, value: string) => {
          headers[name.toLowerCase()] = value;
        }),
      };
    };
    const run = async (request: Record<string, unknown>, response: ReturnType<typeof makeResponse>) => {
      const ctx = {
        switchToHttp: () => ({ getRequest: () => request, getResponse: () => response }),
      } as any;
      return new ResponseInterceptor().intercept(ctx, { handle: () => of({ id: 1 }) }).toPromise();
    };

    // 1. A handler loosened Cache-Control on an authenticated (guard-set user)
    //    response: the sensitive no-store policy is restored before the body.
    const loosened = makeResponse({ 'cache-control': 'public, max-age=600' });
    await run({ method: 'GET', user: { id: 'u1' }, headers: {} }, loosened);
    expect(loosened.headers['cache-control']).toBe(SENSITIVE_NO_STORE_CACHE_CONTROL);
    expect(loosened.headers['cache-control']).toMatch(/\bno-store\b/);
    expect(loosened.headers['surrogate-control']).toBe('no-store');

    // 2. A bearer-authenticated request with no Cache-Control at all also gets it.
    const missing = makeResponse({});
    await run({ method: 'GET', headers: { authorization: 'Bearer t' } }, missing);
    expect(missing.headers['cache-control']).toMatch(/\bno-store\b/);

    // 3. The global app-setup middleware already set no-store: reused, not
    //    duplicated or rewritten.
    const globalNoStore = makeResponse({ 'cache-control': SENSITIVE_NO_STORE_CACHE_CONTROL });
    await run({ method: 'GET', user: { id: 'u1' }, headers: {} }, globalNoStore);
    expect(globalNoStore.setHeader).not.toHaveBeenCalled();

    // 4. A public, unauthenticated response keeps its own static policy; the
    //    deployed-response evidence check (FR-011) judges it, not this layer.
    const publicStatic = makeResponse({ 'cache-control': 'public, max-age=31536000, immutable' });
    await run({ method: 'GET', headers: {} }, publicStatic);
    expect(publicStatic.setHeader).not.toHaveBeenCalled();
    expect(publicStatic.headers['cache-control']).toBe('public, max-age=31536000, immutable');

    // 5. Headers already flushed (a streamed @Res() handler): never touched.
    const streamed = makeResponse({ 'cache-control': 'private' }, true);
    await run({ method: 'GET', user: { id: 'u1' }, headers: {} }, streamed);
    expect(streamed.setHeader).not.toHaveBeenCalled();
  });

  // INV-TRUTH-004. This test used to assert `meta.total === 3` for a bare
  // array, i.e. it PINNED the defect: the envelope cannot see the handler's
  // `take`, so publishing the page length as `total` told every consumer —
  // including the OpenAPI-generated Dart SDK and the portal's fail-loud
  // pagination guards — that a capped page was the whole set.
  it('reports how many items THIS response carries, never a total', (done) => {
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'GET' }),
        getResponse: () => ({ statusCode: 200 }),
      }),
    };
    const handler = { handle: () => of([{ id: 1 }, { id: 2 }, { id: 3 }]) };
    interceptor.intercept(context, handler).subscribe((result) => {
      expect(result.data).toHaveLength(3);
      expect(result.meta.count).toBe(3);
      expect(result.meta.total).toBeUndefined();
      done();
    });
  });
});
