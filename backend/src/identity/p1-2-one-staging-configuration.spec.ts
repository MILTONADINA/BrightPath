import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { EmailCeremonyLinkMailer } from '../auth/web-ceremonies/ceremony-link-mailer.helper';
import { ApiReplayEffectBoundaryService } from '../common/api-replay/api-replay-effect-boundary.service';
import { resetPurposeKeysForTest } from '../common/purpose-keys.helper';
import {
  NoApiReplayHeadroom,
  NoSignedReleaseProfile,
} from '../common/api-replay/api-replay-effect.ports';
import { EmailSenderService } from '../communication/email/email-sender.service';
import { smtpSinkConfig } from '../communication/email/email-smtp-sink.helper';
import { PasswordRecoveryLinkResolver } from '../communication/email/system-email/resolvers/password-recovery-link.resolver';
import { SystemEmailLinkCustody } from '../communication/email/system-email/system-email-link-custody.helper';
import {
  SystemEmailSinkProvider,
  type SystemEmailSinkTransport,
} from '../communication/email/system-email/system-email-provider.adapter';
import { SystemEmailResolverRegistry } from '../communication/email/system-email/system-email-resolver.registry';
import { wireSystemEmailBoundary } from '../communication/email/system-email/system-email-wiring.helper';
import { invitationDeliveryBinding } from './invitation-capture-delivery.adapter';
import { invitationSetupDeliveryBinding } from './invitation-setup-link-delivery.adapter';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.MAIL_FROM = 'sender@example.test';

/**
 * Roadmap P1 #2: the invitation-acceptance and password-recovery journeys run
 * on ONE local staging configuration (deploy/selfhost/docker-compose.staging.yml
 * plus staging/gen-staging-bff-env.sh):
 *
 *  - an invitation is a TENANT message (ESE proposal: "Invitation acceptance
 *    mail similarly retains actual tenant and inviter scope"). Its tenant
 *    effect boundary binds NoApiReplayHeadroom / NoSignedReleaseProfile, so
 *    with capture off the send is denied and issue answers 409; staging
 *    therefore reads it from the INVITATION_CAPTURE_ENABLED capture file;
 *  - a recovery link is a SYSTEM identity message (PASSWORD_RECOVERY_LINK):
 *    the system boundary admits it from the SYSTEM_EMAIL_* configuration and
 *    the sink provider delivers it to the local SMTP sink (Mailpit). It never
 *    enters the invitation capture, and capture never changes its route;
 *  - a release-restricted runtime with the very same settings refuses capture
 *    at boot, admits no system policy and has no sink.
 *
 * Values are the staging generator's (test-only, never a deployment value);
 * the fingerprint key and tokens are synthetic placeholders.
 */
const ORIGIN = 'https://bp-staging.localhost:18443';
const TENANT = '0b6c2a1e-5d4f-4c3b-9a8e-7f6d5c4b3a21';
const SCHOOL = '1c7d3b2f-6e5a-4d4c-8b9f-8a7e6d5c4b32';
const INVITER = '2d8e4c3a-7f6b-4e5d-9cab-9b8f7e6d5c43';
const INVITATION = '3e9f5d4b-8a7c-4f6e-8dbc-ac9a8f7e6d54';
const LINK = '4fa06e5c-9b8d-4a7f-9ecd-bdab9a8f7e65';
const USER = '5ab17f6d-ac9e-4b8a-8fde-cebcab9a8f76';
const EFFECT = '6bc28a7e-bdaf-4c9b-9aef-dfcdbcab9a87';
const INVITEE = 'invitee@example.org';
const INVITE_TOKEN = 'a'.repeat(64);
const RECOVERY_URL = `${ORIGIN}/auth/recovery#token=${'B'.repeat(43)}`;

