import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import type { BffSessionStore } from '../bff-session.store';
import {
  padToLoginFloor,
  resolveLoginTiming,
  type BffLoginTiming,
  type ResolvedBffLoginTiming,
} from '../bff-login-timing.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PasswordPolicy } from '../password-policy';
import { clientAddressKey } from '../../common/guards/client-address-key.helper';
import { linkPurpose, type LinkCeremony } from './ceremony-catalogue';
import { isCeremonyToken } from './ceremony-digest.helper';
import {
  ceremonyLinkInvalid,
  ceremonyUnavailable,
  passwordPolicyRejected,
} from './ceremony-errors.helper';
import type { CeremonyLinkStore, StaffIssueHooks } from './ceremony-link.store';
import {
  RECOVERY_CLAIM_LEASE_MS,
  RECOVERY_PROVIDER_TIMEOUT_MS,
} from '../../auth-ceremonies/recovery-provider-timeout.helper';
import type { WebCeremonyProviderPort } from './ceremony-provider.port';
import {
  CEREMONY_SIGNALS,
  type CeremonySignalSink,
} from './ceremony-signals.helper';

/**
 * Portal-relative landing paths for emailed links. The token travels in the
 * URL fragment so it never reaches a server log or Referer header. The portal
 * route names are an open question (no portal route table entry yet).
 */
export const LINK_PATHS = Object.freeze({
  RECOVERY: '/auth/recovery',
  SETUP: '/auth/setup',
});

function isBoundHttpsOrigin(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.origin === value;
  } catch {
    return false;
  }
}

export interface RecoveryCeremonyDeps {
  readonly db: Pick<PrismaService, '$queryRaw'>;
  readonly links: CeremonyLinkStore;
  readonly provider: WebCeremonyProviderPort;
  readonly sessions: Pick<BffSessionStore, 'revokeAll'>;
  /**
   * Feature 42 FR-016 / feature 05 FR-003: the per-principal cutoff of every
   * other session store (tracked device rows and the bearer cutoff marker that
   * rejects any provider session authenticated before it, and the BFF
   * sessions) plus the identity's trusted devices, in one transaction
   * (fenceCredentialChange).
   */
  readonly revokeBearerSessions: (userId: string) => Promise<unknown>;
  /**
   * FR-016 / ADR-012 F10: end every provider session of the identity, the
   * native ones the backend never recorded included (endAllProviderSessions).
   * A failure is signalled, not fatal: the bearer cutoff compares the
   * session's authentication time, so an older session that refreshes is
   * still refused.
   */
  readonly revokeProviderSessions: (userId: string) => Promise<unknown>;
  /**
   * FR-015 ("ambiguous provider logout reconciled"): retry the provider
   * revokes the fences recorded as owed and that are still pending
   * (settleOwedProviderRevokes). Bounded by each fence's cutoff, so it never
   * ends a session opened after the recovery.
   */
  readonly reconcileProviderSessions: (userId: string) => Promise<unknown>;
  readonly signals: CeremonySignalSink;
  /**
   * Called once a PASSWORD recovery is completed (link consumed): lifts the
   * account-wide sign-in ceiling for unfamiliar addresses (INV-SEC-123). Its
   * failure never changes the recovery outcome.
   */
  readonly afterRecovery?: (userId: string) => Promise<unknown>;
  /** Exact allowed portal origin (BFF_PORTAL_ORIGIN). */
  readonly origin: string;
  /** Feature 33 FR-032: the governed return-address list; refuses by throwing.
   * Bound by the runtime, asked before any link token is issued. */
  readonly admitLink?: (url: string) => Promise<boolean>;
  readonly now?: () => number;
  /** INV-SEC-082: reuse the documented 1000 ms login refusal floor and clock.
   * Tests may inject a bounded clock; never configured by the request or env.
   * Staging must recalibrate above the most expensive invalid-link branch.
   */
  readonly timing?: BffLoginTiming;
}

