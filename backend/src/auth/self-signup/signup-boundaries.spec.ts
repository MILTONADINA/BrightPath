import { SignupAdminProvider } from './signup-provider.helper';
import { SignupSystemMail } from './signup-mail.helper';
import { SignupPracticeMailbox } from './signup-practice-mailbox.helper';
import { SystemEmailCodeCustody } from '../../communication/email/system-email/system-email-code-custody.helper';
import { SignupPersonConfirmationResolver } from '../../communication/email/system-email/resolvers/signup-person-confirmation.resolver';
import {
  SIGNUP_PERSON_TEMPLATE_VERSION,
  signupPersonMessage,
} from '../../communication/email/system-email/resolvers/signup-person-confirmation.template';
import { SystemEmailBoundaryService } from '../../communication/email/system-email/system-email-boundary.service';
import { SystemEmailResolverRegistry } from '../../communication/email/system-email/system-email-resolver.registry';
import { boundaryFixture } from '../../communication/email/system-email/system-email-boundary.spec-helper';
import {
  challengeId,
  email,
  otherId,
  registration,
  subjectId,
  testPassword,
} from './signup.spec-helper';

const origin = 'https://portal.example.test';
const environment = () => ({ NODE_ENV: 'test' });
const adminMaterial = () => ['test', 'key', '1'].join('-');
const response = (value: object, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json' },
  });
const subject = { id: subjectId, email, email_confirmed_at: null };

