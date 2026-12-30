import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AuthCeremonyStore } from '../auth-ceremonies/auth-ceremony.store';
import { exactInsensitive, soleMatch } from '../common/exact-identifier.helper';
import { isCeremonyRowAdmitted } from '../auth-ceremonies/ceremony-catalogue';
import { RecoveryService } from '../auth-ceremonies/recovery.service';

/** The catalogue row that owns recovery and initial-setup links (FR-003). */
export const SETUP_LINK_CEREMONY_ROW = 'BP-IDENTITY-RECOVERY-001';

/**
 * Outcome of one setup-link attempt for an invitation. It never carries the
 * mailbox, the token or the subject id, so it is safe to log or return.
 */
export type SetupLinkStatus =
  | 'issued'
  | 'withheld_disabled'
  | 'withheld_config'
  | 'withheld_no_subject'
  | 'withheld_budget'
  | 'withheld_unavailable';

export interface SetupLinkInvitation {
  /** Tenant the invitation grants into; the subject lookup is predicated on it. */
  tenantId: string;
  /** Invitation mailbox; passed only to the ceremony notifier, never logged. */
  email: string;
  /** Inviting actor; the coarse per-source budget is charged to this actor. */
  actorUserId: string | null | undefined;
}

type Env = Readonly<Record<string, string | undefined>>;

/** Exact origin of the configured portal; null when missing or malformed. */
export function configuredPortalOrigin(
  value: string | undefined,
): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.origin;
  } catch {
    return null;
  }
}

function withheldFor(error: unknown): Exclude<SetupLinkStatus, 'issued'> {
  if (
    error instanceof DomainException &&
    error.code === ErrorCode.AUTH_CEREMONY_BUDGET_EXHAUSTED
  ) {
    return 'withheld_budget';
  }
  return 'withheld_unavailable';
}

/**
 * FR-003 / US-05.3 / FR-011: the invitation issue and reissue paths hand the
 * invited subject a single-use, origin-bound setup link (RecoveryService
 * .issueSetup, setup link lifetime from FR-013 configuration) instead of the
 * browser creating a provider password.
 *
 * Fail closed: when the ceremony row is not admitted (BFF_WEB_SESSION_ENABLED
 * and BFF_CEREMONIES_ENABLED not both 'true'), the ceremony configuration or
 * portal origin is missing, no live provider subject exists for the mailbox in
 * the invitation tenant, a budget is exhausted or the store is unavailable, no
 * link is sent and one redacted `auth_ceremony_events` fact is recorded. A
 * withheld link never fails the invitation itself (a failed notification
 * never authorizes or fails a ceremony, FR-003).
 *
 * The subject lookup is PRE_PRINCIPAL like RecoveryService.request but is
 * explicitly predicated on the invitation tenant (or a tenantless subject), so
 * an administrator of tenant A can never trigger a password link for an
 * account that belongs to tenant B. Feature 96 BR-02 forbids creating a
 * provider user at invitation time, so a brand-new invitee is withheld
 * (`withheld_no_subject`) until the subject-provisioning decision is made.
 */
@Injectable()
export class OnboardingInvitationSetupLinkIssuer {
  private readonly logger = new Logger(
    OnboardingInvitationSetupLinkIssuer.name,
  );

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    @Optional() private readonly recovery?: RecoveryService,
    @Optional() private readonly store?: AuthCeremonyStore,
  ) {}

  async issueForInvitation(
    invitation: SetupLinkInvitation,
    env: Env = process.env,
  ): Promise<SetupLinkStatus> {
    const recovery = this.recovery;
    if (!recovery || !isCeremonyRowAdmitted(SETUP_LINK_CEREMONY_ROW, env)) {
      return this.withhold('withheld_disabled', null);
    }
    const origin = configuredPortalOrigin(
      this.configService.get<string>('FRONTEND_URL'),
    );
    if (!origin) return this.withhold('withheld_config', null);

    const mailbox = invitation.email.trim().toLowerCase();
    let subjectId: string | null = null;
    try {
      const subject = soleMatch(
        await this.prisma.public_users.findMany({
          where: {
            email: exactInsensitive(mailbox),
            deleted_at: null,
            status: 'active',
            OR: [{ tenant_id: invitation.tenantId }, { tenant_id: null }],
          },
          select: { id: true },
          take: 2,
        }),
      );
      subjectId = subject?.id ?? null;
    } catch {
      return this.withhold('withheld_unavailable', null);
    }
    if (!subjectId) return this.withhold('withheld_no_subject', null);

    try {
      await recovery.issueSetup(subjectId, mailbox, {
        origin,
        source: `inviter:${invitation.actorUserId ?? 'unknown'}`,
      });
      return 'issued';
    } catch (error) {
      return this.withhold(withheldFor(error), subjectId);
    }
  }

  /** Records one redacted fact; a store failure is logged, never rethrown. */
  private async withhold(
    status: Exclude<SetupLinkStatus, 'issued'>,
    subjectUserId: string | null,
  ): Promise<SetupLinkStatus> {
    this.logger.warn(`invitation setup link ${status}`);
    try {
      await this.store?.event({
        ceremonyId: null,
        subjectUserId,
        kind: `setup.${status}`,
      });
    } catch {
      this.logger.warn('invitation setup link event not recorded');
    }
    return status;
  }
}
