import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { ceremonyUnavailable } from './auth-abuse-budget.service';
import { AuthCeremonyStore } from './auth-ceremony.store';
import {
  IDENTITY_PROVIDER_ADAPTER,
  type IdentityProviderAdapter,
  type ProviderFactor,
  type ProviderTotpEnrolment,
} from './identity-provider.adapter';
import { recordSessionElevation } from './mfa-elevation.helper';
import * as F from './mfa-ceremony-factor.helper';

const { deny, value, APPROVED_FACTOR_TYPE } = F;
export {
  APPROVED_FACTOR_TYPE,
  MAX_LISTED_FACTORS,
} from './mfa-ceremony-factor.helper';
export type { MfaFactorSummary } from './mfa-ceremony-factor.helper';

/**
 * FR-004 / US-05.4: provider-owned TOTP only. BrightPath never generates,
 * stores or verifies a seed or code (SECURITY_SPEC 1.6, BP-BLUEPRINT-0148);
 * it orchestrates the provider and fences sessions. A weaker factor is never
 * offered as a fallback (BP-BLUEPRINT-0149); removal or replacement ends every
 * session so elevation only ever drops (BP-BLUEPRINT-0150). The subject is
 * always the authenticated caller: no request field names another subject.
 *
 * A provider-verified challenge elevates exactly the caller's CURRENT provider
 * session: the elevation row (compare-and-swap) and its audit event commit in
 * one transaction, so there is never assurance without audit or audit without
 * assurance. Removal/replacement revokes every elevation in the same
 * transaction as bff_revoke_all.
 */
@Injectable()
export class MfaCeremonyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: AuthCeremonyStore,
    @Inject(IDENTITY_PROVIDER_ADAPTER)
    private readonly provider: IdentityProviderAdapter,
  ) {}

  async enrol(
    subjectId: string,
    factorType: string,
    friendlyName: string,
  ): Promise<{ factor_id: string; otpauth_uri: string }> {
    if (factorType !== APPROVED_FACTOR_TYPE) {
      throw deny(
        ErrorCode.AUTH_MFA_FALLBACK_DENIED,
        'Only an authenticator app factor is available.',
      );
    }
    const factors = await this.factors(subjectId);
    if (factors.some((f) => !f.verified)) {
      throw deny(
        ErrorCode.AUTH_CEREMONY_CONFLICT,
        'Finish or cancel the enrolment already in progress.',
      );
    }
    const enrolment: ProviderTotpEnrolment = value(
      await this.provider.enrolTotp(subjectId, friendlyName),
      () => {
        throw deny(
          ErrorCode.AUTH_CEREMONY_REFUSED,
          'The factor could not be enrolled.',
        );
      },
    );
    await this.store.event({
      ceremonyId: null,
      subjectUserId: subjectId,
      kind: 'mfa.enrol_started',
    });
    return { factor_id: enrolment.factorId, otpauth_uri: enrolment.otpauthUri };
  }

  /**
   * `sessionId` is the caller's live provider session (elevationSessionOf).
   * Without one nothing is sent to the provider: a stale session never spends
   * a code and never gains assurance. A replayed code is refused by the
   * provider. A further verified code on an already elevated session (e.g.
   * verifying the second factor during enrolment, or a racing duplicate)
   * loses the CAS: the existing elevation is kept unchanged, never extended
   * or duplicated, and the audit records which case happened.
   */
  async challenge(
    subjectId: string,
    factorId: string,
    code: string,
    sessionId: string | null | undefined,
  ) {
    if (!sessionId) {
      throw deny(
        ErrorCode.AUTH_SESSION_EXPIRED,
        'Sign in again before completing two-step sign-in.',
      );
    }
    value(await this.provider.verifyTotp(subjectId, factorId, code), () => {
      throw deny(ErrorCode.AUTH_CEREMONY_REFUSED, 'The code was not accepted.');
    });
    await this.prisma.$transaction(async (tx) => {
      const elevated = await recordSessionElevation(tx, {
        subjectId,
        sessionId,
        factorId,
      });
      const kind = elevated
        ? 'mfa.verified'
        : 'mfa.verified.session_already_elevated';
      await this.store.event(
        { ceremonyId: null, subjectUserId: subjectId, kind },
        tx,
      );
    });
    return { status: 'verified' as const, reauthentication_required: false };
  }

  /** Read-only: factor ids, friendly names and the verified flag. No secret, no URI. */
  async listFactors(
    subjectId: string,
  ): Promise<{ factors: F.MfaFactorSummary[] }> {
    const factors = await this.factors(subjectId);
    return { factors: F.factorSummaries(factors) };
  }

  /** Removal never strands the account: the last verified factor stays. */
  async remove(subjectId: string, factorId: string) {
    const factors = await this.factors(subjectId);
    const target = factors.find((f) => f.factorId === factorId);
    if (!target)
      throw deny(
        ErrorCode.AUTH_CEREMONY_REFUSED,
        'The factor could not be removed.',
      );
    const remaining = factors.filter(
      (f) => f.verified && f.factorId !== factorId,
    );
    if (target.verified && remaining.length === 0) {
      throw deny(
        ErrorCode.AUTH_MFA_LAST_FACTOR,
        'Add another factor before removing this one.',
      );
    }
    await this.removeAndFence(subjectId, factorId, 'mfa.removed');
    return { status: 'removed' as const, reauthentication_required: true };
  }

  /** Replacement requires the new factor to be verified first, then fences. */
  async replace(subjectId: string, factorId: string, replacementId: string) {
    const factors = await this.factors(subjectId);
    const replacement = factors.find((f) => f.factorId === replacementId);
    if (
      !replacement?.verified ||
      replacementId === factorId ||
      !factors.some((f) => f.factorId === factorId)
    ) {
      throw deny(
        ErrorCode.AUTH_CEREMONY_REFUSED,
        'Verify the replacement factor first.',
      );
    }
    await this.removeAndFence(subjectId, factorId, 'mfa.replaced');
    return { status: 'replaced' as const, reauthentication_required: true };
  }

  private async factors(subjectId: string): Promise<ProviderFactor[]> {
    return value(await this.provider.listFactors(subjectId), () => {
      throw ceremonyUnavailable();
    });
  }

  private async removeAndFence(
    subjectId: string,
    factorId: string,
    kind: string,
  ) {
    const { prisma, store, provider } = this;
    await F.removeFactorAndFence(
      { prisma, store, provider },
      subjectId,
      factorId,
      kind,
    );
  }
}
