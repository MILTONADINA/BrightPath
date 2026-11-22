import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { RedirectAllowlistService } from '../../../../common/security-content/redirect-allowlist.service';
import { PrismaService } from '../../../../prisma/prisma.service';
import { SystemEmailBoundaryService } from '../system-email-boundary.service';
import type { SystemEmailPolicy } from '../system-email-boundary.types';
import { SystemEmailCodeCustody } from '../system-email-code-custody.helper';
import { SystemEmailResolverRegistry } from '../system-email-resolver.registry';
import { SYSTEM_EMAIL_CLASS } from '../system-email-issuance.types';
import { ONBOARDING_VERIFICATION_CODE_PROVIDERS } from './onboarding-verification-code.provider';
import { OnboardingVerificationCodeResolver } from './onboarding-verification-code.resolver';
import { ONBOARDING_VERIFICATION_CODE_TEMPLATE_VERSION } from './onboarding-verification-code.template';

const CHALLENGE = '11111111-1111-4111-8111-111111111111';
const ACCOUNT = '22222222-2222-4222-8222-222222222222';
const PORTAL = 'https://portal.example.test';
const CODE = '654321';
const CONTEXT = {
  kind: 'system' as const,
  purpose: 'ONBOARDING_VERIFICATION_CODE' as const,
  issuanceId: CHALLENGE,
};

function liveRow(over: Record<string, unknown> = {}) {
  return {
    id: CHALLENGE,
    identifier: `onboarding-otp:${ACCOUNT}:parent@example.com`,
    verified: false,
    expires_at: new Date(Date.now() + 15 * 60 * 1000),
    ...over,
  };
}

async function wiring(row: Record<string, unknown> | null, holdCode = true) {
  const findFirst = jest.fn(async () => row);
  const custody = new SystemEmailCodeCustody();
  if (holdCode) custody.hold(CHALLENGE, CODE);
  const module = await Test.createTestingModule({
    providers: [
      SystemEmailResolverRegistry,
      ...ONBOARDING_VERIFICATION_CODE_PROVIDERS,
      // The caller and the resolver share exactly one in-process holder.
      { provide: SystemEmailCodeCustody, useValue: custody },
      {
        provide: PrismaService,
        useValue: { verification_codes: { findFirst } },
      },
      {
        provide: RedirectAllowlistService,
        useValue: { assertRedirectAllowed: jest.fn(async (t: string) => t) },
      },
      { provide: ConfigService, useValue: { get: jest.fn(() => PORTAL) } },
    ],
  }).compile();
  await module.init();
  const registry = module.get(SystemEmailResolverRegistry);
  const resolver = module.get(OnboardingVerificationCodeResolver);
  const initiate = jest.fn(async () => ({ reference: 'provider-ref' }));
  const auditDenied = jest.fn(async () => undefined);
  const reserve = jest.fn(async () => ({
    id: '33333333-3333-4333-8333-333333333333',
    scope_class: SYSTEM_EMAIL_CLASS,
    purpose: 'ONBOARDING_VERIFICATION_CODE',
    issuance_id: CHALLENGE,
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
  };
  const policy: SystemEmailPolicy = {
    enabled: true,
    namespace: 'test-deployment',
    providerAccount: 'test-account',
    sender: 'identity@brightpath.test',
    maxPayloadBytes: 8192,
    approvedOrigins: [PORTAL],
    templateVersions: [ONBOARDING_VERIFICATION_CODE_TEMPLATE_VERSION],
    fingerprintKey: Buffer.alloc(32, 1),
    provider: { initiate },
    auditDenied,
  };
  const boundary = new SystemEmailBoundaryService(
    store,
    registry,
    () => policy,
  );
  return { module, registry, resolver, custody, boundary, store, initiate };
}

describe('ONBOARDING_VERIFICATION_CODE resolver wiring', () => {
  it('registers on module init and is reachable from the registry', async () => {
    const f = await wiring(liveRow());

    expect(f.registry.get('ONBOARDING_VERIFICATION_CODE')).toBe(f.resolver);
    await expect(f.resolver.resolve(CONTEXT)).resolves.toMatchObject({
      recipient: 'parent@example.com',
      origin: PORTAL,
      generation: 0,
    });
  });

  it('initiates exactly one email carrying the held code once a policy exists', async () => {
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
        to: 'parent@example.com',
        from: 'identity@brightpath.test',
        subject: 'Your Verification Code',
        html: expect.stringContaining(`<strong>${CODE}</strong>`),
        text: expect.stringContaining(CODE),
      },
      '33333333-3333-4333-8333-333333333333',
    );
  });

  it('makes zero provider calls and reserves nothing when the code was never held', async () => {
    const f = await wiring(liveRow(), false);

    await expect(
      f.boundary.send(CONTEXT, {
        to: 'parent@example.com',
        subject: 'Your Verification Code',
        html: '',
        text: '',
      }),
    ).resolves.toMatchObject({
      success: false,
      error: 'EMAIL_EFFECT_DENIED',
    });
    expect(f.initiate).not.toHaveBeenCalled();
    expect(f.store.reserve).not.toHaveBeenCalled();
  });

  it('makes zero provider calls for a challenge bound to no account', async () => {
    const f = await wiring(
      liveRow({ identifier: 'onboarding-otp:not-a-uuid:x@y.test' }),
    );

    await expect(
      f.boundary.send(CONTEXT, {
        to: 'parent@example.com',
        subject: 'Your Verification Code',
        html: '',
        text: '',
      }),
    ).resolves.toMatchObject({ success: false });
    expect(f.initiate).not.toHaveBeenCalled();
    expect(f.store.reserve).not.toHaveBeenCalled();
  });
});