function stagingEnv(captureFile: string): Record<string, string | undefined> {
  return {
    NODE_ENV: 'development',
    BFF_PORTAL_ORIGIN: ORIGIN,
    // docker-compose.staging.yml backend environment.
    MAIL_SINK_ENABLED: 'true',
    SMTP_HOST: 'mailpit',
    SMTP_PORT: '1025',
    SMTP_USER: '',
    SMTP_PASS: '',
    INVITATION_CAPTURE_ENABLED: 'true',
    INVITATION_CAPTURE_FILE: captureFile,
    // staging/gen-staging-bff-env.sh SYSTEM IDENTITY EMAIL block.
    SYSTEM_EMAIL_ENABLED: 'true',
    SYSTEM_EMAIL_NAMESPACE: 'bp-staging',
    SYSTEM_EMAIL_PROVIDER_ACCOUNT: 'local-mailpit',
    SYSTEM_EMAIL_SENDER: 'noreply@bp-staging.localhost',
    SYSTEM_EMAIL_APPROVED_ORIGINS: ORIGIN,
    SYSTEM_EMAIL_TEMPLATE_VERSIONS:
      'identity-link-v1,signup-resume-link-v1,signup-verification-code-v1,onboarding-verification-code-v1',
    SYSTEM_EMAIL_MAX_PAYLOAD_BYTES: '8192',
    SYSTEM_EMAIL_FINGERPRINT_KEY: Buffer.alloc(32, 7).toString('base64url'),
    SYSTEM_EMAIL_ISSUANCE_WINDOW_SECONDS: '3600',
    SYSTEM_EMAIL_MAX_PASSWORD_RECOVERY_LINK: '5',
    SYSTEM_EMAIL_MAX_ACCOUNT_SETUP_LINK: '5',
    SYSTEM_EMAIL_MAX_SIGNUP_RESUME_LINK: '5',
    SYSTEM_EMAIL_MAX_SIGNUP_VERIFICATION_CODE: '5',
    SYSTEM_EMAIL_MAX_ONBOARDING_VERIFICATION_CODE: '5',
  };
}

const invitationArgs = {
  tenantId: TENANT,
  organizationId: SCHOOL,
  invitationId: INVITATION,
  contactEmail: INVITEE,
  token: INVITE_TOKEN,
  expiresAt: new Date(Date.now() + 3_600_000),
};

/** The tenant invitation mail exactly as IdentityModule composes it, over the module's fail-closed effect ports. */
function tenantInvitationMail(env: Record<string, string | undefined>) {
  const providerInitiate = jest.fn(() => Promise.resolve({ reference: 'r' }));
  const effects = new ApiReplayEffectBoundaryService(
    {} as never,
    { initiate: providerInitiate, status: () => Promise.resolve('UNKNOWN') },
    new NoApiReplayHeadroom(),
    new NoSignedReleaseProfile(),
  );
  const prisma = {
    $transaction: (fn: (tx: unknown) => Promise<unknown>) => fn({}),
    api_replay_external_effects: { findFirst: jest.fn() },
    identity_invitations: {
      findFirst: jest.fn(() =>
        Promise.resolve({
          id: INVITATION,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          issued_by: INVITER,
          version: 1,
        }),
      ),
    },
    schools: {
      findFirst: jest.fn(() => Promise.resolve({ organization_id: SCHOOL })),
    },
  };
  const sender = new EmailSenderService(prisma as never, effects);
  const sendEmail = jest.spyOn(sender, 'sendEmail');
  const setup = invitationSetupDeliveryBinding(sender, prisma as never, env);
  return { setup, sendEmail, providerInitiate };
}

/** The recovery link mail exactly as AuthModule + EmailModule compose it, over a recording SMTP transport. */
function recoveryLinkMail(env: Record<string, string | undefined>) {
  const custody = new SystemEmailLinkCustody();
  const registry = new SystemEmailResolverRegistry();
  registry.register(
    'PASSWORD_RECOVERY_LINK',
    new PasswordRecoveryLinkResolver({
      db: {
        bff_ceremony_links: {
          findUnique: () =>
            Promise.resolve({
              id: LINK,
              user_id: USER,
              purpose: 'RECOVERY',
              origin: ORIGIN,
              expires_at: new Date(Date.now() + 900_000),
              consumed_at: null,
              invalidated_at: null,
            }),
        },
        $queryRaw: () => Promise.resolve([{ email: INVITEE }]),
      } as never,
      custody,
    }),
  );
  const transport = jest.fn<
    ReturnType<SystemEmailSinkTransport>,
    Parameters<SystemEmailSinkTransport>
  >((_config, _message, key) =>
    Promise.resolve({ messageId: `<${key}@brightpath.invalid>` }),
  );
  const { boundary, startup } = wireSystemEmailBoundary({
    store: {
      reserve: () =>
        Promise.resolve({
          id: EFFECT,
          issuance_id: LINK,
          scope_class: 'SYSTEM_IDENTITY_EMAIL',
          purpose: 'PASSWORD_RECOVERY_LINK',
          state: 'RESERVED',
          provider_reference: null,
          created_at: new Date(),
          updated_at: new Date(),
          initiated_at: null,
          reconciled_at: null,
        }),
      casToIndeterminate: () => Promise.resolve(true),
      recordProviderReference: () => Promise.resolve(),
      auditDenied: () => Promise.resolve(),
    },
    registry,
    env: () => env,
    provider: new SystemEmailSinkProvider(() => env, transport),
  });
  const sender = new EmailSenderService({} as never, undefined, boundary);
  const mailer = new EmailCeremonyLinkMailer(sender, custody);
  return { mailer, transport, startup };
}

