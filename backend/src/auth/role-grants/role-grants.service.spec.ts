jest.mock('./role-grant-issue.helper', () => ({
  issueRoleGrant: jest.fn().mockResolvedValue('issued'),
}));
jest.mock('./role-grant-revoke.helper', () => ({
  revokeRoleGrant: jest.fn().mockResolvedValue('revoked'),
}));
jest.mock('./platform-grant-issue.helper', () => ({
  issuePlatformGrant: jest.fn().mockResolvedValue('p-issued'),
}));
jest.mock('./platform-grant-revoke.helper', () => ({
  revokePlatformGrant: jest.fn().mockResolvedValue('p-revoked'),
}));
jest.mock('../request-authorization-snapshot.helper', () => ({
  requireRequestSnapshot: jest.fn(),
}));

import { ForbiddenException } from '@nestjs/common';
import { requireRequestSnapshot } from '../request-authorization-snapshot.helper';
import { issuePlatformGrant } from './platform-grant-issue.helper';
import { revokePlatformGrant } from './platform-grant-revoke.helper';
import { issueRoleGrant } from './role-grant-issue.helper';
import { revokeRoleGrant } from './role-grant-revoke.helper';
import {
  platformGrantActorOf,
  roleGrantActorOf,
  RoleGrantsService,
} from './role-grants.service';

describe('RoleGrantsService', () => {
  it('delegates each grant operation to its helper with the prisma root', async () => {
    const prisma = { tag: 'prisma' };
    const svc = new RoleGrantsService(prisma as never);
    const actor = { tenantId: 't', principalId: 'p' } as never;
    const dto = {} as never;
    await expect(svc.issue(actor, dto)).resolves.toBe('issued');
    await expect(svc.revoke(actor, 'g', dto)).resolves.toBe('revoked');
    await expect(svc.issuePlatform(actor, dto)).resolves.toBe('p-issued');
    await expect(svc.revokePlatform(actor, 'g', dto)).resolves.toBe(
      'p-revoked',
    );
    expect(issueRoleGrant).toHaveBeenCalledWith(prisma, actor, dto);
    expect(revokeRoleGrant).toHaveBeenCalledWith(prisma, actor, 'g', dto);
    expect(issuePlatformGrant).toHaveBeenCalledWith(prisma, actor, dto);
    expect(revokePlatformGrant).toHaveBeenCalledWith(prisma, actor, 'g', dto);
  });
});

describe('roleGrantActorOf', () => {
  it('derives tenant, principal and impersonation from the verified session', () => {
    expect(
      roleGrantActorOf({ user: { tenant_id: 't', sub: 'p' } } as never),
    ).toEqual({ tenantId: 't', principalId: 'p', impersonated: false });
    expect(
      roleGrantActorOf({
        user: { tenant_id: 't', sub: 'p', actorSub: 'a' },
      } as never).impersonated,
    ).toBe(true);
    expect(
      roleGrantActorOf({
        user: { tenant_id: 't', sub: 'p', impersonationSessionId: 'i' },
      } as never).impersonated,
    ).toBe(true);
  });

  it('denies a session without tenant or principal', () => {
    expect(() => roleGrantActorOf({ user: { sub: 'p' } } as never)).toThrow(
      ForbiddenException,
    );
    expect(() =>
      roleGrantActorOf({ user: { tenant_id: 't' } } as never),
    ).toThrow(ForbiddenException);
    expect(() => roleGrantActorOf({} as never)).toThrow(ForbiddenException);
  });
});

describe('platformGrantActorOf', () => {
  const snap = requireRequestSnapshot as jest.Mock;

  it('is aal2 only when the snapshot proves MFA for the same subject', () => {
    snap.mockReturnValueOnce({ subjectId: 'p', mfa: { sessionProven: true } });
    expect(platformGrantActorOf({ user: { sub: 'p' } } as never)).toEqual({
      principalId: 'p',
      impersonated: false,
      aal2: true,
    });
    snap.mockReturnValueOnce({
      subjectId: 'other',
      mfa: { sessionProven: true },
    });
    expect(
      platformGrantActorOf({ user: { sub: 'p', actorSub: 'a' } } as never),
    ).toEqual({ principalId: 'p', impersonated: true, aal2: false });
    snap.mockReturnValueOnce({ subjectId: 'p', mfa: { sessionProven: false } });
    expect(platformGrantActorOf({ user: { sub: 'p' } } as never).aal2).toBe(
      false,
    );
  });

  it('treats a missing snapshot as not aal2 and denies without a principal', () => {
    snap.mockImplementationOnce(() => {
      throw new Error('incomplete');
    });
    expect(platformGrantActorOf({ user: { sub: 'p' } } as never).aal2).toBe(
      false,
    );
    expect(() => platformGrantActorOf({ user: {} } as never)).toThrow(
      ForbiddenException,
    );
  });
});
