import { wireSystemEmailBoundary } from './system-email-wiring.helper';
import { boundaryFixture } from './system-email-boundary.spec-helper';

/** The staging-shape environment (deploy/selfhost/staging/gen-staging-bff-env.sh). */
function admittedEnv(): Record<string, string | undefined> {
  return {
    NODE_ENV: 'development',
    SYSTEM_EMAIL_ENABLED: 'true',
    SYSTEM_EMAIL_NAMESPACE: 'bp-staging',
    SYSTEM_EMAIL_PROVIDER_ACCOUNT: 'mailpit-local',
    SYSTEM_EMAIL_SENDER: 'noreply@bp-staging.localhost',
    SYSTEM_EMAIL_APPROVED_ORIGINS: 'https://portal.example.test',
    SYSTEM_EMAIL_TEMPLATE_VERSIONS: 'identity-v1',
    SYSTEM_EMAIL_MAX_PAYLOAD_BYTES: '8192',
    SYSTEM_EMAIL_FINGERPRINT_KEY: Buffer.alloc(32, 9).toString('base64url'),
    SYSTEM_EMAIL_ISSUANCE_WINDOW_SECONDS: '3600',
    SYSTEM_EMAIL_MAX_PASSWORD_RECOVERY_LINK: '5',
    SYSTEM_EMAIL_MAX_ACCOUNT_SETUP_LINK: '5',
    SYSTEM_EMAIL_MAX_SIGNUP_RESUME_LINK: '5',
    SYSTEM_EMAIL_MAX_SIGNUP_VERIFICATION_CODE: '5',
    SYSTEM_EMAIL_MAX_ONBOARDING_VERIFICATION_CODE: '5',
  };
}

function fixtureOver(env: Record<string, string | undefined>) {
  const f = boundaryFixture();
  const auditDenied = jest.fn((): Promise<void> => Promise.resolve());
  const wiring = wireSystemEmailBoundary({
    store: {
      reserve: f.reserve,
      casToIndeterminate: f.cas,
      recordProviderReference: f.reference,
      auditDenied,
    },
    registry: f.registry,
    env: () => env,
    provider: { initiate: f.initiate },
  });
  return { f, wiring, auditDenied };
}

describe('System email boundary wiring', () => {
  it('builds the sink provider by default and reports the boot configuration', () => {
    const f = boundaryFixture();
    const sinkEnv = { NODE_ENV: 'development', MAIL_SINK_ENABLED: 'false' };
    const wiring = wireSystemEmailBoundary({
      store: {
        reserve: f.reserve,
        casToIndeterminate: f.cas,
        recordProviderReference: f.reference,
        auditDenied: jest.fn(),
      },
      registry: f.registry,
      env: () => sinkEnv,
    });
    expect(wiring.startup.policy).toBeUndefined();
    expect(wiring.startup.deniedVariables).toEqual(['SYSTEM_EMAIL_ENABLED']);
    expect(wiring.boundary).toBeDefined();
  });

  it('reports the admitted configuration at boot', () => {
    const { wiring } = fixtureOver(admittedEnv());
    expect(wiring.startup.policy).toMatchObject({ enabled: true });
    expect(wiring.startup.deniedVariables).toEqual([]);
  });

  it('keeps one provider instance, so reservation and recheck agree and one send initiates once', async () => {
    const { f, wiring } = fixtureOver(admittedEnv());
    // A provider rebuilt per configuration read fails the identity recheck.
    await expect(wiring.boundary.send(f.context)).resolves.toMatchObject({
      success: true,
    });
    expect(f.initiate).toHaveBeenCalledTimes(1);
    expect(f.events).toEqual([
      'resolve',
      'reserve',
      'resolve',
      'cas',
      'provider',
      'reference',
    ]);
  });

  it('denies the next send after the kill switch flips, without a new provider call', async () => {
    const env = admittedEnv();
    const { f, wiring } = fixtureOver(env);
    await wiring.boundary.send(f.context);
    expect(f.initiate).toHaveBeenCalledTimes(1);
    env.SYSTEM_EMAIL_ENABLED = 'false';
    await expect(wiring.boundary.send(f.context)).resolves.toMatchObject({
      success: false,
    });
    expect(f.initiate).toHaveBeenCalledTimes(1);
  });

  it('routes a pre-initiation denial to the store denial audit', async () => {
    const { f, wiring, auditDenied } = fixtureOver(admittedEnv());
    f.change({ admitted: false });
    await expect(wiring.boundary.send(f.context)).resolves.toMatchObject({
      success: false,
    });
    expect(f.reserve).not.toHaveBeenCalled();
    expect(f.initiate).not.toHaveBeenCalled();
    expect(auditDenied).toHaveBeenCalledWith({
      purpose: 'PASSWORD_RECOVERY_LINK',
      reason: 'ADMISSION_UNAVAILABLE',
    });
  });
});
