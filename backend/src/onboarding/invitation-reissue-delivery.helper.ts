import { Logger, ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { EmailService } from '../communication/email/email.service';
import { buildInvitationEmailHtml } from './invitation-email.template';
import type { ReissueSource } from './invitation-reissue.helper';
import { INVITATION_EXPIRY_HOURS } from './invitation-token.helper';

/**
 * INV-TRUTH-247: invitation links have no built-in portal to fall back to.
 * Call it before any write: the refusal is marked as having had no effect, so
 * the caller's Idempotency-Key is released and the same request can run once
 * the setting exists.
 */
export function requirePortalUrl(configService: ConfigService): string {
  return requirePortalAddress(configService.get<string>('FRONTEND_URL'));
}

/** Refuses before any effect when the portal address is not configured. */
export function requirePortalAddress(value: string | undefined): string {
  const url = value?.trim();
  if (!url) {
    throw Object.assign(
      new ServiceUnavailableException({
        code: 'FRONTEND_NOT_CONFIGURED',
        message: 'FRONTEND_NOT_CONFIGURED',
      }),
      { provenNoEffect: true as const },
    );
  }
  return url;
}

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
): Promise<boolean> {
  const schoolName = configService.get<string>('SCHOOL_NAME') || 'BrightPath';
  try {
    const frontendUrl = requirePortalUrl(configService);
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
  } catch (error) {
    // The re-issue is already committed: report it undelivered, never throw.
    if (error instanceof ServiceUnavailableException) {
      new Logger('InvitationReissueDelivery').warn(error.message);
    }
    return false;
  }
}
