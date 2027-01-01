import type { Prisma } from '@prisma/client';
import { BffMfaCustody } from './bff-mfa-custody.helper';
import {
  pendingElevation,
  completePendingElevation,
} from '../../release-authority/control-plane-pending-elevation.helper';
import { firstSchoolOrRecordedRecovery } from '../../domain-persistence/tenant-provisioning-elevation.helper';
import {
  TENANT_PROVISION_OPERATION,
  type BeyondBaselineAdmission,
} from '../../release-authority/signed-profile-opens.helper';
import {
  GoTrueMfaProvider,
  type MfaTokenValidator,
} from './gotrue-mfa-provider.helper';
import { GoTrueCeremonyProvider } from './gotrue-ceremony-provider.helper';
import type { CeremonyLinkMailPort } from './ceremony-link-mailer.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import { portalLinkAdmitter } from '../../common/security-content/portal-link-admitter';
import {
  loadBffConfig,
  resolveBffKeyVersions,
  BffConfigError,
} from '../bff-config.helper';
import type { BffHttpPolicy } from '../bff-http-policy.helper';
import { BffSessionCrypto } from '../bff-session-crypto.helper';
import { BffSessionStore } from '../bff-session.store';
import type { BffWebSessionRuntime } from '../bff-web-session.runtime';
import { PurposeElevationVerifier } from '../web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../web-credentials/session-elevation.store';
import { CeremonyBudgetStore } from './ceremony-budget.store';
import { webCeremoniesRegistered } from './ceremony-config.helper';
import type { CeremonyContextDeps } from './ceremony-context.helper';
import { CeremonyLinkStore, linkIssueBudget } from './ceremony-link.store';
import { loadWebCeremonyLimits } from './ceremony-limits.config';
import {
  DisabledWebCeremonyProvider,
  type WebCeremonyProviderPort,
} from './ceremony-provider.port';
import {
  LoggerCeremonySignalSink,
  type CeremonySignalSink,
} from './ceremony-signals.helper';
import { ElevationProofCeremony } from './elevation-proof.helper';
import { writeControlAudit } from '../../cohort-profiles/control-plane-audit.helper';
import {
  holdsLivePlatformOperator,
  liveReleaseOwnerGrantRead,
} from '../role-grants/role-grant.resolver';
import { MfaBindingStore } from './mfa-binding.store';
import { MfaCeremony } from './mfa-ceremony.helper';
import { ProviderAttemptStore } from './provider-attempt.store';
import { ProviderCeremonyFlow } from './provider-ceremony.helper';
import {
  FirstSchoolInvitationSetup,
  invitationSetupAdmission,
} from './first-school-invitation-setup.helper';
import type { ReleaseAdmissionSet } from '../../release-authority/staging-boot-policy.loader';
import { roleGrantInvitationPorts } from '../role-grants/role-grant-invitation.ports';
import { RecoveryCeremony } from './recovery-ceremony.helper';
import { fenceCredentialChange } from '../credential-change-fence.helper';
import {
  endProviderSessionsAndSettle,
  settleOwedProviderRevokes,
} from '../provider-session-revoke-owed.helper';
import { SessionCreationGate } from './session-creation.gate';
import { PostgresThrottlerStorage } from '../../cache/postgres-throttler.storage';
import { liftUnfamiliarCeilingForUser } from '../../common/session-custody/login-ceiling-lift.helper';
import { providerInternalTransport } from '../provider-internal-transport.helper';

/** Injection token. Null unless BFF_WEB_SESSION_ENABLED and BFF_CEREMONIES_ENABLED are both true. */
export { WEB_CEREMONIES_RUNTIME } from './web-ceremonies.token';

export interface WebCeremoniesRuntime {
  readonly policy: BffHttpPolicy;
  readonly context: CeremonyContextDeps;
  readonly recovery: RecoveryCeremony;
  /** OWNER-INVITE-001: the setup step of an invitation (its own token). */
  readonly invitationSetup: Pick<FirstSchoolInvitationSetup, 'complete'>;
  /** BM-193: throws unless invitation acceptance is admitted in this runtime. */
  readonly admitInvitationSetup: ReturnType<typeof invitationSetupAdmission>;
  readonly mfa: MfaCeremony;
  readonly elevation: ElevationProofCeremony;
  /** FR-009: live purpose-bound elevation check for the elevation guards. */
  readonly purposeElevation: PurposeElevationVerifier;
  readonly providerFlow: ProviderCeremonyFlow;
  readonly gate: SessionCreationGate;
  readonly signals: CeremonySignalSink;
}

type Env = Record<string, string | undefined>;

/**
 * Composes the ceremony building blocks on top of the existing BFF runtime.
 * Returns null (no route, no cookie, nothing read) when either switch is off.
 * The production factory supplies the token validator, binds session-bound
 * GoTrue TOTP, and — when the mail operation and the service-role key are
 * configured — binds the link ceremonies (recovery and initial password) to
 * GoTrue. Without a validator the default remains disabled: every operation
 * answers the generic 503. Provider start/callback ceremonies get no adapter at
 * all, so they always answer the disabled-operation response
 * (OWNER-IDENTITY-001).
 */
