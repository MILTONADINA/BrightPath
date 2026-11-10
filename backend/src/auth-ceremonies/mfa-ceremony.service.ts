import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ceremonyUnavailable } from './auth-abuse-budget.service';
import { AuthCeremonyStore } from './auth-ceremony.store';
import {
  IDENTITY_PROVIDER_ADAPTER,
  type IdentityProviderAdapter,
  type ProviderFactor,
  type ProviderOutcome,
  type ProviderTotpEnrolment,
} from './identity-provider.adapter';

export const APPROVED_FACTOR_TYPE = 'totp';

const deny = (code: ErrorCode, message: string) =>
  new DomainException(code, message);

function value<T>(outcome: ProviderOutcome<T>, onRejected: () => never): T {
  if (outcome.kind === 'ok') return outcome.value;
  if (outcome.kind === 'rejected') onRejected();
  throw ceremonyUnavailable();
}

/**
 * FR-004 / US-05.4: provider-owned TOTP only. BrightPath never generates,
 * stores or verifies a seed or code (SECURITY_SPEC 1.6, BP-BLUEPRINT-0148);
 * it orchestrates the provider and fences sessions. A weaker factor is never
 * offered as a fallback (BP-BLUEPRINT-0149); removal or replacement ends every
 * session so elevation only ever drops (BP-BLUEPRINT-0150). The subject is
 * always the authenticated caller: no request field names another subject.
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
      throw deny(ErrorCode.AUTH_MFA_FALLBACK_DENIED, 'Only an authenticator app factor is available.');
    }
    const factors = await this.factors(subjectId);
    if (factors.some((f) => !f.verified)) {
      throw deny(ErrorCode.AUTH_CEREMONY_CONFLICT, 'Finish or cancel the enrolment already in progress.');
    }
    const enrolment: ProviderTotpEnrolment = value(
      await this.provider.enrolTotp(subjectId, friendlyName),
      () => { throw deny(ErrorCode.AUTH_CEREMONY_REFUSED, 'The factor could not be enrolled.'); },
    );
    await this.store.event({ ceremonyId: null, subjectUserId: subjectId, kind: 'mfa.enrol_started' });
    return { factor_id: enrolment.factorId, otpauth_uri: enrolment.otpauthUri };
  }

  async challenge(subjectId: string, factorId: string, code: string) {
    value(await this.provider.verifyTotp(subjectId, factorId, code), () => {
      throw deny(ErrorCode.AUTH_CEREMONY_REFUSED, 'The code was not accepted.');
    });
    await this.store.event({ ceremonyId: null, subjectUserId: subjectId, kind: 'mfa.verified' });
    return { status: 'verified' as const, reauthentication_required: false };
  }

  /** Removal never strands the account: the last verified factor stays. */
  async remove(subjectId: string, factorId: string) {
    const factors = await this.factors(subjectId);
    const target = factors.find((f) => f.factorId === factorId);
    if (!target) throw deny(ErrorCode.AUTH_CEREMONY_REFUSED, 'The factor could not be removed.');
    const remaining = factors.filter((f) => f.verified && f.factorId !== factorId);
    if (target.verified && remaining.length === 0) {
      throw deny(ErrorCode.AUTH_MFA_LAST_FACTOR, 'Add another factor before removing this one.');
    }
    await this.removeAndFence(subjectId, factorId, 'mfa.removed');
    return { status: 'removed' as const, reauthentication_required: true };
  }

  /** Replacement requires the new factor to be verified first, then fences. */
  async replace(subjectId: string, factorId: string, replacementId: string) {
    const factors = await this.factors(subjectId);
    const replacement = factors.find((f) => f.factorId === replacementId);
    if (!replacement?.verified || replacementId === factorId || !factors.some((f) => f.factorId === factorId)) {
      throw deny(ErrorCode.AUTH_CEREMONY_REFUSED, 'Verify the replacement factor first.');
    }
    await this.removeAndFence(subjectId, factorId, 'mfa.replaced');
    return { status: 'replaced' as const, reauthentication_required: true };
  }

  private async factors(subjectId: string): Promise<ProviderFactor[]> {
    return value(await this.provider.listFactors(subjectId), () => {
      throw ceremonyUnavailable();
    });
  }

  private async removeAndFence(subjectId: string, factorId: string, kind: string) {
    value(await this.provider.removeFactor(subjectId, factorId), () => {
      throw deny(ErrorCode.AUTH_CEREMONY_REFUSED, 'The factor could not be removed.');
    });
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT public.bff_revoke_all(${subjectId}::uuid) AS epoch`);
      await this.store.event({ ceremonyId: null, subjectUserId: subjectId, kind }, tx);
    });
    const revoked = await this.provider.revokeAllSessions(subjectId);
    if (revoked.kind !== 'ok') {
      await this.store.event({ ceremonyId: null, subjectUserId: subjectId, kind: `${kind}.provider_revocation_pending` });
    }
  }
}
