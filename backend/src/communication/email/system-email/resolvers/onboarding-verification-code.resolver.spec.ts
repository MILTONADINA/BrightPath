import { DomainException } from '../../../../common/errors/domain.exception';
import { ErrorCode } from '../../../../common/errors/error-codes';
import { SystemEmailCodeCustody } from '../system-email-code-custody.helper';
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

interface Row {
  id: string;
  identifier: string;
  verified: boolean | null;
  expires_at: Date;
}

function sourceRow(over: Partial<Row> = {}): Row {
  return {
    id: CHALLENGE,
    identifier: `onboarding-otp:${ACCOUNT}:parent@example.com`,
    verified: false,
    expires_at: new Date(Date.now() + 15 * 60 * 1000),
    ...over,
  };
}

function heldCustody(code: string | null = CODE): SystemEmailCodeCustody {
  const custody = new SystemEmailCodeCustody();
  if (code !== null) custody.hold(CHALLENGE, code);
  return custody;
}

function fixture(
  options: {
    row?: Row | null;
    custody?: SystemEmailCodeCustody;
    portal?: string;
    assertRedirectAllowed?: jest.Mock;
  } = {},
) {
  const row = options.row === undefined ? sourceRow() : options.row;
  const findFirst = jest.fn(async () => row);
  const assertRedirectAllowed =
    options.assertRedirectAllowed ?? jest.fn(async (target: string) => target);
  const resolver = new OnboardingVerificationCodeResolver({
    db: { verification_codes: { findFirst } },
    custody: options.custody ?? heldCustody(),
    redirects: { assertRedirectAllowed },
    portalBaseUrl: () => options.portal ?? PORTAL,
  });
  return { resolver, findFirst, assertRedirectAllowed };
}

describe('OnboardingVerificationCodeResolver', () => {
  it('resolves a live challenge to the account mailbox and the held code', async () => {
    const { resolver } = fixture();

    const resolution = await resolver.resolve(CONTEXT);

    expect(resolution).toMatchObject({
      purpose: 'ONBOARDING_VERIFICATION_CODE',
      issuanceId: CHALLENGE,
      sourceId: CHALLENGE,
      generation: 0,
      admitted: true,
      recipient: 'parent@example.com',
      origin: PORTAL,
      templateVersion: ONBOARDING_VERIFICATION_CODE_TEMPLATE_VERSION,
      subject: 'Your Verification Code',
    });
    expect(resolution?.html).toContain(`<strong>${CODE}</strong>`);
    expect(resolution?.text).toContain(CODE);
  });

  it('scopes the source read to the issued challenge id', async () => {
    const { resolver, findFirst } = fixture();

    await resolver.resolve(CONTEXT);

    expect(findFirst).toHaveBeenCalledWith({
      where: { id: CHALLENGE },
      select: {
        id: true,
        identifier: true,
        verified: true,
        expires_at: true,
      },
    });
  });

  it('refuses a lost secret without reading the source', async () => {
    const { resolver, findFirst } = fixture({ custody: heldCustody(null) });

    await expect(resolver.resolve(CONTEXT)).resolves.toBeNull();
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('refuses a consumed challenge the datastore returned', async () => {
    const { resolver } = fixture({ row: sourceRow({ verified: true }) });

    await expect(resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses an expired challenge the datastore returned', async () => {
    const { resolver } = fixture({
      row: sourceRow({ expires_at: new Date(Date.now() - 1000) }),
    });

    await expect(resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses a row bound to another purpose namespace', async () => {
    const { resolver } = fixture({
      row: sourceRow({ identifier: 'email-verify:parent@example.com' }),
    });

    await expect(resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses a row whose account segment or mailbox is malformed', async () => {
    for (const identifier of [
      'onboarding-otp:not-a-uuid:parent@example.com',
      'onboarding-otp:11111111-1111-4111-8111-111111111111:',
      'onboarding-otp:11111111-1111-4111-8111-111111111111:not-a-mailbox',
      'onboarding-otp:11111111-1111-4111-8111-111111111111:Parent@Example.com',
      'onboarding-otp:11111111-1111-4111-8111-111111111111:parent@example.com,victim@evil.test',
      'onboarding-otp',
    ]) {
      const { resolver } = fixture({ row: sourceRow({ identifier }) });
      await expect(resolver.resolve(CONTEXT)).resolves.toBeNull();
    }
  });

  it('refuses a row the datastore returned under another id', async () => {
    const { resolver } = fixture({
      row: sourceRow({ id: '33333333-3333-4333-8333-333333333333' }),
    });

    await expect(resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses another purpose without reading this purpose source', async () => {
    const { resolver, findFirst } = fixture();

    await expect(
      resolver.resolve({ ...CONTEXT, purpose: 'SIGNUP_VERIFICATION_CODE' }),
    ).resolves.toBeNull();
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('refuses a portal target the redirect allowlist does not admit', async () => {
    const { resolver } = fixture({
      assertRedirectAllowed: jest.fn(async () => {
        throw new DomainException(
          ErrorCode.SECURITY_REDIRECT_NOT_ALLOWED,
          'The return address is not allowed',
        );
      }),
    });

    await expect(resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses a portal origin that is not HTTPS', async () => {
    const { resolver } = fixture({
      portal: 'http://portal.example.test',
    });

    await expect(resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses when the source read fails', async () => {
    const findFirst = jest.fn(async () => {
      throw new Error('db down');
    });
    const resolver = new OnboardingVerificationCodeResolver({
      db: { verification_codes: { findFirst } },
      custody: heldCustody(),
      redirects: { assertRedirectAllowed: jest.fn(async (t: string) => t) },
      portalBaseUrl: () => PORTAL,
    });

    await expect(resolver.resolve(CONTEXT)).resolves.toBeNull();
  });
});
