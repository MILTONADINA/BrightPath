import {
  type CallHandler,
  type ExecutionContext,
  NotFoundException,
} from '@nestjs/common';
import { lastValueFrom, of, throwError } from 'rxjs';
import { RequestTelemetryInterceptor } from './request-telemetry.interceptor';
import type { RequestTelemetryRecorder } from './request-telemetry.recorder';

const TENANT = '10000000-0000-4000-8000-000000000001';

function context(request: object, statusCode = 200): ExecutionContext {
  return {
    getType: () => 'http',
    getHandler: () => () => undefined,
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({ statusCode }),
    }),
  } as Partial<ExecutionContext> as ExecutionContext;
}

describe('J056 request telemetry producer (AC-J056-1)', () => {
  const record = jest.fn().mockResolvedValue(undefined);
  const interceptor = new RequestTelemetryInterceptor({
    record,
  } as Partial<RequestTelemetryRecorder> as RequestTelemetryRecorder);
  const signedIn = {
    method: 'GET',
    user: { tenant_id: TENANT },
    route: { path: '/api/v1/students/:id' },
    originalUrl: '/api/v1/students/secret-id?name=x',
  };
  const run = (request: object, handler: CallHandler, status?: number) =>
    lastValueFrom(interceptor.intercept(context(request, status), handler));
  beforeEach(() => record.mockClear());

  it('records the route template and status, never the address', async () => {
    await expect(run(signedIn, { handle: () => of('ok') })).resolves.toBe('ok');
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        method: 'GET',
        route: '/api/v1/students/:id',
        status: 200,
      }),
    );
    expect(JSON.stringify(record.mock.calls)).not.toContain('secret-id');
  });

  it.each([
    [new NotFoundException(), 404],
    [new Error('boom'), 500],
  ])(
    'records a thrown %s as its status and rethrows',
    async (error, status) => {
      await expect(
        run(signedIn, { handle: () => throwError(() => error) }),
      ).rejects.toBe(error);
      expect(record).toHaveBeenCalledWith(expect.objectContaining({ status }));
    },
  );

  it.each([
    ['no tenant', { ...signedIn, user: {} }],
    ['no matched route', { ...signedIn, route: undefined }],
    ['no session', { method: 'GET', route: signedIn.route }],
  ])('records nothing for %s', async (_name, request) => {
    await run(request, { handle: () => of('ok') });
    expect(record).not.toHaveBeenCalled();
  });
});
