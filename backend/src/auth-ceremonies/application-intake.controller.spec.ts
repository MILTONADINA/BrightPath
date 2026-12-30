import { UnauthorizedException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import {
  ApplicationIntakeController,
  ApplicationProtectedFieldGuard,
} from './application-intake.controller';

describe('ApplicationIntakeController', () => {
  const authz = { forRequest: jest.fn().mockResolvedValue('snap') };
  const intake = { submit: jest.fn().mockResolvedValue({ received: true }) };
  const ctl = new ApplicationIntakeController(authz as never, intake as never);

  it('scopes the snapshot to the requested school at aal1 and submits', async () => {
    const req = { user: { sub: 'u-1' } } as never;
    const body = { organization_id: 'sch-1' } as never;
    await expect(ctl.submit(req, body)).resolves.toEqual({ received: true });
    expect(authz.forRequest).toHaveBeenCalledWith(req, {
      subjectId: 'u-1',
      assurance: 'aal1',
      leafSchoolId: 'sch-1',
    });
    expect(intake.submit).toHaveBeenCalledWith('snap', body);
  });

  it('fails closed without an actor', async () => {
    await expect(
      ctl.submit({ user: {} } as never, {} as never),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(intake.submit).toHaveBeenCalledTimes(1);
  });
});

describe('ApplicationProtectedFieldGuard', () => {
  const ctx = (body: unknown) =>
    ({ switchToHttp: () => ({ getRequest: () => ({ body }) }) }) as never;
  it('admits a minimal body and refuses one carrying a protected field', () => {
    const guard = new ApplicationProtectedFieldGuard();
    expect(guard.canActivate(ctx({ organization_id: 'o' }))).toBe(true);
    expect(() =>
      guard.canActivate(ctx({ guardian: { Religion: 'x' } })),
    ).toThrow(DomainException);
  });
});
