import { DomainException } from '../../../../common/errors/domain.exception';
import { ErrorCode } from '../../../../common/errors/error-codes';
import {
  SignupResumeLinkResolver,
  type SignupResumeSourceRow,
} from './signup-resume-link.resolver';
import { SIGNUP_RESUME_LINK_TEMPLATE_VERSION } from './signup-resume-link.template';
import { signupResumeGeneration } from './signup-resume-generation.helper';

const ISSUANCE_ID = '11111111-1111-4111-8111-111111111111';
const PORTAL = 'https://portal.example.test';
const CONTEXT = {
  kind: 'system' as const,
  purpose: 'SIGNUP_RESUME_LINK' as const,
  issuanceId: ISSUANCE_ID,
};

function sourceRow(
  over: Partial<SignupResumeSourceRow> = {},
): SignupResumeSourceRow {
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

function fixture(
  options: {
    row?: SignupResumeSourceRow | null;
    portal?: string;
    assertRedirectAllowed?: jest.Mock;
  } = {},
) {
  const row = options.row === undefined ? sourceRow() : options.row;
  const findFirst = jest.fn(async () => row);
  const assertRedirectAllowed =
    options.assertRedirectAllowed ?? jest.fn(async (target: string) => target);
  const resolver = new SignupResumeLinkResolver(
    { signup_intents: { findFirst } },
    { assertRedirectAllowed },
    () => options.portal ?? PORTAL,
  );
  return { resolver, findFirst, assertRedirectAllowed, row };
}

describe('SignupResumeLinkResolver', () => {
  it('resolves a live pending intent to its stored mailbox and admitted portal link', async () => {
    const { resolver, row } = fixture();

    const resolution = await resolver.resolve(CONTEXT);

    expect(resolution).toMatchObject({
      purpose: 'SIGNUP_RESUME_LINK',
      issuanceId: ISSUANCE_ID,
      sourceId: ISSUANCE_ID,
      generation: signupResumeGeneration(new Date('2026-11-22T04:00:00Z')),
      admitted: true,
      recipient: 'jane@example.com',
      origin: PORTAL,
      templateVersion: SIGNUP_RESUME_LINK_TEMPLATE_VERSION,
      subject: 'Resume your BrightPath signup',
      expiresAt: row.expires_at,
    });
    expect(resolution?.html).toContain(
      'https://portal.example.test/resume-signup?token=resume-token-abc',
    );
    expect(resolution?.html).toContain('email=jane%40example.com');
    expect(resolution?.text).toContain('Resume your signup: https://');
  });

  it('derives the generation from the row resend stamp, not a constant', async () => {
    const stamp = new Date('2026-11-22T04:00:07Z');
    const { resolver } = fixture({ row: sourceRow({ updated_at: stamp }) });

    const resolution = await resolver.resolve(CONTEXT);

    expect(resolution?.generation).toBe(Math.floor(stamp.getTime() / 1000));
    expect(resolution?.generation).toBeGreaterThan(0);
  });

  it('reuses one generation for one stamp and advances for a newer stamp', async () => {
    const stamp = new Date('2026-11-22T04:00:07Z');
    const { resolver, findFirst } = fixture({
      row: sourceRow({ updated_at: stamp }),
    });

    const transportRetry = await resolver.resolve(CONTEXT);
    const retriedAgain = await resolver.resolve(CONTEXT);
    expect(retriedAgain?.generation).toBe(transportRetry?.generation);

    // An explicit resend stamped the row again: a new budgeted generation.
    findFirst.mockResolvedValue(
      sourceRow({ updated_at: new Date(stamp.getTime() + 1000) }),
    );
    const resent = await resolver.resolve(CONTEXT);
    expect(resent?.generation).toBe((transportRetry?.generation ?? 0) + 1);
  });

  it('refuses a row whose resend stamp cannot be an issuance generation', async () => {
    const { resolver } = fixture({
      row: sourceRow({ updated_at: new Date(Number.NaN) }),
    });

    await expect(resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('scopes the source read to a live pending intent of the issued id', async () => {
    const { resolver, findFirst } = fixture();

    await resolver.resolve(CONTEXT);

    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: ISSUANCE_ID,
        status: 'pending',
        OR: [{ expires_at: null }, { expires_at: { gt: expect.any(Date) } }],
      },
    });
  });

  it('refuses a missing source row without asking the allowlist', async () => {
    const { resolver, assertRedirectAllowed } = fixture({ row: null });

    await expect(resolver.resolve(CONTEXT)).resolves.toBeNull();
    expect(assertRedirectAllowed).not.toHaveBeenCalled();
  });

  it('refuses an expired intent the datastore returned', async () => {
    const { resolver } = fixture({
      row: sourceRow({ expires_at: new Date(Date.now() - 1000) }),
    });

    await expect(resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses a consumed intent the datastore returned', async () => {
    const { resolver } = fixture({ row: sourceRow({ status: 'confirmed' }) });

    await expect(resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses a foreign mailbox stored on the row', async () => {
    const { resolver } = fixture({
      row: sourceRow({ email: 'jane@example.com,victim@evil.test' }),
    });

    await expect(resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses a row with no resume token', async () => {
    const { resolver } = fixture({ row: sourceRow({ token: '' }) });

    await expect(resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses another purpose without reading this purpose source', async () => {
    const { resolver, findFirst } = fixture();

    await expect(
      resolver.resolve({ ...CONTEXT, purpose: 'PASSWORD_RECOVERY_LINK' }),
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

  it('keeps a stored null expiry as unbounded eligibility, not an invented horizon', async () => {
    const { resolver } = fixture({ row: sourceRow({ expires_at: null }) });

    const resolution = await resolver.resolve(CONTEXT);

    expect(resolution?.expiresAt).toBeInstanceOf(Date);
    expect(resolution?.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('propagates a source or allowlist failure that is not the redirect refusal', async () => {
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
