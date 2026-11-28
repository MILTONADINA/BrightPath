import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ceremonyUnavailable } from './auth-abuse-budget.service';
import type { AuthCeremonyStore } from './auth-ceremony.store';
import type {
  IdentityProviderAdapter,
  ProviderFactor,
  ProviderOutcome,
} from './identity-provider.adapter';
import { revokeSubjectElevations } from './mfa-elevation.helper';

/**
 * FR-004 / US-05.4 helpers of MfaCeremonyService, moved verbatim so the
 * service stays under its cap. Dependencies are passed in explicitly.
 */
export const APPROVED_FACTOR_TYPE = 'totp';
/** Explicit bound on the factor list read (US-05.4 needs two; the provider caps far lower). */
export const MAX_LISTED_FACTORS = 10;

export interface MfaFactorSummary {
  factor_id: string;
  friendly_name: string | null;
  verified: boolean;
}

export interface MfaCeremonyFactorDeps {
  readonly prisma: PrismaService;
  readonly store: AuthCeremonyStore;
  readonly provider: IdentityProviderAdapter;
}

export const deny = (code: ErrorCode, message: string) =>
  new DomainException(code, message);

export function value<T>(
  outcome: ProviderOutcome<T>,
  onRejected: () => never,
): T {
  if (outcome.kind === 'ok') return outcome.value;
  if (outcome.kind === 'rejected') onRejected();
  throw ceremonyUnavailable();
}

/**
 * Removes the provider factor, then in one transaction ends every BFF
 * session, revokes every elevation and records the audit event; provider
 * session revocation follows, and a failure there is recorded as pending.
 */
export async function removeFactorAndFence(
  deps: MfaCeremonyFactorDeps,
  subjectId: string,
  factorId: string,
  kind: string,
) {
  value(await deps.provider.removeFactor(subjectId, factorId), () => {
    throw deny(
      ErrorCode.AUTH_CEREMONY_REFUSED,
      'The factor could not be removed.',
    );
  });
  await deps.prisma.$transaction(async (tx) => {
    await tx.$queryRaw(
      Prisma.sql`SELECT public.bff_revoke_all(${subjectId}::uuid) AS epoch`,
    );
    await revokeSubjectElevations(tx, subjectId);
    await deps.store.event(
      { ceremonyId: null, subjectUserId: subjectId, kind },
      tx,
    );
  });
  const revoked = await deps.provider.revokeAllSessions(subjectId);
  if (revoked.kind !== 'ok') {
    await deps.store.event({
      ceremonyId: null,
      subjectUserId: subjectId,
      kind: `${kind}.provider_revocation_pending`,
    });
  }
}

/**
 * ProviderFactor carries no friendly name yet (adapter change recorded in
 * wiring.md); read one defensively when an adapter supplies it.
 */
export function friendlyNameOf(factor: ProviderFactor): string | null {
  const name = (factor as ProviderFactor & { friendlyName?: unknown })
    .friendlyName;
  return typeof name === 'string' && name.length > 0 ? name.slice(0, 64) : null;
}

/** Read-only projection: factor ids, friendly names and the verified flag. */
export function factorSummaries(factors: ProviderFactor[]): MfaFactorSummary[] {
  return factors
    .filter((f) => f.type === APPROVED_FACTOR_TYPE)
    .slice(0, MAX_LISTED_FACTORS)
    .map((f) => ({
      factor_id: f.factorId,
      friendly_name: friendlyNameOf(f),
      verified: f.verified === true,
    }));
}