export function createWebCeremoniesRuntime(
  env: Env,
  bff: BffWebSessionRuntime | null,
  prisma: PrismaService,
  provider?: WebCeremonyProviderPort,
  validator?: MfaTokenValidator,
  mailer?: CeremonyLinkMailPort,
  /** Amendment 4 point 10; absent means only the boot baseline admits. */
  beyondBaseline?: BeyondBaselineAdmission,
  /** The startup admission set; absent means no invitation is accepted. */
  release?: ReleaseAdmissionSet,
): WebCeremoniesRuntime | null {
  if (!bff || !webCeremoniesRegistered(env)) return null;
  const config = loadBffConfig(env);
  if (!config.keys) throw new BffConfigError(['BFF_WEB_SESSION_ENABLED']);
  const crypto = new BffSessionCrypto(
    config.keys.activeKeyId,
    resolveBffKeyVersions(config, env),
  );
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY ?? '';
  const custody = new BffMfaCustody(
    prisma,
    crypto,
    resolveBffKeyVersions(config, env),
  );
  provider ??= !validator
    ? new DisabledWebCeremonyProvider()
    : serviceRoleKey
      ? new GoTrueCeremonyProvider(
          env.SUPABASE_URL ?? '',
          env.SUPABASE_ANON_KEY ?? '',
          custody,
          validator,
          { serviceRoleKey, mail: mailer },
          providerInternalTransport(env),
        )
      : new GoTrueMfaProvider(
          env.SUPABASE_URL ?? '',
          env.SUPABASE_ANON_KEY ?? '',
          custody,
          validator,
          providerInternalTransport(env),
        );
  const origin = env.BFF_PORTAL_ORIGIN ?? '';
  const sessions = new BffSessionStore(prisma, crypto);
  const signals = new LoggerCeremonySignalSink();
  const platformOperator = (
    userId: string,
    nowMs: number,
    tx?: Prisma.TransactionClient,
  ) => holdsLivePlatformOperator(tx ?? prisma, userId, new Date(nowMs));
  // ADR-007 Amendment 4: PLATFORM_RELEASE_CONTROL also needs a live release-owner grant.
  const releaseOwner = async (userId: string, nowMs: number) =>
    (
      await liveReleaseOwnerGrantRead(prisma, {
        principalId: userId,
        now: new Date(nowMs),
      })
    ).rows.length > 0;
  const bindings = new MfaBindingStore(prisma);
  // FR-013: link and budget values come from configuration; invalid = null,
  // and both stores then refuse every operation (fail closed).
  const limits = loadWebCeremonyLimits(env);
  const budget = new CeremonyBudgetStore(prisma, limits);
  const elevations = new SessionElevationStore(prisma);
  return {
    policy: bff.policy,
    context: { policy: bff.policy, store: sessions, crypto },
    recovery: new RecoveryCeremony({
      db: prisma,
      links: new CeremonyLinkStore(
        prisma,
        limits,
        linkIssueBudget(prisma, env),
      ),
      provider,
      sessions,
      revokeBearerSessions: (userId) => fenceCredentialChange(prisma, userId),
      revokeProviderSessions: (userId) =>
        endProviderSessionsAndSettle(prisma, userId),
      reconcileProviderSessions: (userId) =>
        settleOwedProviderRevokes(prisma, userId),
      signals,
      afterRecovery: (userId) =>
        liftUnfamiliarCeilingForUser(
          prisma,
          new PostgresThrottlerStorage(prisma),
          userId,
        ),
      origin,
      admitLink: portalLinkAdmitter(prisma, origin),
    }),
    admitInvitationSetup: invitationSetupAdmission(release),
    invitationSetup: new FirstSchoolInvitationSetup({
      prisma,
      provider,
      ports: roleGrantInvitationPorts(prisma),
    }),
    mfa: new MfaCeremony({
      bindings,
      budget,
      provider,
      elevations,
      sessions,
      signals,
      pendingElevation: async (ctx, factorRef) =>
        (await pendingElevation(prisma, ctx))?.factorRef === factorRef,
    }),
    elevation: new ElevationProofCeremony({
      bindings,
      budget,
      provider,
      elevations,
      signals,
      platformOperator,
      releaseOwner,
      platformAudit: (fact, tx) => writeControlAudit(tx ?? prisma, fact),
      completePending: (ctx, binding, tx) =>
        completePendingElevation(tx ?? prisma, ctx, binding),
      firstSchoolProvisioning: async (userId, nowMs, binding) => {
        if (!(await platformOperator(userId, nowMs))) return false;
        // Point 10: admitted by more than the boot baseline, the bound
        // step-up may be issued for a further school; else point 7 applies.
        if ((await beyondBaseline?.(TENANT_PROVISION_OPERATION)) === true)
          return true;
        return firstSchoolOrRecordedRecovery(prisma, userId, binding);
      },
    }),
    purposeElevation: new PurposeElevationVerifier({
      bindings,
      elevations,
      consumeInvitation: (request, binding, nowMs) =>
        elevations.consumeInvitation(request, binding, nowMs),
      platformOperator,
      releaseOwner,
    }),
    providerFlow: new ProviderCeremonyFlow({
      attempts: new ProviderAttemptStore(prisma),
      signals,
      origin,
      adapter: null,
      session: null,
    }),
    gate: new SessionCreationGate(signals),
    signals,
  };
}
