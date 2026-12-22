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
  /** Null until a trial offer authority is bound. */
  openSchool: Pick<SignupSchoolHandoff, 'open'> | null;
}
export interface SignupSchoolBindings {
  strategy: Pick<SupabaseStrategy, 'validateProviderAccessToken'>;
  offers: SignupTrialOffers | null;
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
    !env.SELF_SIGNUP_POLICY_VERSION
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
  const offers = school?.offers;
  return {
    service: new SignupPersonBffService(sessions, person, registrations),
    bff,
    admission,
    mailbox,
    openSchool:
      school && offers
        ? new SignupSchoolHandoff(
            db,
            sessions,
            crypto,
            new BffProviderExchange(
              env.SUPABASE_URL ?? '',
              env.SUPABASE_ANON_KEY ?? '',
              PROVIDER_TIMEOUT_MS,
              providerInternalTransport(env),
            ),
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
          )
        : null,
  };
}
