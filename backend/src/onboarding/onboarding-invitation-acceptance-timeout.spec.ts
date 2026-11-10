import { OnboardingInvitationAcceptanceService } from './onboarding-invitation-acceptance.service';
import { INVITATION_ACCEPTANCE_TX_TIMEOUT_MS } from './onboarding-invitation-acceptance-timeout';

/**
 * Item 5 (fix round 2): the acceptance transaction carries an explicit
 * interactive-transaction timeout above the 10 s provider timeout plus margin.
 */

const TENANT = '30000000-0000-4000-8000-0000000000b1';
const PROVIDER_TIMEOUT_MS = 10_000;

describe('invitation acceptance transaction timeout (fix round 2, item 5)', () => {
  const saved = process.env.ENCRYPTION_KEY;
  beforeAll(() => {
    // Test-only key: the invitation token digest is keyed by ENCRYPTION_KEY.
    process.env.ENCRYPTION_KEY = 'test-only-invitation-digest-key';
  });
  afterAll(() => {
    if (saved === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = saved;
  });

  it('sets the named timeout to 15 s, above the 10 s provider timeout plus margin', () => {
    expect(INVITATION_ACCEPTANCE_TX_TIMEOUT_MS).toBe(15_000);
    expect(INVITATION_ACCEPTANCE_TX_TIMEOUT_MS).toBeGreaterThanOrEqual(
      PROVIDER_TIMEOUT_MS + 5_000,
    );
  });

  it('passes the timeout option to the acceptance transaction', async () => {
    const invitation = {
      id: 'inv-1',
      tenant_id: TENANT,
      email: null,
      status: 'pending',
      expires_at: new Date(Date.now() + 60_000),
    };
    const prisma = {
      user_invitations_v2: { findFirst: jest.fn(async () => invitation) },
      $transaction: jest.fn(async () => undefined),
    };
    const service = new OnboardingInvitationAcceptanceService(prisma as never);

    const outcome = await service.acceptInvitation(
      { sub: '20000000-0000-4000-8000-0000000000b1' },
      { invitationToken: 'invitation-token-value' },
      { beforeCommit: async () => undefined },
    );

    expect(outcome).toEqual({ success: true });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      timeout: 15_000,
    });
  });
});