/**
 * Feature 42 FR-001 / FR-014: identity-opaque recovery and setup.
 * start() resolves to nothing for every input: it never reveals whether an
 * account exists, whether the issue budget is spent or whether delivery
 * failed. complete() answers one generic invalid-link error for every link
 * failure. Neither ever issues a session or a cookie (a fresh sign-in is
 * required), and a completed reset revokes every session of the account on
 * every session store: BFF (portal cookie) and bearer (native) alike.
 */
export class RecoveryCeremony {
  private readonly now: () => number;
  private readonly timing: ResolvedBffLoginTiming;

  constructor(private readonly deps: RecoveryCeremonyDeps) {
    this.now = deps.now ?? Date.now;
    const timing = resolveLoginTiming(deps.timing);
    if (!timing) throw new Error('Invalid recovery refusal timing');
    this.timing = timing;
  }

  private async identity(email: string): Promise<string | null> {
    try {
      const rows = await this.deps.db.$queryRaw<
        Array<{ id: string }>
      >(Prisma.sql`
        SELECT id FROM auth.users WHERE lower(email) = lower(${email}::text)
          AND deleted_at IS NULL AND is_anonymous = false AND is_sso_user = false
          AND (banned_until IS NULL OR banned_until <= now())
        LIMIT 2`);
      return rows.length === 1 ? rows[0].id : null;
    } catch {
      // Reached for every input alike, so a 503 here reveals nothing.
      throw ceremonyUnavailable();
    }
  }

  async startRecovery(
    email: string,
    req?: Parameters<typeof clientAddressKey>[0],
  ): Promise<void> {
    const userId = await this.identity(email);
    if (userId === null) return;
    // Work after this point happens only for existing accounts; its outcome
    // and latency must not reach the response, so it is detached.
    void this.issueAndDeliver(
      userId,
      'PASSWORD_RECOVERY',
      req ? clientAddressKey(req) : undefined,
    );
  }

  /** Invitation helper for the user-management feature (no route here). */
  async issueSetupLink(userId: string): Promise<void> {
    await this.issueAndDeliver(userId, 'ACCOUNT_SETUP');
  }

  /**
   * INV-SEC-220 (owner ruling O10, email off): the sibling of issueAndDeliver
   * for staff. It issues one recovery link through the same link store and
   * RETURNS the URL; it never calls the mailer or the provider delivery. The
   * bound origin must be exactly what the ceremony's own same-origin proof
   * accepts (an https origin, no path), else nothing is written. Null means
   * the caller's own admission refused (its cap).
   */
  async issueStaffLink(
    userId: string,
    hooks: StaffIssueHooks,
  ): Promise<string | null> {
    const origin = this.deps.origin;
    if (!isBoundHttpsOrigin(origin)) throw ceremonyUnavailable();
    await this.admitLink('RECOVERY');
    const issued = await this.deps.links.issueStaff(
      userId,
      'PASSWORD_RECOVERY',
      origin,
      this.now(),
      hooks,
    );
    return issued ? this.linkUrl('RECOVERY', issued.token) : null;
  }

  private async admitLink(purpose: keyof typeof LINK_PATHS): Promise<void> {
    const url = `${this.deps.origin}${LINK_PATHS[purpose]}`;
    if (this.deps.admitLink && !(await this.deps.admitLink(url))) {
      throw ceremonyUnavailable();
    }
  }

  /** The one place a ceremony link is built (INV-SEC-185): token in the fragment only. */
  private linkUrl(purpose: keyof typeof LINK_PATHS, token: string): string {
    return `${this.deps.origin}${LINK_PATHS[purpose]}#token=${token}`;
  }

