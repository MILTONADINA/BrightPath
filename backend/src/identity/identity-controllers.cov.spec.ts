import { ForbiddenException } from '@nestjs/common';
import { IdentityInvitationsController } from './identity-invitations.controller';
import { LearnerRelationshipsController } from './learner-relationships.controller';
import { RelationshipReleaseGate } from './learner-relationships-release.guard';
import { EMPTY_RELEASE_ADMISSION } from '../release-authority/staging-boot-policy.loader';
import { STAGING_IDENTITY_CAPABILITY_GRANTS } from '../release-authority/staging-identity-grants.helper';
import {
  InvitationIssueGate,
  InvitationRevokeGate,
} from './identity-invitation-gates.guard';

jest.mock('./identity-requirement-gate', () => {
  const actual = jest.requireActual('./identity-requirement-gate');
  return {
    ...actual,
    assertRequirementAdmitted: jest.fn(),
    isRequirementAdmitted: jest.fn(() => true),
  };
});

jest.mock('../common/capabilities/identity.capabilities', () => {
  const actual = jest.requireActual(
    '../common/capabilities/identity.capabilities',
  );
  const { ForbiddenException: Forbidden } =
    jest.requireActual('@nestjs/common');
  return {
    ...actual,
    assertIdentityCapability: jest.fn((roles: string[]) => {
      if (!roles.includes('admin')) throw new Forbidden('no');
    }),
  };
});

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const ACTOR = '00000000-0000-4000-8000-0000000000a2';
const scope = { tenantId: TENANT, tenantWide: true, organizationIds: [] };

function req(over: Record<string, unknown> = {}): any {
  return {
    user: { sub: ACTOR, tenant_id: TENANT, email: 'a@b.test' },
    organizationScope: scope,
    authorizedRoles: ['admin'],
    ...over,
  };
}

function ctxFor(r: any): any {
  return { switchToHttp: () => ({ getRequest: () => r }) };
}

describe('IdentityInvitationsController', () => {
  const svc = {
    issue: jest.fn().mockResolvedValue('issued'),
    accept: jest.fn().mockResolvedValue('accepted'),
    revoke: jest.fn().mockResolvedValue('revoked'),
  };
  const c = new IdentityInvitationsController(svc as any);
  beforeEach(() => jest.clearAllMocks());

  it('issue passes tenant, actor and scope from the session', async () => {
    await expect(c.issue({ x: 1 } as any, req())).resolves.toBe('issued');
    expect(svc.issue).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        actorUserId: ACTOR,
        scope,
      }),
      { x: 1 },
    );
  });

  it('issuer context refuses a missing actor or scope', () => {
    expect(() =>
      c.issue({} as any, req({ organizationScope: undefined })),
    ).toThrow(ForbiddenException);
    expect(() =>
      c.issue({} as any, req({ user: { tenant_id: TENANT } })),
    ).toThrow(ForbiddenException);
    expect(() =>
      c.issue({} as any, req({ user: { userId: ACTOR, tenant_id: TENANT } })),
    ).not.toThrow();
  });

  it('accept derives the subject from the session only', async () => {
    await expect(c.accept({ t: 1 } as any, req())).resolves.toBe('accepted');
    expect(svc.accept).toHaveBeenCalledWith(
      expect.objectContaining({
        subjectId: ACTOR,
        tenantId: TENANT,
        verifiedEmail: 'a@b.test',
      }),
      { t: 1 },
    );
    await c.accept({} as any, req({ user: { sub: ACTOR } }));
    expect(svc.accept).toHaveBeenLastCalledWith(
      expect.objectContaining({ tenantId: null, verifiedEmail: null }),
      {},
    );
  });

  it('accept refuses a request without a subject', () => {
    expect(() => c.accept({} as any, req({ user: {} }))).toThrow(
      ForbiddenException,
    );
    expect(() => c.accept({} as any, req({ user: undefined }))).toThrow(
      ForbiddenException,
    );
  });

  it('revoke delegates with the invitation id', async () => {
    await expect(c.revoke('inv-1', { v: 1 } as any, req())).resolves.toBe(
      'revoked',
    );
    expect(svc.revoke).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: TENANT }),
      'inv-1',
      { v: 1 },
    );
  });

  it('issue and revoke gates are release-only: a user_roles label neither admits nor refuses', () => {
    expect(new InvitationIssueGate().canActivate(ctxFor(req()))).toBe(true);
    expect(new InvitationRevokeGate().canActivate(ctxFor(req()))).toBe(true);
    // The capability is the role grant (SchoolCapabilityGuard, OWNER-GRANT-001).
    expect(
      new InvitationIssueGate().canActivate(
        ctxFor(req({ authorizedRoles: undefined })),
      ),
    ).toBe(true);
  });
});

