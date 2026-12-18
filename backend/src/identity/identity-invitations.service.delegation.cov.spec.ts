import { IdentityInvitationsService } from './identity-invitations.service';
import { issuePlatformAdministratorInvitation } from './platform-administrator-invitation.helper';
import { acceptIdentityInvitation } from './identity-invitation-accept.helper';
import { reissueIdentityInvitation } from './identity-invitation-reissue.helper';
import {
  authorizeGuardianInvitationIssue,
  guardianInvitationAdmitted,
} from './identity-guardian-invitation-gate.helper';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * The service wires each lifecycle helper to its gates: the platform invitation
 * gets the exact portal origin, accept gets the guardian release purpose, and
 * reissue gets the guardian capability re-check with the caller's roles.
 */
jest.mock('./platform-administrator-invitation.helper', () => ({
  issuePlatformAdministratorInvitation: jest.fn(async () => ({ id: 'p' })),
}));
jest.mock('./identity-invitation-accept.helper', () => ({
  acceptIdentityInvitation: jest.fn(
    async (deps: { guardianPurposeAdmitted: () => boolean }) =>
      deps.guardianPurposeAdmitted(),
  ),
}));
jest.mock('./identity-invitation-reissue.helper', () => ({
  reissueIdentityInvitation: jest.fn(
    async (deps: { authorizeGuardian: () => void; linkOrigin: unknown }) => {
      deps.authorizeGuardian();
      return { origin: deps.linkOrigin };
    },
  ),
}));
jest.mock('./identity-invitation-denial-audit.helper', () => ({
  withInvitationDenialAudit: (
    _p: unknown,
    _c: unknown,
    _k: unknown,
    fn: () => unknown,
  ) => fn(),
}));
jest.mock('./identity-guardian-invitation-gate.helper', () => ({
  authorizeGuardianInvitationIssue: jest.fn(),
  guardianInvitationAdmitted: jest.fn(() => true),
}));

const ctx = {
  tenantId: 'tenant-1',
  actorUserId: 'actor-1',
  scope: { tenantWide: true, organizationIds: [] },
  now: new Date('2026-01-01T00:00:00.000Z'),
};

describe('IdentityInvitationsService delegation wiring', () => {
  const env = process.env.BFF_PORTAL_ORIGIN;
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.BFF_PORTAL_ORIGIN = 'https://portal.example';
  });
  afterAll(() => {
    if (env === undefined) delete process.env.BFF_PORTAL_ORIGIN;
    else process.env.BFF_PORTAL_ORIGIN = env;
  });
  const svc = () => new IdentityInvitationsService({} as PrismaService);

  it('platform administrator invitation receives the exact portal origin', async () => {
    await svc().issuePlatformAdministrator(
      { userId: 'op-1' } as never,
      'tenant-1',
      {} as never,
    );
    expect(issuePlatformAdministratorInvitation).toHaveBeenCalledWith(
      expect.objectContaining({ linkOrigin: 'https://portal.example' }),
      { userId: 'op-1' },
      'tenant-1',
      {},
    );
  });

  it('accept asks the guardian release purpose through the relationship gate', async () => {
    const admission = { method: 'POST' };
    expect(await svc().accept({ admission } as never, {} as never)).toBe(true);
    expect(acceptIdentityInvitation).toHaveBeenCalledTimes(1);
    expect(guardianInvitationAdmitted).toHaveBeenCalledTimes(1);
    expect(guardianInvitationAdmitted).toHaveBeenCalledWith(
      expect.anything(),
      admission,
    );
  });

  it('reissue re-checks the guardian capability with the caller roles', async () => {
    const admission = { method: 'POST' };
    const out = await svc().reissue(
      ctx,
      'inv-1',
      {} as never,
      ['guardian-admin'],
      admission,
    );
    expect(out).toEqual({ origin: 'https://portal.example' });
    expect(reissueIdentityInvitation).toHaveBeenCalledTimes(1);
    expect(authorizeGuardianInvitationIssue).toHaveBeenCalledWith(
      expect.anything(),
      ['guardian-admin'],
      admission,
    );
  });
});
