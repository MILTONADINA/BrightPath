import { Logger } from '@nestjs/common';
import {
  SYSTEM_EMAIL_ENV,
  loadSystemEmailPolicy,
  systemEmailCeilingEnv,
  systemEmailDeniedLogLine,
} from './system-email-config.helper';
import { SystemEmailIssuanceStore } from './system-email-issuance.store';
import {
  SYSTEM_EMAIL_PURPOSES,
  type SystemEmailTransaction,
} from './system-email-issuance.types';
import { wireSystemEmailBoundary } from './system-email-wiring.helper';
import { boundaryFixture } from './system-email-boundary.spec-helper';

/** LOCAL STAGING shape (deploy/selfhost/staging/gen-staging-bff-env.sh). */
function localEnv(): Record<string, string | undefined> {
  return {
    NODE_ENV: 'development',
    SYSTEM_EMAIL_ENABLED: 'true',
    SYSTEM_EMAIL_NAMESPACE: 'bp-staging',
    SYSTEM_EMAIL_PROVIDER_ACCOUNT: 'mailpit-local',
    SYSTEM_EMAIL_SENDER: 'noreply@bp-staging.localhost',
    SYSTEM_EMAIL_APPROVED_ORIGINS: 'https://portal.example.test',
    SYSTEM_EMAIL_TEMPLATE_VERSIONS: 'identity-v1',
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

/** The boundary exactly as email.module.ts builds it: configuration re-read per send. */
function boundaryOver(
  env: Readonly<Record<string, string | undefined>>,
  f: ReturnType<typeof boundaryFixture>,
) {
  const initiate = jest.fn((): Promise<unknown> =>
    Promise.resolve({ reference: 'sink-reference' }),
  );
  const auditDenied = jest.fn((): Promise<void> => Promise.resolve());
  const { boundary } = wireSystemEmailBoundary({
    store: {
      reserve: f.reserve,
      casToIndeterminate: f.cas,
      recordProviderReference: f.reference,
      auditDenied: (denial) => auditDenied(denial),
    },
    registry: f.registry,
    env: () => env,
    provider: { initiate },
  });
  return { boundary, initiate, auditDenied };
}

const REQUIRED_VARIABLES = [
  SYSTEM_EMAIL_ENV.namespace,
  SYSTEM_EMAIL_ENV.providerAccount,
  SYSTEM_EMAIL_ENV.sender,
  SYSTEM_EMAIL_ENV.approvedOrigins,
  SYSTEM_EMAIL_ENV.templateVersions,
  SYSTEM_EMAIL_ENV.maxPayloadBytes,
  SYSTEM_EMAIL_ENV.fingerprintKey,
  SYSTEM_EMAIL_ENV.issuanceWindowSeconds,
  ...SYSTEM_EMAIL_PURPOSES.map(systemEmailCeilingEnv),
];

describe('System email configuration', () => {
  it('denies with no environment at all and makes zero provider calls', async () => {
    const f = boundaryFixture();
    const { boundary, initiate } = boundaryOver({}, f);
    await expect(boundary.send(f.context)).rejects.toMatchObject({
      code: 'RELEASE.OPERATION.DISABLED',
    });
    expect(initiate).not.toHaveBeenCalled();
    expect(f.reserve).not.toHaveBeenCalled();

    const outcome = loadSystemEmailPolicy(
      {},
      { provider: { initiate: jest.fn() }, auditDenied: jest.fn() },
    );
    expect(outcome.policy).toBeUndefined();
    expect(outcome.deniedVariables).toEqual([SYSTEM_EMAIL_ENV.enabled]);
  });

  it('denies when the switch is present but not exactly true', () => {
    for (const enabled of ['', '1', 'TRUE', 'yes', ' true']) {
      const outcome = loadSystemEmailPolicy(
        { ...localEnv(), SYSTEM_EMAIL_ENABLED: enabled },
        { provider: { initiate: jest.fn() }, auditDenied: jest.fn() },
      );
      expect(outcome.policy).toBeUndefined();
      expect(outcome.deniedVariables).toEqual([SYSTEM_EMAIL_ENV.enabled]);
    }
  });

  it.each(REQUIRED_VARIABLES)(
    'denies a partial environment missing %s, naming only that variable',
    async (name) => {
      const env = localEnv();
      delete env[name];
      const f = boundaryFixture();
      const { boundary, initiate } = boundaryOver(env, f);
      await expect(boundary.send(f.context)).resolves.toMatchObject({
        success: false,
      });
      expect(initiate).not.toHaveBeenCalled();
      expect(f.reserve).not.toHaveBeenCalled();
      const outcome = loadSystemEmailPolicy(env, {
        provider: { initiate: jest.fn() },
        auditDenied: jest.fn(),
      });
      expect(outcome.policy).toBeUndefined();
      expect(outcome.deniedVariables).toEqual([name]);
    },
  );

  it.each<[string, string]>([
    [SYSTEM_EMAIL_ENV.sender, 'BrightPath <noreply@bp-staging.localhost>'],
    [SYSTEM_EMAIL_ENV.sender, 'a@example.test,b@example.test'],
    [SYSTEM_EMAIL_ENV.sender, 'noreply@localhost'],
    [SYSTEM_EMAIL_ENV.approvedOrigins, 'http://portal.example.test'],
    [SYSTEM_EMAIL_ENV.approvedOrigins, 'https://portal.example.test/redirect'],
    [SYSTEM_EMAIL_ENV.approvedOrigins, 'https://user:pass@portal.example.test'],
    [SYSTEM_EMAIL_ENV.approvedOrigins, 'https://a.test,'],
    [SYSTEM_EMAIL_ENV.templateVersions, 'identity v1'],
    [SYSTEM_EMAIL_ENV.maxPayloadBytes, '0'],
    [SYSTEM_EMAIL_ENV.maxPayloadBytes, '-1'],
    [SYSTEM_EMAIL_ENV.maxPayloadBytes, '1.5'],
    [SYSTEM_EMAIL_ENV.maxPayloadBytes, ''],
    [SYSTEM_EMAIL_ENV.issuanceWindowSeconds, '0'],
    [SYSTEM_EMAIL_ENV.issuanceWindowSeconds, 'forever'],
    [SYSTEM_EMAIL_ENV.fingerprintKey, 'short'],
    [SYSTEM_EMAIL_ENV.fingerprintKey, 'x'.repeat(42)],
    [systemEmailCeilingEnv('PASSWORD_RECOVERY_LINK'), '0'],
    [systemEmailCeilingEnv('PASSWORD_RECOVERY_LINK'), '1.5'],
    [systemEmailCeilingEnv('ONBOARDING_VERIFICATION_CODE'), '-5'],
    [systemEmailCeilingEnv('SIGNUP_RESUME_LINK'), ''],
  ])(
    'denies an invalid %s=%j with zero provider calls',
    async (name, value) => {
      const env = { ...localEnv(), [name]: value };
      const f = boundaryFixture();
      const { boundary, initiate } = boundaryOver(env, f);
      await expect(boundary.send(f.context)).resolves.toMatchObject({
        success: false,
      });
      expect(initiate).not.toHaveBeenCalled();
      const outcome = loadSystemEmailPolicy(env, {
        provider: { initiate: jest.fn() },
        auditDenied: jest.fn(),
      });
      expect(outcome.policy).toBeUndefined();
      expect(outcome.deniedVariables).toEqual([name]);
    },
  );

  it('denies every value in a release-restricted runtime', () => {
    for (const restricted of [
      { NODE_ENV: 'production' },
      { NODE_ENV: '' },
      { VERCEL: '1' },
      { VERCEL_ENV: 'preview' },
    ]) {
      const outcome = loadSystemEmailPolicy(
        { ...localEnv(), ...restricted },
        { provider: { initiate: jest.fn() }, auditDenied: jest.fn() },
      );
      expect(outcome.policy).toBeUndefined();
      expect(outcome.deniedVariables).toEqual([SYSTEM_EMAIL_ENV.enabled]);
    }
  });

  it('admits a full environment and carries every admitted value into the policy', () => {
    const outcome = loadSystemEmailPolicy(localEnv(), {
      provider: { initiate: jest.fn() },
      auditDenied: jest.fn(),
    });
    expect(outcome.deniedVariables).toEqual([]);
    expect(outcome.policy).toMatchObject({
      enabled: true,
      namespace: 'bp-staging',
      providerAccount: 'mailpit-local',
      sender: 'noreply@bp-staging.localhost',
      maxPayloadBytes: 8192,
      approvedOrigins: ['https://portal.example.test'],
      templateVersions: ['identity-v1'],
      issuanceLimits: {
        windowSeconds: 3600,
        perPurpose: {
          PASSWORD_RECOVERY_LINK: 5,
          ACCOUNT_SETUP_LINK: 5,
          SIGNUP_RESUME_LINK: 5,
          SIGNUP_VERIFICATION_CODE: 5,
          ONBOARDING_VERIFICATION_CODE: 5,
        },
      },
    });
    expect(outcome.policy?.fingerprintKey).toHaveLength(32);
  });

  it('sends once under a full environment, then the kill switch denies the next send', async () => {
    const env = localEnv();
    const f = boundaryFixture();
    const { boundary, initiate } = boundaryOver(env, f);
    await expect(boundary.send(f.context)).resolves.toMatchObject({
      success: true,
      messageId: 'sink-reference',
    });
    expect(initiate).toHaveBeenCalledTimes(1);

    // Flip the switch exactly as an operator would; the closure re-reads it.
    env.SYSTEM_EMAIL_ENABLED = 'false';
    await expect(boundary.send(f.context)).resolves.toMatchObject({
      success: false,
    });
    expect(initiate).toHaveBeenCalledTimes(1);
    expect(f.reserve).toHaveBeenCalledTimes(1);
  });

  it('logs one redacted line naming only the failed variables', () => {
    const env = {
      ...localEnv(),
      SYSTEM_EMAIL_SENDER: 'a@example.test,b@x.example.test',
    };
    const key = env[SYSTEM_EMAIL_ENV.fingerprintKey] ?? '';
    const outcome = loadSystemEmailPolicy(env, {
      provider: { initiate: jest.fn() },
      auditDenied: jest.fn(),
    });
    const line = systemEmailDeniedLogLine(outcome.deniedVariables);
    expect(line).toContain(SYSTEM_EMAIL_ENV.sender);
    expect(line).not.toContain('a@example.test');
    expect(line).not.toContain('https://portal.example.test');
    expect(line).not.toContain(key);
    expect(line).not.toContain('bp-staging');
    expect(line.split('\n')).toHaveLength(1);
  });
});

describe('System email denial audit', () => {
  it('audits a resolver denial through the configured policy with zero provider calls', async () => {
    const f = boundaryFixture();
    f.change({ admitted: false });
    const { boundary, initiate, auditDenied } = boundaryOver(localEnv(), f);
    await expect(boundary.send(f.context)).resolves.toMatchObject({
      success: false,
    });
    expect(initiate).not.toHaveBeenCalled();
    expect(auditDenied).toHaveBeenCalledWith({
      purpose: f.context.purpose,
      reason: 'ADMISSION_UNAVAILABLE',
    });
  });

  it('records a redacted denial row without a mailbox, URL or payload', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const audit = jest.fn().mockResolvedValue({ id: 'audit' });
    const tx = {
      system_email_audit: { create: audit },
    } as SystemEmailTransaction;
    try {
      const store = new SystemEmailIssuanceStore({
        $transaction: (work) => work(tx),
      });
      await store.auditDenied({
        purpose: 'PASSWORD_RECOVERY_LINK',
        reason: 'BUDGET_EXCEEDED',
        recipientKey: 'd'.repeat(64),
      });
      expect(warn).toHaveBeenCalledTimes(1);
      const line = String(warn.mock.calls[0]?.[0]);
      expect(line).toContain('PASSWORD_RECOVERY_LINK');
      expect(line).toContain('BUDGET_EXCEEDED');
      expect(line).not.toMatch(/@/);
      expect(line).not.toMatch(/https?:/);
      expect(audit).toHaveBeenCalledWith({
        data: expect.objectContaining({
          event: 'DENIED',
          reason_code: 'BUDGET_EXCEEDED',
          recipient_key: 'd'.repeat(64),
          issuance_id: null,
          effect_id: null,
        }),
      });
      expect(JSON.stringify(audit.mock.calls)).not.toMatch(/@|https?:/);
    } finally {
      warn.mockRestore();
    }
  });

  it('never echoes a raw recipient presented as a keyed identifier', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const audit = jest.fn().mockResolvedValue({ id: 'audit' });
    const tx = {
      system_email_audit: { create: audit },
    } as SystemEmailTransaction;
    try {
      const store = new SystemEmailIssuanceStore({
        $transaction: (work) => work(tx),
      });
      await store.auditDenied({
        purpose: 'PASSWORD_RECOVERY_LINK',
        reason: 'BUDGET_EXCEEDED',
        recipientKey: 'person@example.test',
      });
      const line = String(warn.mock.calls[0]?.[0]);
      expect(line).toContain('PASSWORD_RECOVERY_LINK');
      expect(line).not.toContain('person@example.test');
      expect(audit.mock.calls[0]?.[0].data).toMatchObject({
        reason_code: 'INVALID_CONTEXT',
        recipient_key: null,
      });
      expect(JSON.stringify(audit.mock.calls)).not.toContain(
        'person@example.test',
      );
    } finally {
      warn.mockRestore();
    }
  });
});
