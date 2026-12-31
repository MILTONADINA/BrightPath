import { createSignupRegistration } from './signup-registration.helper';
import {
  email,
  input,
  registration,
  signupFixture,
  subjectId,
  testPassword,
} from './signup.spec-helper';

describe('same-input recovery across the provider creation crash boundary', () => {
  function reservedFixture() {
    const f = signupFixture();
    const row = registration({
      state: 'creating',
      creation_digest: f.crypto.creation(subjectId, email, testPassword()),
    });
    f.store.reserve.mockResolvedValue(null);
    f.store.readEmail.mockResolvedValue(row);
    return { ...f, row };
  }

  it('retries a crash before provider creation using exactly the persisted subject and original input', async () => {
    const f = reservedFixture();
    f.provider.read.mockResolvedValue(null);
    await expect(
      createSignupRegistration(f.deps, email, testPassword()),
    ).resolves.toBe(f.row);
    expect(f.provider.read).toHaveBeenCalledWith(subjectId);
    expect(f.provider.create).toHaveBeenCalledWith({
      id: subjectId,
      email,
      password: testPassword(),
    });
  });

  it('reads back a crash after provider creation rather than recreating or changing its password', async () => {
    const f = reservedFixture();
    await expect(
      createSignupRegistration(f.deps, email, testPassword()),
    ).resolves.toBe(f.row);
    expect(f.provider.create).not.toHaveBeenCalled();
  });

  it('refuses changed-credential recovery without disclosing whether the subject exists', async () => {
    const f = reservedFixture();
    const changed = ['Different', 'only', '0002', '!'].join('-');
    await expect(
      f.service.register({ ...input(), password: changed }, '192.0.2.1'),
    ).resolves.toMatchObject({ accepted: true });
    expect(f.provider.read).not.toHaveBeenCalled();
    expect(f.provider.create).not.toHaveBeenCalled();
    expect(f.mail.send).not.toHaveBeenCalled();
  });

  it.each([
    null,
    registration({ state: 'pending' }),
    registration({ state: 'creating', creation_digest: null }),
    registration({ state: 'creating', creation_digest: 'bad' }),
  ])(
    'refuses missing, advanced or unowned historical reservations',
    async (row) => {
      const f = reservedFixture();
      f.store.readEmail.mockResolvedValue(row);
      await expect(
        createSignupRegistration(f.deps, email, testPassword()),
      ).resolves.toBeNull();
      expect(f.provider.create).not.toHaveBeenCalled();
    },
  );
});
