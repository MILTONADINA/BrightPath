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