  private async issueAndDeliver(
    userId: string,
    ceremony: LinkCeremony,
    source?: string,
  ): Promise<void> {
    try {
      // Awaited only when bound, so an unbound ceremony issues as before.
      if (this.deps.admitLink) await this.admitLink(linkPurpose(ceremony));
      const issued = await this.deps.links.issue(
        userId,
        ceremony,
        this.deps.origin,
        this.now(),
        source,
      );
      if (!issued) {
        this.deps.signals.emit({
          signal: CEREMONY_SIGNALS.ISSUE_REJECTED,
          ceremony,
          reason: 'ISSUE_LIMIT',
        });
        return;
      }
      const purpose = linkPurpose(ceremony);
      const url = this.linkUrl(purpose, issued.token);
      await this.deps.provider
        .deliverLink(userId, purpose, url, issued.linkId)
        .catch(() => {
          this.deps.signals.emit({
            signal: CEREMONY_SIGNALS.DELIVERY_FAILED,
            ceremony,
            reason: 'DELIVERY_FAILED',
            ref: issued.linkId,
          });
        });
    } catch {
      this.deps.signals.emit({
        signal: CEREMONY_SIGNALS.ISSUE_REJECTED,
        ceremony,
        reason: 'STORAGE_UNAVAILABLE',
      });
    }
  }

  /**
   * Claim the link, fence every session (bearer cutoff and BFF revocation),
   * set the password, fence again, consume the link, end the provider
   * sessions. Returns normally for success or for an exact replay of the
   * completed intent.
   */
  async complete(
    ceremony: LinkCeremony,
    token: string,
    newPassword: string,
    intentId: string,
    requestOrigin: string,
  ): Promise<void> {
    // Start before parsing and the digest lookup. Unknown/expired links read
    // once, while wrong-origin/exhausted claims also write invalidation/CAS.
    // The one generic invalid-link answer must hide both reason AND latency.
    const startedAt = this.timing.monotonicNow();
    try {
      await this.completeLink(
        ceremony,
        token,
        newPassword,
        intentId,
        requestOrigin,
      );
    } catch (error) {
      if (
        error instanceof DomainException &&
        error.code === ErrorCode.AUTH_CEREMONY_LINK_INVALID
      )
        await padToLoginFloor(this.timing, startedAt);
      throw error;
    }
  }

