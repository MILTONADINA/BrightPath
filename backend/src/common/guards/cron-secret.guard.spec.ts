import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { CronSecretGuard } from './cron-secret.guard';

describe('CronSecretGuard', () => {
  let guard: CronSecretGuard;
  const originalSecret = process.env.CRON_SECRET;

  const ctx = (authorization?: string): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({
          headers: authorization ? { authorization } : {},
        }),
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    guard = new CronSecretGuard();
  });

  afterAll(() => {
    if (originalSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = originalSecret;
  });

  it('is defined', () => {
    expect(guard).toBeDefined();
  });

  it('allows the request when the bearer matches CRON_SECRET', () => {
    process.env.CRON_SECRET = 's3cr3t';
    expect(guard.canActivate(ctx('Bearer s3cr3t'))).toBe(true);
  });

  it('rejects when CRON_SECRET is not configured (fail-closed)', () => {
    delete process.env.CRON_SECRET;
    expect(() => guard.canActivate(ctx('Bearer anything'))).toThrow(
      UnauthorizedException,
    );
  });

  it('rejects a missing Authorization header', () => {
    process.env.CRON_SECRET = 's3cr3t';
    expect(() => guard.canActivate(ctx())).toThrow(UnauthorizedException);
  });

  it('rejects a wrong bearer token', () => {
    process.env.CRON_SECRET = 's3cr3t';
    expect(() => guard.canActivate(ctx('Bearer nope'))).toThrow(
      UnauthorizedException,
    );
  });

  // R45: the compare is now constant-time (timingSafeEqual). A same-LENGTH wrong
  // token exercises the byte-comparison path (not just the length short-circuit).
  it('rejects a same-length wrong bearer token (constant-time compare)', () => {
    process.env.CRON_SECRET = 's3cr3t';
    expect(() => guard.canActivate(ctx('Bearer x3cr3t'))).toThrow(
      UnauthorizedException,
    );
  });

  it('rejects a non-bearer scheme', () => {
    process.env.CRON_SECRET = 's3cr3t';
    expect(() => guard.canActivate(ctx('Basic s3cr3t'))).toThrow(
      UnauthorizedException,
    );
  });
});
