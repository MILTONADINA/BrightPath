import { Logger } from '@nestjs/common';
import { OnboardingInvitationAcceptanceService } from './onboarding-invitation-acceptance.service';
import { INVITATION_INVALID_MESSAGE } from './invitation-generic-failure.helper';
import {
  CLAIM_LOST,
  InvitationAcceptanceGuardError,
} from './onboarding-invitation-acceptance.guard';

process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'test-key-feature96';

const TOKEN = { invitationToken: 'b'.repeat(64) } as never;
const GENERIC = JSON.stringify({
  success: false,
  error: INVITATION_INVALID_MESSAGE,
});

function serviceWith(
  invitation: Record<string, unknown> | null,
  transaction: jest.Mock = jest.fn(),
) {
  const prisma = {
    user_invitations_v2: { findFirst: jest.fn().mockResolvedValue(invitation) },
    $transaction: transaction,
  };
  return {
    prisma,
    service: new OnboardingInvitationAcceptanceService(prisma as never),
  };
}

const live = {
  id: 'inv-1',
  tenant_id: 'tenant-a',
  email: 'jane@example.org',
  role: 'teacher',
  expires_at: new Date(Date.now() + 3_600_000),
};

/**
 * US-96.3 — Replayed or look-alike invitations create no grant or link.
 * Acceptance: BP-BLUEPRINT-0469-R03-AC-001 (requirement BP-INVITATION-REVOKE-001).
 */
describe('US-96.3 BP-BLUEPRINT-0469-R03-AC-001: replayed, expired, swapped-subject and look-alike invitations obtain nothing', () => {
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  it('replaying an expired token creates nothing and answers the generic failure', async () => {
    const { service, prisma } = serviceWith({
      ...live,
      expires_at: new Date(Date.now() - 1),
    });
    const result = await service.acceptInvitation(
      { sub: 'u-1', email: 'jane@example.org' },
      TOKEN,
    );
    expect(JSON.stringify(result)).toBe(GENERIC);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('a swapped subject (identity bound to another tenant) creates nothing; same generic body', async () => {
    const { service, prisma } = serviceWith(live);
    const result = await service.acceptInvitation(
      { sub: 'u-2', email: 'jane@example.org', tenant_id: 'tenant-b' },
      TOKEN,
    );
    expect(JSON.stringify(result)).toBe(GENERIC);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('matching the invited e-mail text under another identity links nothing once the invitation is used', async () => {
    const { service, prisma } = serviceWith(null);
    const result = await service.acceptInvitation(
      { sub: 'u-3', email: 'jane@example.org' },
      TOKEN,
    );
    expect(JSON.stringify(result)).toBe(GENERIC);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('a different e-mail under a valid token links nothing; same generic body', async () => {
    const { service, prisma } = serviceWith(live);
    const result = await service.acceptInvitation(
      { sub: 'u-4', email: 'jane@examp1e.org' },
      TOKEN,
    );
    expect(JSON.stringify(result)).toBe(GENERIC);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('a lost claim inside the transaction (revoked concurrently) rolls back and answers generically', async () => {
    const tx = jest
      .fn()
      .mockRejectedValue(new InvitationAcceptanceGuardError(CLAIM_LOST));
    const { service } = serviceWith(live, tx);
    const result = await service.acceptInvitation(
      { sub: 'u-1', email: 'jane@example.org' },
      TOKEN,
    );
    expect(JSON.stringify(result)).toBe(GENERIC);
  });
});
