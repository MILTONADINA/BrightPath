import { SelfSignupService } from './signup.service';
import { SignupCrypto } from './signup-crypto.helper';
import { assertSignupPractice } from './signup-practice.helper';
import {
  address,
  challengeId,
  email,
  input,
  otherId,
  registration,
  registrationId,
  signupFixture,
  subjectId,
} from './signup.spec-helper';

describe('practice person registration and registration-bound confirmation', () => {
  it('reserves before provider creation and sends only the bound durable challenge', async () => {
    const f = signupFixture();
    jest.spyOn(f.crypto, 'code').mockReturnValue('123456');
    const answer = await f.service.register(
      { ...input(), email: ` ${email.toUpperCase()} ` },
      address,
    );
    expect(Object.keys(answer).sort()).toEqual(['accepted', 'challenge_id']);
    expect(answer.accepted).toBe(true);
    expect(f.store.reserve).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(String),
      email,
      expect.stringMatching(/^[a-f0-9]{64}$/),
    );
    expect(f.store.reserve.mock.invocationCallOrder[0]).toBeLessThan(
      f.provider.create.mock.invocationCallOrder[0],
    );
    expect(f.provider.create).toHaveBeenCalledWith({
      id: subjectId,
      email,
      password: input().password,
    });
    expect(f.store.issue).toHaveBeenCalledWith(
      registrationId,
      answer.challenge_id,
      f.crypto.proof(answer.challenge_id, '123456'),
    );
    expect(f.mail.send).toHaveBeenCalledWith(
      {
        challengeId: answer.challenge_id,
        email,
        expiresAt: f.row.code_expires_at,
      },
      '123456',
    );
    expect(f.store.complete).not.toHaveBeenCalled();
    expect(f.provider.confirm).not.toHaveBeenCalled();
  });

  it.each(['phone', 'social'])(
    'keeps %s registration explicitly refused',
    async (method) => {
      const f = signupFixture();
      await expect(
        f.service.register({ ...input(), method }, address),
      ).rejects.toThrow('SELF_SIGNUP_METHOD_DISABLED');
      expect(f.store.reserve).not.toHaveBeenCalled();
      expect(f.provider.create).not.toHaveBeenCalled();
    },
  );

  it.each(['short', 'x'.repeat(1025)])(
    'enforces the canonical password policy before provider effects',
    async (password) => {
      const f = signupFixture();
      await expect(
        f.service.register({ ...input(), password }, address),
      ).rejects.toThrow('AUTH.PASSWORD.POLICY_REJECTED');
      expect(f.provider.create).not.toHaveBeenCalled();
    },
  );

  it.each(['bad', `${'a'.repeat(321)}@example.test`])(
    'refuses invalid mailbox input',
    async (mailbox) => {
      const f = signupFixture();
      await expect(f.service.resend(mailbox, address)).rejects.toThrow(
        'SELF_SIGNUP_INPUT_INVALID',
      );
    },
  );

  it('answers duplicate, absent, indeterminate and failed delivery with fresh opaque correlations', async () => {
    const f = signupFixture();
    f.store.reserve.mockResolvedValueOnce(null);
    const duplicate = await f.service.register(input(), address);
    f.store.readEmail.mockResolvedValueOnce(null);
    const missing = await f.service.resend(email, address);
    f.mail.send.mockRejectedValueOnce(new Error('local transport unavailable'));
    const unavailable = await f.service.register(input(), address);
    expect(
      [duplicate, missing, unavailable].every((answer) => answer.accepted),
    ).toBe(true);
    expect(
      new Set([
        duplicate.challenge_id,
        missing.challenge_id,
        unavailable.challenge_id,
      ]).size,
    ).toBe(3);
    expect(f.provider.create).toHaveBeenCalledTimes(1);
    expect(f.store.complete).not.toHaveBeenCalled();
  });

  it('reconciles creation response loss only by the reserved subject and never rewrites a password on resend', async () => {
    const f = signupFixture();
    f.provider.create.mockRejectedValueOnce(new Error('response lost'));
    await f.service.register(input(), address);
    await f.service.resend(email, address);
    expect(f.provider.read).toHaveBeenNthCalledWith(1, subjectId);
    expect(f.provider.read).toHaveBeenNthCalledWith(2, subjectId);
    expect(f.provider.create).toHaveBeenCalledTimes(1);
    expect(f.mail.send).toHaveBeenCalledTimes(2);
  });

  it.each([
    null,
    { id: otherId, email, confirmed: false },
    { id: subjectId, email: 'other@example.test', confirmed: false },
    { id: subjectId, email, confirmed: true },
  ])(
    'never adopts a missing, foreign or already confirmed provider subject',
    async (subject) => {
      const f = signupFixture();
      f.provider.read.mockResolvedValue(subject);
      await f.service.register(input(), address);
      expect(f.store.issue).not.toHaveBeenCalled();
      expect(f.mail.send).not.toHaveBeenCalled();
    },
  );

  it('resend observes durable cooldown/expiry and never reissues a consumed proof', async () => {
    const f = signupFixture();
    f.store.issue.mockResolvedValueOnce(null);
    await f.service.resend(email, address);
    f.store.readEmail.mockResolvedValueOnce(
      registration({ state: 'confirmed' }),
    );
    await f.service.resend(email, address);
    expect(f.store.issue).toHaveBeenCalledTimes(1);
    expect(f.mail.send).not.toHaveBeenCalled();
  });

  it('charges registration and resend from the same budget before any effect and refuses exhausted confirmation', async () => {
    const f = signupFixture();
    f.store.charge.mockResolvedValue(false);
    await expect(f.service.register(input(), address)).rejects.toThrow(
      'SELF_SIGNUP_TRY_LATER',
    );
    await expect(f.service.resend(email, address)).rejects.toThrow(
      'SELF_SIGNUP_TRY_LATER',
    );
    await expect(
      f.service.confirm(challengeId, '123456', address),
    ).rejects.toThrow('SELF_SIGNUP_TRY_LATER');
    expect(f.store.charge.mock.calls.map((call) => call[0])).toEqual([
      'register',
      'register',
      'confirm',
    ]);
    expect(f.store.reserve).not.toHaveBeenCalled();
    expect(f.store.claim).not.toHaveBeenCalled();
    expect(f.provider.confirm).not.toHaveBeenCalled();
  });

  it.each([
    ['bad-id', '123456'],
    [challengeId, 'bad-code'],
  ])('refuses malformed proof without provider work', async (id, code) => {
    const f = signupFixture();
    await expect(f.service.confirm(id, code, address)).rejects.toThrow(
      'SELF_SIGNUP_PROOF_INVALID',
    );
    expect(f.store.claim).not.toHaveBeenCalled();
  });

  it('refuses missing, expired, exhausted or replayed proof before provider confirmation', async () => {
    const f = signupFixture();
    f.store.readChallenge.mockResolvedValue(null);
    f.store.claim.mockResolvedValue(null);
    await expect(
      f.service.confirm(challengeId, '123456', address),
    ).rejects.toThrow('SELF_SIGNUP_PROOF_INVALID');
    expect(f.store.charge).toHaveBeenCalledWith(
      'confirm',
      expect.objectContaining({
        mailbox: f.crypto.budget('mailbox', challengeId),
      }),
      expect.any(String),
    );
    expect(f.provider.confirm).not.toHaveBeenCalled();
  });

  it('consumes the proof before confirming only its reserved provider identity; readback proves response loss', async () => {
    const f = signupFixture();
    f.provider.confirm.mockRejectedValueOnce(new Error('response lost'));
    f.provider.read.mockResolvedValue({ ...f.subject, confirmed: true });
    await expect(
      f.service.confirm(challengeId, '123456', address),
    ).resolves.toEqual({ confirmed: true });
    expect(f.store.claim).toHaveBeenCalledWith(
      challengeId,
      f.crypto.proof(challengeId, '123456'),
    );
    expect(f.store.claim.mock.invocationCallOrder[0]).toBeLessThan(
      f.provider.confirm.mock.invocationCallOrder[0],
    );
    expect(f.provider.confirm).toHaveBeenCalledWith(subjectId);
    expect(f.store.complete).toHaveBeenCalledWith(registrationId, subjectId);
  });

  it('retains an indeterminate confirmation for the internal reconciliation port, not public proof replay', async () => {
    const f = signupFixture();
    await expect(
      f.service.confirm(challengeId, '123456', address),
    ).rejects.toThrow('SELF_SIGNUP_CONFIRMATION_PENDING');
    expect(f.store.complete).not.toHaveBeenCalled();
    f.provider.read.mockResolvedValue({ ...f.subject, confirmed: true });
    await expect(f.service.reconcile(registrationId)).resolves.toBe(true);
    expect(f.provider.confirm).toHaveBeenCalledTimes(1);
  });

  it.each([
    null,
    { id: otherId, email, confirmed: false },
    { id: subjectId, email: 'changed@example.test', confirmed: false },
  ])(
    'rechecks the reserved mailbox before any provider-confirmation effect',
    async (subject) => {
      const f = signupFixture();
      f.provider.read.mockResolvedValue(subject);
      await expect(
        f.service.confirm(challengeId, '123456', address),
      ).rejects.toThrow('SELF_SIGNUP_CONFIRMATION_PENDING');
      expect(f.provider.confirm).not.toHaveBeenCalled();
      expect(f.store.complete).not.toHaveBeenCalled();
    },
  );

  it.each([
    null,
    { id: otherId, email, confirmed: true },
    { id: subjectId, email: 'other@example.test', confirmed: true },
    { id: subjectId, email, confirmed: false },
  ])(
    'reconciliation refuses mismatched or unconfirmed subjects',
    async (subject) => {
      const f = signupFixture();
      f.provider.read.mockResolvedValue(subject);
      await expect(f.service.reconcile(registrationId)).resolves.toBe(false);
      expect(f.store.complete).not.toHaveBeenCalled();
    },
  );

  it.each([null, registration({ state: 'pending' })])(
    'reconciliation requires the consumed confirming state',
    async (row) => {
      const f = signupFixture();
      f.store.read.mockResolvedValue(row);
      await expect(f.service.reconcile(registrationId)).resolves.toBe(false);
      expect(f.provider.read).not.toHaveBeenCalled();
    },
  );

  it('applies an opaque-response timing floor without exposing internal failures', async () => {
    const f = signupFixture();
    f.deps.floorMs = 15;
    f.store.reserve.mockRejectedValueOnce(new Error('store unavailable'));
    const started = performance.now();
    await expect(
      new SelfSignupService(f.deps).register(input(), address),
    ).resolves.toMatchObject({ accepted: true });
    expect(performance.now() - started).toBeGreaterThanOrEqual(10);
  });

  it.each([
    {},
    { NODE_ENV: 'production' },
    { NODE_ENV: 'test', VERCEL: '1' },
    { NODE_ENV: 'development', VERCEL_ENV: 'preview' },
  ])('fails closed outside explicit local practice', async (environment) => {
    const f = signupFixture();
    f.environment.mockReturnValue(environment);
    await expect(f.service.register(input(), address)).rejects.toThrow(
      'RELEASE.OPERATION.DISABLED',
    );
    await expect(
      f.service.confirm(challengeId, '123456', address),
    ).rejects.toThrow('RELEASE.OPERATION.DISABLED');
    await expect(f.service.resend(email, address)).rejects.toThrow(
      'RELEASE.OPERATION.DISABLED',
    );
    await expect(f.service.reconcile(registrationId)).rejects.toThrow(
      'RELEASE.OPERATION.DISABLED',
    );
    expect(f.store.charge).not.toHaveBeenCalled();
  });

  it('keyed proof is challenge-bound; address normalization matches the existing abuse tracker', () => {
    const crypto = new SignupCrypto(Buffer.alloc(32, 7));
    expect(crypto.proof(challengeId, '123456')).not.toBe(
      crypto.proof(otherId, '123456'),
    );
    expect(crypto.budget('address', '::ffff:192.0.2.1')).toBe(
      crypto.budget('address', address),
    );
    expect(crypto.budget('address', '2001:db8::1')).toBe(
      crypto.budget('address', '2001:0db8:0:0::2'),
    );
    expect(() => crypto.budget('address', '')).toThrow(
      'SELF_SIGNUP_ADDRESS_UNAVAILABLE',
    );
    expect(() => new SignupCrypto(Buffer.alloc(1))).toThrow(
      'SELF_SIGNUP_KEY_UNAVAILABLE',
    );
    expect(crypto.code()).toMatch(/^\d{6}$/);
    expect(() =>
      assertSignupPractice({ NODE_ENV: 'development' }),
    ).not.toThrow();
  });
});
