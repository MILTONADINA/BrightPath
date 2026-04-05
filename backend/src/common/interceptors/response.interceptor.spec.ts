import { ResponseInterceptor } from './response.interceptor';
import { of } from 'rxjs';
import { ExecutionContext, CallHandler } from '@nestjs/common';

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
});