describe('LearnerRelationshipsController', () => {
  const svc = {
    establish: jest.fn().mockResolvedValue('est'),
    read: jest.fn().mockResolvedValue({ purpose: 'payer' }),
    transition: jest.fn().mockResolvedValue('tr'),
    list: jest.fn().mockResolvedValue('lst'),
  };
  // Q-09 staging grants: admin holds guardian/payer write + read only here.
  const c = new LearnerRelationshipsController(
    svc as any,
    new RelationshipReleaseGate({
      ...EMPTY_RELEASE_ADMISSION,
      identityGrants: STAGING_IDENTITY_CAPABILITY_GRANTS,
    }),
  );
  const r = () => req({ authorizedRoles: ['admin', 'principal'] });
  beforeEach(() => jest.clearAllMocks());

  it('establish checks capability then delegates with session scope', async () => {
    await expect(
      c.establish({ purpose: 'guardian' } as any, r()),
    ).resolves.toBe('est');
    expect(svc.establish).toHaveBeenCalledWith(
      { tenantId: TENANT, actorUserId: ACTOR, scope },
      { purpose: 'guardian' },
    );
  });

  it('establish refuses a role without the write capability', () => {
    expect(() =>
      c.establish({ purpose: 'guardian' } as any, req({ authorizedRoles: [] })),
    ).toThrow();
    expect(svc.establish).not.toHaveBeenCalled();
  });

  it('transition reads the row then transitions', async () => {
    await expect(
      c.transition('rel-1', { transition: 'narrow' } as any, r()),
    ).resolves.toBe('tr');
    expect(svc.read).toHaveBeenCalledWith(
      { tenantId: TENANT, actorUserId: ACTOR, scope },
      'rel-1',
    );
    expect(svc.transition).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: TENANT }),
      'rel-1',
      { transition: 'narrow' },
    );
  });

  it('refuses a single-actor guardian revocation even for a capable actor', async () => {
    svc.read.mockResolvedValueOnce({ purpose: 'guardian' });
    await expect(
      c.revoke('rel-2', { expected_version: 1, intent_id: 'intent' }, r()),
    ).rejects.toThrow('no longer ended or narrowed by one person');
    expect(svc.transition).not.toHaveBeenCalled();
  });

  it('revoke forces the revoke transition', async () => {
    await c.revoke('rel-2', { expected_version: 1 } as any, r());
    expect(svc.transition).toHaveBeenCalledWith(expect.anything(), 'rel-2', {
      expected_version: 1,
      transition: 'revoke',
    });
  });

  it('transition refuses when the actor lacks the capability', async () => {
    await expect(
      c.revoke('rel-3', {} as any, req({ authorizedRoles: [] })),
    ).rejects.toBeDefined();
    expect(svc.transition).not.toHaveBeenCalled();
  });

  it('list delegates after the read capability', async () => {
    await expect(c.list('learner-1', { limit: 5 } as any, r())).resolves.toBe(
      'lst',
    );
    expect(svc.list).toHaveBeenCalledWith(
      { tenantId: TENANT, actorUserId: ACTOR, scope },
      'learner-1',
      { limit: 5 },
    );
    expect(() =>
      c.list('l', {} as any, req({ authorizedRoles: [] })),
    ).toThrow();
  });
});
