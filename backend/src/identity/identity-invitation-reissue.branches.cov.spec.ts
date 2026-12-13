import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { reissueIdentityInvitation } from './identity-invitation-reissue.helper';
import { revokeInvitationInTx } from './identity-invitation-revoke.helper';
import { requireGuardianInvitationBinding } from './identity-invitation-guardian-binding.helper';
import { writePendingInvitation } from './identity-invitation-issue.helper';
import type { InvitationPolicyPorts } from './identity-invitation.ports';

/**
 * INV-SEC-221 reissue branches the stateful store spec does not reach: a guardian
 * row whose binding moved, a unique-key race on the replacement, any other write
 * error, and a replay whose replacement row cannot be found.
 */
jest.mock('../common/natural-key-lock.helper', () => ({
  withNaturalKeyLock: (
    _prisma: unknown,
    _ns: unknown,
    _key: unknown,
    fn: (tx: unknown) => unknown,
  ) => fn((globalThis as { __reissueTx?: unknown }).__reissueTx),
}));
jest.mock('./identity-ceremony.config', () => ({
  requireIdentityCeremonyConfig: jest.fn(() => ({})),
  invitationExpiresAt: jest.fn(() => new Date('2026-06-01T00:00:00.000Z')),
}));
jest.mock('./identity-invitation-revoke.helper', () => ({
  REVOKE_LOCK_NAMESPACE: 'identity.invitation.revoke',
  revokeInvitationInTx: jest.fn(),
}));
jest.mock('./identity-invitation-guardian-binding.helper', () => ({
  requireGuardianInvitationBinding: jest.fn(),
}));
jest.mock('./identity-invitation-issue.helper', () => ({
  writePendingInvitation: jest.fn(),
}));
jest.mock('./identity-invitation-issue-policy.helper', () => ({
  ...jest.requireActual('./identity-invitation-issue-policy.helper'),
  assertInvitationQuota: jest.fn(async () => undefined),
}));

const TENANT = 'tenant-1';
const ACTOR = 'actor-1';
const INTENT = '22222222-2222-4222-8222-222222222222';
const ctx = {
  tenantId: TENANT,
  actorUserId: ACTOR,
  scope: { tenantWide: false, organizationIds: ['org-1'] },
  now: new Date('2026-01-01T00:00:00.000Z'),
};
const row = (over: Record<string, unknown> = {}) => ({
  id: 'old-1',
  organization_id: 'org-1',
  capability_ceiling_ref: 'ceiling:teacher',
  intended_contact_digest: 'contact:x',
  purpose: 'staff',
  relationship_id: null,
  ...over,
});
const ports = {
  separationOfDutyClear: jest.fn(async () => true),
} as unknown as InvitationPolicyPorts;

function setup(findFirst: unknown = null) {
  const tx = {
    identity_invitations: {
      findFirst: jest.fn(
        async ({
          where,
        }: {
          where: {
            id?: string;
            tenant_id?: string;
            organization_id?: string;
          };
        }) =>
          where.id === 'old-1' &&
          where.tenant_id === TENANT &&
          where.organization_id === 'org-1'
            ? { setup_claim_subject_id: null, setup_claimed_at: null }
            : findFirst,
      ),
    },
    audit_logs: { create: jest.fn(async () => ({})) },
  };
  (globalThis as { __reissueTx?: unknown }).__reissueTx = tx;
  const authorizeGuardian = jest.fn();
  const deps = {
    prisma: {} as never,
    ports,
    linkOrigin: 'https://portal.example',
    authorizeGuardian,
  };
  return { tx, deps, authorizeGuardian };
}

const code = async (p: Promise<unknown>) => {
  const e = await p.then(
    () => undefined,
    (err: unknown) => err,
  );
  return e instanceof DomainException ? e.code : e;
};

describe('INV-SEC-221 reissue: branches outside the stateful store spec', () => {
  beforeEach(() => jest.clearAllMocks());

  it('a guardian row re-runs the guardian gate and refuses when its binding moved', async () => {
    const { deps, authorizeGuardian } = setup();
    jest.mocked(revokeInvitationInTx).mockResolvedValue({
      replayed: false,
      row: row({ purpose: 'guardian', relationship_id: 'rel-1' }),
    } as never);
    jest
      .mocked(requireGuardianInvitationBinding)
      .mockResolvedValue({ relationshipId: 'rel-2' } as never);
    const result = await code(
      reissueIdentityInvitation(deps, ctx, 'old-1', {
        intent_id: INTENT,
      } as never),
    );
    expect(authorizeGuardian).toHaveBeenCalledTimes(1);
    expect(requireGuardianInvitationBinding).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        tenantId: TENANT,
        relationshipId: 'rel-1',
      }),
    );
    expect(result).toBe(ErrorCode.IDENTITY_INVITATION_NOT_ISSUED);
    expect(writePendingInvitation).not.toHaveBeenCalled();
  });

  it('a unique-key race on the replacement answers not issued, never a raw P2002', async () => {
    const { deps } = setup();
    jest
      .mocked(revokeInvitationInTx)
      .mockResolvedValue({ replayed: false, row: row() } as never);
    jest.mocked(writePendingInvitation).mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    expect(
      await code(
        reissueIdentityInvitation(deps, ctx, 'old-1', {
          intent_id: INTENT,
        } as never),
      ),
    ).toBe(ErrorCode.IDENTITY_INVITATION_NOT_ISSUED);
  });

  it('any other replacement write error propagates unchanged', async () => {
    const { deps } = setup();
    jest
      .mocked(revokeInvitationInTx)
      .mockResolvedValue({ replayed: false, row: row() } as never);
    const boom = new Error('connection reset');
    jest.mocked(writePendingInvitation).mockRejectedValue(boom);
    expect(
      await code(
        reissueIdentityInvitation(deps, ctx, 'old-1', {
          intent_id: INTENT,
        } as never),
      ),
    ).toBe(boom);
  });

  it('a replay whose replacement row is gone answers a conflict, never a link', async () => {
    const { deps, tx } = setup(null);
    jest
      .mocked(revokeInvitationInTx)
      .mockResolvedValue({ replayed: true } as never);
    expect(
      await code(
        reissueIdentityInvitation(deps, ctx, 'old-1', {
          intent_id: INTENT,
        } as never),
      ),
    ).toBe(ErrorCode.IDENTITY_INVITATION_CONFLICT);
    expect(tx.identity_invitations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          issued_by: ACTOR,
          issue_intent_id: INTENT,
        },
      }),
    );
  });
});
