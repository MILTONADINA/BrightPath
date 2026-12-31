import { randomUUID } from 'node:crypto';
import type { SignupDeliveryPort } from '../signup-safeguards/signup-safeguards.ports';
import { NativeOnlineProviderRevoker } from '../auth/native-provider-revocation-helper';
import {
  createSignupSafeguards,
  type SignupSafeguards,
} from './signup-safeguards.composition';
import type { SignupTrialTermsSource } from './signup-trial-terms.port';
import type { ApprovedPriceReader } from '../platform-pricing/approved-price.reader';
import {
  loadBffConfig,
  resolveBffKeyVersions,
} from '../auth/bff-config.helper';
import { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import type { BffWebSessionRuntime } from '../auth/bff-web-session.runtime';
import { SignupAdminProvider } from '../auth/self-signup/signup-provider.helper';
import { SignupCrypto } from '../auth/self-signup/signup-crypto.helper';
import { SignupPrismaDatabase } from '../auth/self-signup/signup-prisma.database';
import { SignupStore } from '../auth/self-signup/signup.store';
import { SelfSignupService } from '../auth/self-signup/signup.service';
import { SignupPracticeMailbox } from '../auth/self-signup/signup-practice-mailbox.helper';
import { signupPersonMessage } from '../communication/email/system-email/resolvers/signup-person-confirmation.template';
import { providerInternalTransport } from '../auth/provider-internal-transport.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { ReleaseAuthorityBootSource } from '../release-authority/release-authority-gate.helper';
import { SignupPracticeAdmission } from './signup-practice-admission.helper';
import { SignupPreSchoolStore } from './signup-pre-school.store';
import { BffProviderExchange } from '../auth/bff-provider-exchange.helper';
import type { SupabaseStrategy } from '../auth/supabase.strategy';
import { schoolSignupTrial } from '../school-signup/school-signup-trial.helper';
import { SignupSchoolHandoff } from './signup-school-handoff.helper';
import {
  signupVerifiedOwner,
  type SignupTrialOffers,
} from './signup-trial-opening.helper';
import { SignupPersonBffService } from './signup-person-bff.service';

const PROVIDER_TIMEOUT_MS = 10_000;
export const SIGNUP_PERSON_BFF_RUNTIME = Symbol('SIGNUP_PERSON_BFF_RUNTIME');
export interface SignupPersonBffRuntime {
  service: SignupPersonBffService;
  bff: Pick<BffWebSessionRuntime, 'policy'>;
  admission: Pick<SignupPracticeAdmission, 'assertPractice'>;
  /** Local process custody only; never mounted as a browser operation. */
  mailbox: SignupPracticeMailbox;
  /** Budgets, continuation, reaper and second-trial decision. */
  safeguards: SignupSafeguards;
  /** Null until a trial offer authority is bound. */
  openSchool: Pick<SignupSchoolHandoff, 'open'> | null;
}
export interface SignupSchoolBindings {
  strategy: Pick<SupabaseStrategy, 'validateProviderAccessToken'>;
  offers: SignupTrialOffers | null;
  terms: SignupTrialTermsSource;
  /** The approved price list shown before the school exists (P8-61). */
  prices?: Pick<ApprovedPriceReader, 'find'>;
}
/** Private practice capture; the continuation never reaches an HTTP reply. */
export function signupContinuationDelivery(
  mailbox: Pick<SignupPracticeMailbox, 'initiate'>,
  admission: { assertPractice(): void },
): SignupDeliveryPort {
  return {
    deliver: async (input) => {
      admission.assertPractice();
      await mailbox.initiate(
        {
          to: input.mailbox,
          from: 'signup@practice.test',
          subject: 'Continue your BrightPath sign-up',
          html: `<p>${input.continuation}</p>`,
          text: input.continuation,
        },
        randomUUID(),
      );
    },
  };
}
function signupSchoolProvider(
  env: Readonly<Record<string, string | undefined>>,
) {
  const transport = providerInternalTransport(env);
  const origin = env.SUPABASE_URL ?? '';
  const key = env.SUPABASE_ANON_KEY ?? '';
  const exchange = new BffProviderExchange(
    origin,
    key,
    PROVIDER_TIMEOUT_MS,
    transport,
  );
  const revoker = new NativeOnlineProviderRevoker(origin, key, transport);
  return {
    password: exchange.password.bind(exchange),
    revoke: revoker.revoke.bind(revoker),
  };
}
/** Configuration-off reads no keys or provider settings; release still refuses with the flag on. */
export function createSignupPersonBffRuntime(
  db: Pick<PrismaService, '$queryRaw' | '$transaction'>,
  boot: ReleaseAuthorityBootSource,
  bff: Pick<BffWebSessionRuntime, 'policy'> | null,
  environment: () => Readonly<Record<string, string | undefined>> = () =>
    process.env,
  school?: SignupSchoolBindings,
): SignupPersonBffRuntime | null {
  const env = environment();
  if (env.SELF_SIGNUP_ENABLED !== 'true' || !bff) return null;
  const admission = new SignupPracticeAdmission(boot, environment);
  try {
    admission.assertPractice();
  } catch {
    return null;
  }
  const config = loadBffConfig(env);
  if (!config.keys || !config.lifetime) return null;
  const material = env.SELF_SIGNUP_HASH_KEY;
  if (
    !material ||
    Buffer.from(material, 'base64url').length < 32 ||
    !env.SELF_SIGNUP_POLICY_VERSION ||
    !env.SIGNUP_SAFEGUARD_POLICY_VERSION
  )
    return null;
  const crypto = new BffSessionCrypto(
    config.keys.activeKeyId,
    resolveBffKeyVersions(config, env),
  );
  const registrations = new SignupStore(
    new SignupPrismaDatabase(db),
    env.SELF_SIGNUP_POLICY_VERSION,
  );
  const mailbox = new SignupPracticeMailbox(environment);
  const person = new SelfSignupService({
    store: registrations,
    environment,
    crypto: new SignupCrypto(Buffer.from(material, 'base64url')),
    provider: new SignupAdminProvider(
      env.SUPABASE_URL ?? '',
      env.SUPABASE_SERVICE_ROLE_KEY ?? '',
      providerInternalTransport(env),
    ),
    mail: {
      send: async (source, code) => {
        admission.assertPractice();
        await mailbox.initiate(
          {
            to: source.email,
            from: 'signup@practice.test',
            ...signupPersonMessage(code, source.expiresAt),
          },
          source.challengeId,
        );
      },
    },
  });
  const sessions = new SignupPreSchoolStore(
    db,
    crypto,
    env.SELF_SIGNUP_POLICY_VERSION,
    config.lifetime.absoluteSeconds,
  );
  const safeguards = createSignupSafeguards({
    db,
    digestKey: Buffer.from(material, 'base64url'),
    policyVersion: env.SIGNUP_SAFEGUARD_POLICY_VERSION,
    admission,
    delivery: signupContinuationDelivery(mailbox, admission),
  });
  const offers = school?.offers;
  return {
    service: new SignupPersonBffService(
      sessions,
      person,
      registrations,
      safeguards,
      school?.prices ?? null,
    ),
    safeguards,
    bff,
    admission,
    mailbox,
    openSchool:
      school && offers
        ? new SignupSchoolHandoff(
            db,
            sessions,
            crypto,
            signupSchoolProvider(env),
            school.strategy,
            schoolSignupTrial(
              (connection) => ({
                verifiedOwner: signupVerifiedOwner(connection),
                policy: offers(connection),
              }),
              admission,
              { now: () => new Date() },
            ),
            admission,
            {
              idleMs: config.lifetime.idleSeconds * 1000,
              absoluteMs: config.lifetime.absoluteSeconds * 1000,
            },
            async (country) => (await school.terms.read(db, country)) !== null,
            safeguards,
          )
        : null,
  };
}
