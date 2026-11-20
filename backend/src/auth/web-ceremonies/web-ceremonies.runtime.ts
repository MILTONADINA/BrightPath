import { BffMfaCustody } from './bff-mfa-custody.helper';
import {
  GoTrueMfaProvider,
  type MfaTokenValidator,
} from './gotrue-mfa-provider.helper';
import type { PrismaService } from '../../prisma/prisma.service';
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
import { CeremonyLinkStore } from './ceremony-link.store';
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
import { livePlatformRoleGrants } from '../role-grants/role-grant.resolver';
import { MfaBindingStore } from './mfa-binding.store';
import { MfaCeremony } from './mfa-ceremony.helper';
import { ProviderAttemptStore } from './provider-attempt.store';
import { ProviderCeremonyFlow } from './provider-ceremony.helper';
import { RecoveryCeremony } from './recovery-ceremony.helper';
import { SessionCreationGate } from './session-creation.gate';

/** Injection token. Null unless BFF_WEB_SESSION_ENABLED and BFF_CEREMONIES_ENABLED are both true. */
export const WEB_CEREMONIES_RUNTIME = 'WEB_CEREMONIES_RUNTIME';

export interface WebCeremoniesRuntime {
  readonly policy: BffHttpPolicy;
  readonly context: CeremonyContextDeps;
  readonly recovery: RecoveryCeremony;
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
 * The production factory supplies the token validator and binds session-bound
 * GoTrue TOTP. Without a validator the default remains disabled; unsupported
 * recovery/setup operations still answer the generic 503. Provider start/callback ceremonies get no adapter at all,
 * so they always answer the disabled-operation response (OWNER-IDENTITY-001).
 */
export function createWebCeremoniesRuntime(
  env: Env,
  bff: BffWebSessionRuntime | null,
  prisma: PrismaService,
  provider?: WebCeremonyProviderPort,
  validator?: MfaTokenValidator,
): WebCeremoniesRuntime | null {
  if (!bff || !webCeremoniesRegistered(env)) return null;
  const config = loadBffConfig(env);
  if (!config.keys) throw new BffConfigError(['BFF_WEB_SESSION_ENABLED']);
  const crypto = new BffSessionCrypto(
    config.keys.activeKeyId,
    resolveBffKeyVersions(config, env),
  );
  provider ??= validator
    ? new GoTrueMfaProvider(
        env.SUPABASE_URL ?? '',
        env.SUPABASE_ANON_KEY ?? '',
        new BffMfaCustody(prisma, crypto, resolveBffKeyVersions(config, env)),
        validator,
      )
    : new DisabledWebCeremonyProvider();
  const origin = env.BFF_PORTAL_ORIGIN ?? '';
  const sessions = new BffSessionStore(prisma, crypto);
  const signals = new LoggerCeremonySignalSink();
  const platformOperator = async (userId: string, nowMs: number) =>
    (
      await livePlatformRoleGrants(prisma, {
        principalId: userId,
        now: new Date(nowMs),
      })
    ).length > 0;
  const bindings = new MfaBindingStore(prisma);
  const budget = new CeremonyBudgetStore(prisma);
  const elevations = new SessionElevationStore(prisma);
  return {
    policy: bff.policy,
    context: { policy: bff.policy, store: sessions, crypto },
    recovery: new RecoveryCeremony({
      db: prisma,
      links: new CeremonyLinkStore(prisma),
      provider,
      sessions,
      signals,
      origin,
    }),
    mfa: new MfaCeremony({
      bindings,
      budget,
      provider,
      elevations,
      sessions,
      signals,
    }),
    elevation: new ElevationProofCeremony({
      bindings,
      budget,
      provider,
      elevations,
      signals,
      platformOperator,
      platformAudit: (fact) => writeControlAudit(prisma, fact),
    }),
    purposeElevation: new PurposeElevationVerifier({
      bindings,
      elevations,
      platformOperator,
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
