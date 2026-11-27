import { DomainException } from '../../../../common/errors/domain.exception';
import { ErrorCode } from '../../../../common/errors/error-codes';
import { SystemEmailCodeCustody } from '../system-email-code-custody.helper';
import { SignupVerificationCodeResolver } from './signup-verification-code.resolver';
import { SIGNUP_VERIFICATION_CODE_TEMPLATE_VERSION } from './signup-verification-code.template';

const CHALLENGE = '11111111-1111-4111-8111-111111111111';
const PORTAL = 'https://portal.example.test';
const CODE = '123456';
const CONTEXT = {
  kind: 'system' as const,
  purpose: 'SIGNUP_VERIFICATION_CODE' as const,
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
    identifier: 'email-verify:jane@example.com',
    verified: false,
    expires_at: new Date(Date.now() + 10 * 60 * 1000),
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
  const resolver = new SignupVerificationCodeResolver({
    db: { verification_codes: { findFirst } },
    custody: options.custody ?? heldCustody(),
    redirects: { assertRedirectAllowed },
    portalBaseUrl: () => options.portal ?? PORTAL,
  });
  return { resolver, findFirst, assertRedirectAllowed };
}

describe('SignupVerificationCodeResolver', () => {
  it('resolves a live challenge to its stored mailbox and the held code', async () => {
    const { resolver } = fixture();

    const resolution = await resolver.resolve(CONTEXT);

    expect(resolution).toMatchObject({
      purpose: 'SIGNUP_VERIFICATION_CODE',
      issuanceId: CHALLENGE,
      sourceId: CHALLENGE,
      generation: 0,
      admitted: true,
      recipient: 'jane@example.com',
      origin: PORTAL,
      templateVersion: SIGNUP_VERIFICATION_CODE_TEMPLATE_VERSION,
      subject: 'Your BrightPath verification code',
    });
    expect(resolution?.html).toContain(CODE);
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

  it('refuses a row from another purpose namespace', async () => {
    const { resolver } = fixture({
      row: sourceRow({
        identifier:
          'onboarding-otp:11111111-1111-4111-8111-111111111111:jane@example.com',
      }),
    });

    await expect(resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses a row whose stored mailbox is not exactly one address', async () => {
    for (const identifier of [
      'email-verify:jane@example.com,victim@evil.test',
      'email-verify:',
      'email-verify:not-a-mailbox',
      'email-verify:Jane@Example.com',
    ]) {
      const { resolver } = fixture({ row: sourceRow({ identifier }) });
      await expect(resolver.resolve(CONTEXT)).resolves.toBeNull();
    }
  });

  it('refuses a row the datastore returned under another id', async () => {
    const { resolver } = fixture({
      row: sourceRow({ id: '22222222-2222-4222-8222-222222222222' }),
    });

    await expect(resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses another purpose without reading this purpose source', async () => {
    const { resolver, findFirst } = fixture();

    await expect(
      resolver.resolve({ ...CONTEXT, purpose: 'ONBOARDING_VERIFICATION_CODE' }),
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
    const { resolver } = fixture({ portal: 'http://portal.example.test' });

    await expect(resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses when the source read fails', async () => {
    const findFirst = jest.fn(async () => {
      throw new Error('db down');
    });
    const resolver = new SignupVerificationCodeResolver({
      db: { verification_codes: { findFirst } },
      custody: heldCustody(),
      redirects: { assertRedirectAllowed: jest.fn(async (t: string) => t) },
      portalBaseUrl: () => PORTAL,
    });

    await expect(resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('propagates an allowlist failure that is not the redirect refusal', async () => {
    const { resolver } = fixture({
      assertRedirectAllowed: jest.fn(async () => {
        throw new Error('allowlist store unavailable');
      }),
    });

    await expect(resolver.resolve(CONTEXT)).rejects.toThrow(
      'allowlist store unavailable',
    );
  });
});