describe('P1 #2: both mailed-link journeys on one local staging configuration', () => {
  let dir: string;
  let captureFile: string;
  const saved = { ...process.env };
  beforeEach(async () => {
    // The invitation lookup digests token and contact with the purpose key.
    process.env.ENCRYPTION_KEY = 'p1-2-staging-test-key-only';
    resetPurposeKeysForTest();
    dir = await mkdtemp(join(process.cwd(), 'p1-2-staging-'));
    captureFile = join(dir, 'bp-invitations.jsonl');
  });
  afterEach(async () => {
    jest.restoreAllMocks();
    process.env = { ...saved };
    resetPurposeKeysForTest();
    await rm(dir, { recursive: true, force: true });
  });

  it('captures the invitation link and never mails it while capture is on', async () => {
    const env = stagingEnv(captureFile);
    const { setup, sendEmail } = tenantInvitationMail(env);
    const binding = invitationDeliveryBinding(env, setup);

    await expect(binding.deliver(invitationArgs)).resolves.toBe('sent');

    const rows = (await readFile(captureFile, 'utf8'))
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      invitation_id: INVITATION,
      tenant_id: TENANT,
      token: INVITE_TOKEN,
    });
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('with capture off the tenant invitation mail is denied for want of provider headroom, so issue answers 409', async () => {
    const env = { ...stagingEnv(captureFile), INVITATION_CAPTURE_ENABLED: '' };
    const { setup, sendEmail, providerInitiate } = tenantInvitationMail(env);
    const binding = invitationDeliveryBinding(env, setup);

    await expect(binding.deliver(invitationArgs)).resolves.toBe('failed');

    expect(sendEmail).toHaveBeenCalledTimes(1);
    await expect(sendEmail.mock.results[0].value).resolves.toEqual({
      success: false,
      error: 'EMAIL_EFFECT_DENIED',
    });
    expect(providerInitiate).not.toHaveBeenCalled();
    await expect(readFile(captureFile, 'utf8')).rejects.toThrow();
  });

  it('delivers the recovery link to the local SMTP sink through the system boundary, outside the capture', async () => {
    const env = stagingEnv(captureFile);
    invitationDeliveryBinding(env, tenantInvitationMail(env).setup);
    const { mailer, transport, startup } = recoveryLinkMail(env);
    expect(startup.deniedVariables).toEqual([]);

    await mailer.sendLink({
      to: INVITEE,
      purpose: 'RECOVERY',
      url: RECOVERY_URL,
      issuanceId: LINK,
    });

    expect(transport).toHaveBeenCalledTimes(1);
    const [config, message, key] = transport.mock.calls[0];
    expect(config).toEqual({ host: 'mailpit', port: 1025, secure: false });
    expect(message.to).toBe(INVITEE);
    expect(message.from).toBe('noreply@bp-staging.localhost');
    expect(message.subject).toMatch(/password/i);
    expect(message.text).toContain(RECOVERY_URL);
    expect(key).toBe(EFFECT);
    await expect(readFile(captureFile, 'utf8')).rejects.toThrow();
  });

  it.each([
    { NODE_ENV: 'production' },
    { NODE_ENV: 'development', VERCEL: '1' },
  ])(
    'a release-restricted runtime with the same settings refuses capture, admits no system policy and has no sink %j',
    async (restricted) => {
      const env = { ...stagingEnv(captureFile), ...restricted };
      expect(() => invitationDeliveryBinding(env)).toThrow(
        'Invitation capture is forbidden in a release-restricted runtime',
      );
      expect(smtpSinkConfig(env)).toBeNull();
      const { mailer, transport, startup } = recoveryLinkMail(env);
      expect(startup.policy).toBeUndefined();
      await expect(
        mailer.sendLink({
          to: INVITEE,
          purpose: 'RECOVERY',
          url: RECOVERY_URL,
          issuanceId: LINK,
        }),
      ).rejects.toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
      expect(transport).not.toHaveBeenCalled();
    },
  );
});