  private async completeLink(
    ceremony: LinkCeremony,
    token: string,
    newPassword: string,
    intentId: string,
    requestOrigin: string,
  ): Promise<void> {
    if (!isCeremonyToken(token)) throw ceremonyLinkInvalid();
    if (!PasswordPolicy.validate(newPassword).valid)
      throw passwordPolicyRejected();
    const now = this.now();
    const claim = await this.deps.links.claim(
      ceremony,
      token,
      requestOrigin,
      intentId,
      now,
    );
    // A replay of the completed intent (a lost response) reconciles to the
    // first outcome and ends nothing: the link is consumed only after both
    // fences committed, so every pre-recovery session already ended, and a
    // fence now would end the session the user opened after recovering
    // (FR-016; feature 05: "the winner gets one coherent session rotation").
    // It does retry a provider revoke the first call left owed (FR-015): that
    // retry is bounded by the fence's cutoff and ends no newer session.
    if (claim.outcome === 'REPLAYED') {
      await this.reconcileProviderSessions(
        ceremony,
        claim.userId,
        claim.linkId,
      );
      return;
    }
    if (claim.outcome === 'INVALID') {
      this.deps.signals.emit({
        signal: CEREMONY_SIGNALS.CLAIM_REJECTED,
        ceremony,
        reason: claim.reason,
        ref: claim.linkId,
      });
      throw ceremonyLinkInvalid();
    }
    // FR-016: fence first. The cutoff and the BFF revocation commit BEFORE the
    // credential changes, so a revocation that fails leaves the old password
    // in place and changes nothing an attacker could keep. The fence only ends
    // sessions: if the password change then fails, the account keeps its old
    // password and an unconsumed link, so the user signs in or retries; it can
    // never lock the account.
    const cleanup = async () => {
      const outcome = await this.deps.links.failClaim(
        claim.linkId,
        this.now(),
        intentId,
        claim.generation,
      );
      if (outcome === 'SUPERSEDED') throw ceremonyLinkInvalid();
    };
    const assertProviderWindow = () => {
      if (
        this.now() - now >=
        RECOVERY_CLAIM_LEASE_MS - RECOVERY_PROVIDER_TIMEOUT_MS
      )
        throw ceremonyLinkInvalid();
    };
    assertProviderWindow();
    await this.revokeSessions(claim.userId).catch(async (error: unknown) => {
      await cleanup();
      throw error;
    });
    try {
      assertProviderWindow();
      await this.deps.provider.setPassword(claim.userId, newPassword);
    } catch {
      await cleanup();
      throw ceremonyUnavailable();
    }
    // A session signed in with the old password while it was being replaced
    // is newer than the first cutoff; the second one ends it. The link is
    // consumed only after both fences committed.
    if (this.now() - now >= RECOVERY_CLAIM_LEASE_MS)
      throw ceremonyLinkInvalid();
    await this.revokeSessions(claim.userId);
    if (
      !(await this.deps.links.complete(
        claim.linkId,
        intentId,
        this.now(),
        claim.generation,
      ))
    ) {
      // A concurrent completion won. When it was this same intent (an
      // overlapping retry), reconcile to its outcome; otherwise the link is
      // spent and this call gets the generic failure.
      const again = await this.deps.links.claim(
        ceremony,
        token,
        requestOrigin,
        intentId,
        this.now(),
      );
      if (again.outcome !== 'REPLAYED') throw ceremonyLinkInvalid();
      // The winning call of this intent ends the provider sessions; this one
      // must not end a session opened after that completion.
      return;
    }
    if (ceremony === 'PASSWORD_RECOVERY') {
      await this.deps.afterRecovery?.(claim.userId).catch(() => undefined);
    }
    await this.revokeProviderSessions(ceremony, claim.userId, claim.linkId);
  }

  /**
   * FR-016: end the identity's provider sessions. A failure leaves the
   * recovery complete: every older session is already refused by the cutoff
   * on its authentication time, so the outcome is a pending signal, never a
   * silent success and never a rollback of the fence.
   */
  private async revokeProviderSessions(
    ceremony: LinkCeremony,
    userId: string,
    linkId: string,
  ): Promise<void> {
    await this.deps.revokeProviderSessions(userId).catch(() => {
      this.deps.signals.emit({
        signal: CEREMONY_SIGNALS.PROVIDER_REVOCATION_PENDING,
        ceremony,
        reason: 'PROVIDER_REVOCATION_FAILED',
        ref: linkId,
      });
    });
  }

  /**
   * FR-015: a replay retries the owed provider revokes. A failure leaves them
   * pending for the drain and is signalled; the replay still succeeds.
   */
  private async reconcileProviderSessions(
    ceremony: LinkCeremony,
    userId: string,
    linkId: string,
  ): Promise<void> {
    await this.deps.reconcileProviderSessions(userId).catch(() => {
      this.deps.signals.emit({
        signal: CEREMONY_SIGNALS.PROVIDER_REVOCATION_PENDING,
        ceremony,
        reason: 'PROVIDER_REVOCATION_FAILED',
        ref: linkId,
      });
    });
  }

  /**
   * Feature 42 FR-016 / feature 05 FR-003 ("all other sessions end"): a
   * password reset revokes the account's BFF sessions (an epoch bump) and its
   * bearer sessions (a per-principal cutoff). Both are idempotent, so a replay
   * repeats them safely. A failed revocation is a storage outage, never a
   * silent success.
   */
  private async revokeSessions(userId: string): Promise<void> {
    await this.deps.sessions.revokeAll(userId).catch(() => {
      throw ceremonyUnavailable();
    });
    await this.deps.revokeBearerSessions(userId).catch(() => {
      throw ceremonyUnavailable();
    });
  }
}
