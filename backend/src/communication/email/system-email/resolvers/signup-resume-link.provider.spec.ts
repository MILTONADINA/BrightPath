import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { RedirectAllowlistService } from '../../../../common/security-content/redirect-allowlist.service';
import { PrismaService } from '../../../../prisma/prisma.service';
import { wireSystemEmailBoundary } from '../system-email-wiring.helper';
import { SystemEmailResolverRegistry } from '../system-email-resolver.registry';
import { SYSTEM_EMAIL_CLASS } from '../system-email-issuance.types';
import { SIGNUP_RESUME_LINK_PROVIDERS } from './signup-resume-link.provider';
import { SignupResumeLinkResolver } from './signup-resume-link.resolver';
import { SIGNUP_RESUME_LINK_TEMPLATE_VERSION } from './signup-resume-link.template';

const ISSUANCE_ID = '11111111-1111-4111-8111-111111111111';
const PORTAL = 'https://portal.example.test';
const CONTEXT = {
  kind: 'system' as const,
  purpose: 'SIGNUP_RESUME_LINK' as const,
  issuanceId: ISSUANCE_ID,
};

function liveRow(over: Record<string, unknown> = {}) {
  return {
    id: ISSUANCE_ID,
    email: 'jane@example.com',
    full_name: 'Jane Doe',
    token: 'resume-token-abc',
    status: 'pending',
    expires_at: new Date(Date.now() + 60 * 60 * 1000),
    updated_at: new Date('2026-11-22T04:00:00Z'),
    ...over,
  };
}

async function wiring(row: Record<string, unknown> | null) {
  const findFirst = jest.fn(async () => row);
  const module = await Test.createTestingModule({
    providers: [
      SystemEmailResolverRegistry,
      ...SIGNUP_RESUME_LINK_PROVIDERS,
      {
        provide: PrismaService,
        useValue: { signup_intents: { findFirst } },
      },
      {
        provide: RedirectAllowlistService,
        useValue: { assertRedirectAllowed: jest.fn(async (t: string) => t) },
      },
      {
        provide: ConfigService,
        useValue: { get: jest.fn(() => PORTAL) },
      },
    ],
  }).compile();
  await module.init();
  const registry = module.get(SystemEmailResolverRegistry);
  const resolver = module.get(SignupResumeLinkResolver);
  const initiate = jest.fn(async () => ({ reference: 'provider-ref' }));
  const auditDenied = jest.fn(async () => undefined);
  const reserve = jest.fn(async () => ({
    id: '22222222-2222-4222-8222-222222222222',
    scope_class: SYSTEM_EMAIL_CLASS,
    purpose: 'SIGNUP_RESUME_LINK',
    issuance_id: ISSUANCE_ID,
    state: 'RESERVED',
    provider_reference: null,
    created_at: new Date(),
    updated_at: new Date(),
    initiated_at: null,
    reconciled_at: null,
  }));
  const store = {
    reserve,
    casToIndeterminate: jest.fn(async () => true),
    recordProviderReference: jest.fn(async () => undefined),
    auditDenied,
  };
  const env = {
    NODE_ENV: 'test',
    SYSTEM_EMAIL_ENABLED: 'true',
    SYSTEM_EMAIL_NAMESPACE: 'test-deployment',
    SYSTEM_EMAIL_PROVIDER_ACCOUNT: 'test-account',
    SYSTEM_EMAIL_SENDER: 'identity@brightpath.test',
    SYSTEM_EMAIL_MAX_PAYLOAD_BYTES: '8192',
    SYSTEM_EMAIL_APPROVED_ORIGINS: PORTAL,
    SYSTEM_EMAIL_TEMPLATE_VERSIONS: SIGNUP_RESUME_LINK_TEMPLATE_VERSION,
    SYSTEM_EMAIL_FINGERPRINT_KEY: Buffer.alloc(32, 1).toString('base64url'),
    SYSTEM_EMAIL_ISSUANCE_WINDOW_SECONDS: '3600',
    SYSTEM_EMAIL_MAX_PASSWORD_RECOVERY_LINK: '5',
    SYSTEM_EMAIL_MAX_ACCOUNT_SETUP_LINK: '5',
    SYSTEM_EMAIL_MAX_SIGNUP_RESUME_LINK: '5',
    SYSTEM_EMAIL_MAX_SIGNUP_VERIFICATION_CODE: '5',
    SYSTEM_EMAIL_MAX_ONBOARDING_VERIFICATION_CODE: '5',
  };
  const { boundary } = wireSystemEmailBoundary({
    store,
    registry,
    env: () => env,
    provider: { initiate },
  });
  return {
    module,
    registry,
    resolver,
    boundary,
    store,
    initiate,
    auditDenied,
    options: {
      to: 'jane@example.com',
      subject: 'Resume your BrightPath signup',
      html: '',
      text: '',
    },
  };
}

describe('SIGNUP_RESUME_LINK resolver wiring', () => {
  it('registers on module init and is reachable from the registry', async () => {
    const f = await wiring(liveRow());

    expect(f.registry.get('SIGNUP_RESUME_LINK')).toBe(f.resolver);
    await expect(f.resolver.resolve(CONTEXT)).resolves.toMatchObject({
      recipient: 'jane@example.com',
      origin: PORTAL,
    });
  });

  it('initiates exactly one email for a live source once a policy exists', async () => {
    const f = await wiring(liveRow());
    const resolution = await f.resolver.resolve(CONTEXT);
    const options = {
      to: resolution!.recipient,
      subject: resolution!.subject,
      html: resolution!.html,
      text: resolution!.text,
    };

    await expect(f.boundary.send(CONTEXT, options)).resolves.toMatchObject({
      success: true,
      effectState: 'INDETERMINATE',
    });
    expect(f.initiate).toHaveBeenCalledTimes(1);
    expect(f.initiate).toHaveBeenCalledWith(
      {
        to: 'jane@example.com',
        from: 'identity@brightpath.test',
        subject: 'Resume your BrightPath signup',
        html: expect.stringContaining('/resume-signup?token=resume-token-abc'),
        text: expect.stringContaining('/resume-signup?token=resume-token-abc'),
      },
      '22222222-2222-4222-8222-222222222222',
    );
  });

  it('makes zero provider calls and reserves nothing when the resolver refuses', async () => {
    const f = await wiring(liveRow({ status: 'confirmed' }));

    await expect(f.boundary.send(CONTEXT, f.options)).resolves.toMatchObject({
      success: false,
      error: 'EMAIL_EFFECT_DENIED',
    });
    expect(f.initiate).not.toHaveBeenCalled();
    expect(f.store.reserve).not.toHaveBeenCalled();
    expect(f.auditDenied).toHaveBeenCalledTimes(1);
  });
});
