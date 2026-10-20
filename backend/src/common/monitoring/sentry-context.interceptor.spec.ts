import { of } from 'rxjs';
import { SentryContextInterceptor } from './sentry-context.interceptor';
import { SentryService } from './sentry.service';

describe('SentryContextInterceptor', () => {
  let interceptor: SentryContextInterceptor;
  let sentryService: { setUser: jest.Mock };

  const makeContext = (user?: { sub?: string; tenant_id?: string }) =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    }) as any;

  const next = { handle: jest.fn(() => of('ok')) };

  beforeEach(() => {
    sentryService = { setUser: jest.fn() };
    interceptor = new SentryContextInterceptor(
      sentryService as unknown as SentryService,
    );
    next.handle.mockClear();
  });

  it('should be defined', () => {
    expect(interceptor).toBeDefined();
  });

  it('sets Sentry user + tenant when the request is authenticated', (done) => {
    const ctx = makeContext({ sub: 'user-1', tenant_id: 'tenant-1' });

    interceptor.intercept(ctx, next as any).subscribe((value) => {
      expect(value).toBe('ok');
      expect(sentryService.setUser).toHaveBeenCalledWith('user-1', 'tenant-1');
      expect(next.handle).toHaveBeenCalled();
      done();
    });
  });

  it('passes an undefined tenant when user has no tenant_id', (done) => {
    const ctx = makeContext({ sub: 'user-2' });

    interceptor.intercept(ctx, next as any).subscribe(() => {
      expect(sentryService.setUser).toHaveBeenCalledWith('user-2', undefined);
      done();
    });
  });

  it('does not set Sentry user for anonymous (no user) requests', (done) => {
    const ctx = makeContext(undefined);

    interceptor.intercept(ctx, next as any).subscribe(() => {
      expect(sentryService.setUser).not.toHaveBeenCalled();
      expect(next.handle).toHaveBeenCalled();
      done();
    });
  });

  it('does not set Sentry user when user has no sub', (done) => {
    const ctx = makeContext({ tenant_id: 'tenant-1' });

    interceptor.intercept(ctx, next as any).subscribe(() => {
      expect(sentryService.setUser).not.toHaveBeenCalled();
      done();
    });
  });
});
