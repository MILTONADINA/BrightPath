import { Logger } from '@nestjs/common';
import { OnboardingInvitationAcceptanceService } from './onboarding-invitation-acceptance.service';
import { INVITATION_INVALID_MESSAGE } from './invitation-generic-failure.helper';
import { InvitationPreviewBodyService } from './invitation-preview-body.service';
import {
  hashInvitationToken,
  issueInvitationToken,
} from './invitation-token.helper';

process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'test-key-feature96';

function acceptance(found: Record<string, unknown> | null) {
  const prisma = {
    user_invitations_v2: { findFirst: jest.fn().mockResolvedValue(found) },
    $transaction: jest.fn(),
  };
  return {
    prisma,
    service: new OnboardingInvitationAcceptanceService(prisma as never),
  };
}

const user = { sub: 'u-1', email: 'jane@example.org' };

describe('Feature 96 FR-009 (BP-INVITATION-REVOKE-001): any invalid link fails with one generic response', () => {
  beforeAll(() => jest.spyOn(Logger.prototype, 'log').mockImplementation());

  it('revoked/unknown, expired and different-email failures are byte-identical', async () => {
    const unknown = await acceptance(null).service.acceptInvitation(user, {
      invitationToken: 'x'.repeat(64),
    } as never);
    const expired = await acceptance({
      id: 'i',
      tenant_id: 't',
      email: 'jane@example.org',
      expires_at: new Date(Date.now() - 1000),
    }).service.acceptInvitation(user, {
      invitationToken: 'x'.repeat(64),
    } as never);
    const otherEmail = await acceptance({
      id: 'i',
      tenant_id: 't',
      email: 'someone@example.org',
      expires_at: new Date(Date.now() + 1e6),
    }).service.acceptInvitation(user, {
      invitationToken: 'x'.repeat(64),
    } as never);
    expect(JSON.stringify(unknown)).toBe(
      JSON.stringify({ success: false, error: INVITATION_INVALID_MESSAGE }),
    );
    expect(JSON.stringify(expired)).toBe(JSON.stringify(unknown));
    expect(JSON.stringify(otherEmail)).toBe(JSON.stringify(unknown));
  });

  it('tokens carry >= 128 bits and only a keyed digest is used for lookup', () => {
    const token = issueInvitationToken();
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(hashInvitationToken(token)).not.toContain(token);
    expect(hashInvitationToken(token)).toHaveLength(64);
  });

  it('the body-token preview answers one generic shape for every invalid cause', async () => {
    const prisma = {
      user_invitations_v2: { findFirst: jest.fn().mockResolvedValue(null) },
      organizations: { findFirst: jest.fn() },
    };
    const service = new InvitationPreviewBodyService(prisma as never);
    await expect(service.preview('a'.repeat(64))).resolves.toEqual({
      valid: false,
      code: 'INVITATION.INVALID',
    });
    expect(
      prisma.user_invitations_v2.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      status: 'pending',
    });
  });

  it('a valid preview shows role, school and a masked address only', async () => {
    const prisma = {
      user_invitations_v2: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'i',
          tenant_id: 't',
          organization_id: 'o',
          role: 'teacher',
          email: 'jane.doe@example.org',
          expires_at: new Date(),
        }),
      },
      organizations: {
        findFirst: jest.fn().mockResolvedValue({ name: 'Hill School' }),
      },
    };
    const body = await new InvitationPreviewBodyService(
      prisma as never,
    ).preview('a'.repeat(64));
    expect(body).toMatchObject({
      valid: true,
      role: 'teacher',
      school_name: 'Hill School',
      masked_email: 'j***@example.org',
    });
    expect(JSON.stringify(body)).not.toContain('jane.doe');
  });
});
