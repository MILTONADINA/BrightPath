import type { ConfigService } from '@nestjs/config';
import type { EmailService } from '../communication/email/email.service';
import type { RedirectAllowlistService } from '../common/security-content/redirect-allowlist.service';
import { admitPortalReturnTarget } from '../common/security-content/return-target.helper';
import { buildInvitationEmailHtml } from './invitation-email.template';
import type { ReissueSource } from './invitation-reissue.helper';
import { INVITATION_EXPIRY_HOURS } from './invitation-token.helper';

/**
 * Feature 96 FR-009: deliver a re-issued invitation's NEW link through the
 * mail adapter after the transaction commits. A failed send leaves the new
 * invitation pending and undelivered ("delivery not confirmed"); the old link
 * is dead either way. The token travels in the URL fragment only (O-96-3) and
 * is never logged or persisted in plain text.
 */
export async function deliverReissuedInvitation(
  emailService: EmailService,
  configService: ConfigService,
  source: ReissueSource,
  role: string,
  token: string,
  redirects: Pick<RedirectAllowlistService, 'assertRedirectAllowed'>,
): Promise<boolean> {
  const frontendUrl =
    configService.get<string>('FRONTEND_URL') ||
    'https://bright-path-ten.vercel.app';
  const schoolName = configService.get<string>('SCHOOL_NAME') || 'BrightPath';
  try {
    // Feature 33 FR-032: a refused address mails nothing.
    await admitPortalReturnTarget(redirects, frontendUrl, '/accept');
    const result = await emailService.sendEmail({
      to: source.email,
      subject: `Your ${schoolName} invitation`,
      html: buildInvitationEmailHtml({
        schoolName,
        displayName: source.display_name,
        email: source.email,
        role,
        invitationUrl: `${frontendUrl}/accept#t=${token}`,
        expiresInHours: INVITATION_EXPIRY_HOURS,
      }),
    });
    return result.success;
  } catch {
    return false;
  }
}