describe('backend-only provider transport', () => {
  it('sends the exact reserved UUID/password with email_confirm=false and no provider mail', async () => {
    const transport = jest.fn().mockResolvedValue(response(subject));
    const provider = new SignupAdminProvider(
      origin,
      adminMaterial(),
      transport,
    );
    await provider.create({ id: subjectId, email, password: testPassword() });
    const [url, init] = transport.mock.calls[0];
    expect(url).toBe(`${origin}/auth/v1/admin/users`);
    expect(init).toMatchObject({
      method: 'POST',
      redirect: 'error',
      credentials: 'omit',
      cache: 'no-store',
    });
    expect(JSON.parse(init.body)).toEqual({
      id: subjectId,
      email,
      password: testPassword(),
      email_confirm: false,
    });
    expect(init.headers).toEqual({
      apikey: adminMaterial(),
      Authorization: `Bearer ${adminMaterial()}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    });
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it('reads and confirms only the reserved subject; a missing subject remains absent', async () => {
    const transport = jest
      .fn()
      .mockResolvedValueOnce(response(subject))
      .mockResolvedValueOnce(
        response({ ...subject, email_confirmed_at: '2026-12-22T12:00:00Z' }),
      )
      .mockResolvedValueOnce(response({}))
      .mockResolvedValueOnce(response({}, 404));
    const provider = new SignupAdminProvider(
      origin,
      adminMaterial(),
      transport,
    );
    await expect(provider.read(subjectId)).resolves.toEqual({
      id: subjectId,
      email,
      confirmed: false,
    });
    await expect(provider.read(subjectId)).resolves.toEqual({
      id: subjectId,
      email,
      confirmed: true,
    });
    await provider.confirm(subjectId);
    expect(JSON.parse(transport.mock.calls[2][1].body)).toEqual({
      email_confirm: true,
    });
    await expect(provider.read(subjectId)).resolves.toBeNull();
    expect(
      transport.mock.calls.every(
        ([url]) => url === `${origin}/auth/v1/admin/users/${subjectId}`,
      ),
    ).toBe(true);
  });

  it.each([
    { ...subject, id: otherId },
    { ...subject, email: 'other@example.test' },
    { ...subject, email_confirmed_at: '2026-12-22T12:00:00Z' },
  ])('rejects mismatched creation receipts', async (receipt) => {
    const provider = new SignupAdminProvider(
      origin,
      adminMaterial(),
      jest.fn().mockResolvedValue(response(receipt)),
    );
    await expect(
      provider.create({ id: subjectId, email, password: testPassword() }),
    ).rejects.toThrow('SELF_SIGNUP_PROVIDER_UNAVAILABLE');
  });

  it.each([
    { ...subject, id: otherId },
    { ...subject, email: false },
    { ...subject, email: 'bad' },
  ])('rejects mismatched provider reads', async (receipt) => {
    const provider = new SignupAdminProvider(
      origin,
      adminMaterial(),
      jest.fn().mockResolvedValue(response(receipt)),
    );
    await expect(provider.read(subjectId)).rejects.toThrow(
      'SELF_SIGNUP_PROVIDER_UNAVAILABLE',
    );
  });

  it('refuses invalid config, invalid identities, non-2xx and transport errors generically', async () => {
    const transport = jest
      .fn()
      .mockRejectedValue(new Error('transport failed'));
    expect(
      () =>
        new SignupAdminProvider(
          'http://example.test',
          adminMaterial(),
          transport,
        ),
    ).toThrow();
    expect(
      () =>
        new SignupAdminProvider(`${origin}/path`, adminMaterial(), transport),
    ).toThrow();
    expect(() => new SignupAdminProvider(origin, '', transport)).toThrow();
    const provider = new SignupAdminProvider(
      origin,
      adminMaterial(),
      transport,
    );
    await expect(
      provider.create({ id: 'bad', email, password: testPassword() }),
    ).rejects.toThrow('SELF_SIGNUP_PROVIDER_UNAVAILABLE');
    await expect(
      provider.create({
        id: subjectId,
        email: 'bad',
        password: testPassword(),
      }),
    ).rejects.toThrow('SELF_SIGNUP_PROVIDER_UNAVAILABLE');
    await expect(provider.read('bad')).rejects.toThrow(
      'SELF_SIGNUP_PROVIDER_UNAVAILABLE',
    );
    expect(transport).not.toHaveBeenCalled();
    await expect(provider.confirm(subjectId)).rejects.toThrow(
      'SELF_SIGNUP_PROVIDER_UNAVAILABLE',
    );
    transport.mockResolvedValueOnce(response({}, 500));
    await expect(provider.confirm(subjectId)).rejects.toThrow(
      'SELF_SIGNUP_PROVIDER_UNAVAILABLE',
    );
  });

  it('bounds provider calls and refuses an aborted response', async () => {
    jest.useFakeTimers();
    try {
      const transport = jest.fn(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10_001));
        return response(subject);
      });
      const provider = new SignupAdminProvider(
        origin,
        adminMaterial(),
        transport,
      );
      const observed = provider
        .read(subjectId)
        .catch((error: Error) => error.message);
      await jest.advanceTimersByTimeAsync(10_002);
      await expect(observed).resolves.toBe('SELF_SIGNUP_PROVIDER_UNAVAILABLE');
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('existing system-email path with an isolated local receiver', () => {
  it('transports exact purpose/source/envelope through reservation and CAS, then drops custody', async () => {
    const custody = new SystemEmailCodeCustody();
    const source = registration();
    const delivery = jest.fn().mockResolvedValue(source);
    const resolver = new SignupPersonConfirmationResolver(
      { delivery },
      custody,
      origin,
      environment,
    );
    const registry = new SystemEmailResolverRegistry();
    registry.register('SIGNUP_VERIFICATION_CODE', resolver);
    const f = boundaryFixture('SIGNUP_VERIFICATION_CODE');
    const mailbox = new SignupPracticeMailbox(environment);
    f.configure({
      provider: mailbox,
      templateVersions: [SIGNUP_PERSON_TEMPLATE_VERSION],
    });
    const boundary = new SystemEmailBoundaryService(
      {
        reserve: f.reserve,
        casToIndeterminate: f.cas,
        recordProviderReference: f.reference,
      },
      registry,
      f.policy,
    );
    const sendEmail = jest.fn((options, context) =>
      boundary.send(context, options),
    );
    const mail = new SignupSystemMail({ sendEmail }, custody);
    const outOfBand = {
      challengeId,
      email,
      expiresAt: source.code_expires_at!,
    };
    await mail.send(outOfBand, '123456');
    expect(sendEmail).toHaveBeenCalledWith(
      { to: email, ...signupPersonMessage('123456', outOfBand.expiresAt) },
      {
        kind: 'system',
        purpose: 'SIGNUP_VERIFICATION_CODE',
        issuanceId: challengeId,
      },
    );
    expect(f.reserve).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceId: challengeId,
        purpose: 'SIGNUP_VERIFICATION_CODE',
        generation: 0,
      }),
    );
    expect(f.cas).toHaveBeenCalledTimes(1);
    expect(mailbox.take(email)).toEqual({
      to: email,
      from: 'identity@brightpath.test',
      ...signupPersonMessage('123456', outOfBand.expiresAt),
    });
    expect(custody.take(challengeId)).toBeNull();
    expect(mailbox.take(email)).toBeNull();
    await expect(
      boundary.send({
        kind: 'system',
        purpose: 'SIGNUP_VERIFICATION_CODE',
        issuanceId: challengeId,
      }),
    ).resolves.toMatchObject({ success: false });
    expect(f.cas).toHaveBeenCalledTimes(1);
    expect(delivery).toHaveBeenCalledTimes(2);
  });

  it('loses code custody on failure/restart and refuses unknown, swapped or consumed sources', async () => {
    const custody = new SystemEmailCodeCustody();
    const delivery = jest.fn().mockResolvedValue(null);
    const resolver = new SignupPersonConfirmationResolver(
      { delivery },
      custody,
      origin,
      environment,
    );
    const context = {
      kind: 'system',
      purpose: 'SIGNUP_VERIFICATION_CODE',
      issuanceId: challengeId,
    } as const;
    await expect(resolver.resolve(context)).resolves.toBeNull();
    custody.hold(challengeId, '123456');
    await expect(
      resolver.resolve({ ...context, purpose: 'SIGNUP_RESUME_LINK' }),
    ).resolves.toBeNull();
    await expect(resolver.resolve(context)).resolves.toBeNull();
    delivery.mockResolvedValueOnce(registration({ challenge_id: otherId }));
    await expect(resolver.resolve(context)).resolves.toBeNull();
    delivery.mockResolvedValueOnce(registration({ state: 'confirming' }));
    await expect(resolver.resolve(context)).resolves.toBeNull();
    delivery.mockResolvedValueOnce(registration({ code_expires_at: null }));
    await expect(resolver.resolve(context)).resolves.toBeNull();
    expect(
      () =>
        new SignupPersonConfirmationResolver(
          { delivery },
          custody,
          'http://example.test',
          environment,
        ),
    ).toThrow('SELF_SIGNUP_ORIGIN_INVALID');
    const failed = new SignupSystemMail(
      { sendEmail: jest.fn().mockResolvedValue({ success: false }) },
      custody,
    );
    await expect(
      failed.send({ challengeId, email, expiresAt: new Date() }, '123456'),
    ).rejects.toThrow('SELF_SIGNUP_DELIVERY_UNAVAILABLE');
    expect(custody.take(challengeId)).toBeNull();
    expect(() => signupPersonMessage('bad', new Date())).toThrow(
      'SELF_SIGNUP_CODE_INVALID',
    );
  });

  it('captures only reserved .test recipients, caps local storage and rejects production, including after construction', async () => {
    let env = { NODE_ENV: 'test' };
    const mailbox = new SignupPracticeMailbox(() => env);
    const envelope = {
      to: email,
      from: 'identity@brightpath.test',
      subject: 'Confirm',
      html: 'local',
      text: 'local',
    };
    await expect(
      mailbox.initiate({ ...envelope, to: 'real@example.com' }, challengeId),
    ).rejects.toThrow('SELF_SIGNUP_PRACTICE_RECIPIENT_DENIED');
    for (let i = 0; i < 64; i += 1)
      await mailbox.initiate(envelope, `effect-${i}`);
    await expect(mailbox.initiate(envelope, 'overflow')).rejects.toThrow(
      'SELF_SIGNUP_PRACTICE_RECIPIENT_DENIED',
    );
    env = { NODE_ENV: 'production' };
    expect(() => mailbox.take(email)).toThrow('RELEASE.OPERATION.DISABLED');
    expect(() => mailbox.initiate(envelope, challengeId)).toThrow(
      'RELEASE.OPERATION.DISABLED',
    );
    expect(() => new SignupPracticeMailbox(() => env)).toThrow(
      'RELEASE.OPERATION.DISABLED',
    );
  });
});
