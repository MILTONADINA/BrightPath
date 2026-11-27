jest.mock('../request-authorization-snapshot.helper', () => ({
  requireRequestSnapshot: jest.fn(() => ({
    subjectId: 'p',
    mfa: { sessionProven: true },
  })),
}));

import { ForbiddenException } from '@nestjs/common';
import { RoleGrantsController } from './role-grants.controller';

describe('RoleGrantsController', () => {
  const grants = {
    issue: jest.fn().mockResolvedValue('i'),
    revoke: jest.fn().mockResolvedValue('r'),
    issuePlatform: jest.fn().mockResolvedValue('pi'),
    revokePlatform: jest.fn().mockResolvedValue('pr'),
  };
  const ctl = new RoleGrantsController(grants as never);
  const dto = {} as never;

  it('resolves the tenant actor from the session for school grants', async () => {
    const req = { user: { tenant_id: 't', sub: 'p' } } as never;
    await expect(ctl.issue(req, dto)).resolves.toBe('i');
    await expect(ctl.revoke(req, 'g', dto)).resolves.toBe('r');
    const actor = { tenantId: 't', principalId: 'p', impersonated: false };
    expect(grants.issue).toHaveBeenCalledWith(actor, dto);
    expect(grants.revoke).toHaveBeenCalledWith(actor, 'g', dto);
  });

  it('resolves the platform actor with aal2 from the snapshot', async () => {
    const req = { user: { sub: 'p' } } as never;
    await expect(ctl.issuePlatform(req, dto)).resolves.toBe('pi');
    await expect(ctl.revokePlatform(req, 'g', dto)).resolves.toBe('pr');
    const actor = { principalId: 'p', impersonated: false, aal2: true };
    expect(grants.issuePlatform).toHaveBeenCalledWith(actor, dto);
    expect(grants.revokePlatform).toHaveBeenCalledWith(actor, 'g', dto);
  });

  it('denies a tenantless school grant before the service', () => {
    expect(() => ctl.issue({ user: { sub: 'p' } } as never, dto)).toThrow(
      ForbiddenException,
    );
    expect(grants.issue).toHaveBeenCalledTimes(1);
  });
});
