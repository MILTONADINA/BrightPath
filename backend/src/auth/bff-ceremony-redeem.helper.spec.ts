import { BadRequestException, HttpException } from '@nestjs/common';
import {
  GOOD_PASSWORD,
  USER_ID,
  makeCeremonyHarness,
  type CeremonyHarness,
} from '../../test/support/bff-ceremony-fixtures';
import { CEREMONY_CODES } from './bff-ceremony-errors.helper';
import {
  redeemCredentialChallenge,
  settle,
} from './bff-ceremony-redeem.helper';

const codeOf = (error: unknown): unknown =>
  (error as HttpException).getResponse &&
  ((error as HttpException).getResponse() as { code?: string }).code;

describe('INV-SEC-030 single-use link redemption', () => {
  let h: CeremonyHarness;
  const issue = async (
    purpose: 'recovery' | 'account_setup' = 'recovery',
    email = 'teacher@school.example',
  ) => {
    const token = await h.store.issue({
      purpose,
      userId: USER_ID,
      email,
      expiresAt: new Date(h.clock.now + 30 * 60_000),
      windowSeconds: 3600,
      limit: 10,
    });
    return token!;
  };
  const redeem = (
    token: string,
    password = GOOD_PASSWORD,
    purpose: 'recovery' | 'account_setup' = 'recovery',
  ) =>
    redeemCredentialChallenge(h.components, h.mail, purpose, token, password);
  const state = () => h.store.rows.map((row) => row.state);

  beforeEach(() => {
    h = makeCeremonyHarness();
    h.directory.add();
  });

  it('changes the password once, ends every session FIRST, clears the flag and notifies', async () => {
    const order: string[] = [];
    const revoke = h.effects.revokeAllSessions.bind(h.effects);
    h.effects.revokeAllSessions = (id) => {
      order.push('revoke');
      return revoke(id);
    };
    const set = h.admin.setPassword.bind(h.admin);
    h.admin.setPassword = (...args) => {
      order.push('provider');
      return set(...args);
    };
    const token = await issue();
    const other = await issue('account_setup');

    await redeem(token);

    expect(order).toEqual(['revoke', 'provider']);
    expect(h.admin.passwords.get(USER_ID)).toBe(GOOD_PASSWORD);
    expect(h.effects.cleared).toEqual([USER_ID]);
    expect(h.effects.revoked).toEqual([USER_ID]);
    // Already confirmed: the provider's confirmation instant is not rewritten.
    expect(h.admin.setCalls).toEqual([
      { userId: USER_ID, confirmEmail: false },
    ]);
    expect(state()).toEqual(['CONSUMED', 'SUPERSEDED']);
    await expect(
      redeem(other, GOOD_PASSWORD, 'account_setup'),
    ).rejects.toMatchObject({ status: 401 });
    expect(h.capture.messages).toHaveLength(1);
    expect(h.capture.messages[0]).toMatchObject({
      kind: 'password_changed',
      to: 'teacher@school.example',
    });
    // The account is never given a session by a link.
    expect(h.lifecycle.passwordLogin).not.toHaveBeenCalled();
  });

  it('confirms an unconfirmed mailbox exactly because the link proved it', async () => {
    h.directory.add({ emailConfirmedAt: null });
    await redeem(await issue('account_setup'), GOOD_PASSWORD, 'account_setup');
    expect(h.admin.setCalls).toEqual([{ userId: USER_ID, confirmEmail: true }]);
  });

  it('is single-use: the second redemption of the same token is the same refusal and changes nothing', async () => {
    const token = await issue();
    await redeem(token);
    h.admin.setCalls.length = 0;
    const second = await redeem(token, 'An0ther!Passphrase#2').catch((e) => e);
    expect(second).toMatchObject({ status: 401 });
    expect(codeOf(second)).toBe(CEREMONY_CODES.linkInvalid);
    expect(h.admin.setCalls).toHaveLength(0);
    expect(h.admin.passwords.get(USER_ID)).toBe(GOOD_PASSWORD);
  });

  it('answers every unusable token identically and without touching the account', async () => {
    const good = await issue();
    h.clock.now += 31 * 60_000; // expired
    const expired = await redeem(good).catch((e) => e);
    const unknown = await redeem('k1.' + 'A'.repeat(43)).catch((e) => e);
    const malformed = await redeem('nonsense').catch((e) => e);
    h.clock.now -= 31 * 60_000;
    const setup = await issue('account_setup');
    const wrongPurpose = await redeem(setup, GOOD_PASSWORD, 'recovery').catch(
      (e) => e,
    );
    for (const error of [expired, unknown, malformed, wrongPurpose]) {
      expect(error).toMatchObject({ status: 401 });
      expect(codeOf(error)).toBe(CEREMONY_CODES.linkInvalid);
      expect((error as HttpException).message).toBe(
        (expired as HttpException).message,
      );
    }
    // Wrong purpose did not consume the setup link.
    expect(h.store.rows.at(-1)!.state).toBe('ISSUED');
    expect(h.effects.revoked).toHaveLength(0);
    expect(h.admin.setCalls).toHaveLength(0);
  });

  it('checks the password policy BEFORE the claim, so a weak password never burns a link', async () => {
    const token = await issue();
    const error = await redeem(token, 'short').catch((e) => e);
    expect(error).toBeInstanceOf(BadRequestException);
    expect((error.getResponse() as { errors: string[] }).errors).toEqual(
      expect.arrayContaining(['Must be at least 12 characters']),
    );
    expect(state()).toEqual(['ISSUED']);
    await redeem(token); // still redeemable
    expect(state()).toEqual(['CONSUMED']);
  });

  it('fails the challenge for good when the account vanished or its mailbox changed', async () => {
    const gone = await issue();
    h.directory.accounts.clear();
    await expect(redeem(gone)).rejects.toMatchObject({ status: 401 });
    expect(state()).toEqual(['FAILED']);

    h.directory.add({ email: 'new.address@school.example' });
    const moved = await issue('recovery', 'teacher@school.example');
    // Issued for the old mailbox; the account now has a different one.
    await expect(redeem(moved)).rejects.toMatchObject({ status: 401 });
    expect(h.store.rows.at(-1)!.state).toBe('FAILED');
    expect(h.admin.setCalls).toHaveLength(0);
    expect(h.effects.revoked).toHaveLength(0);
  });

  it('gives the link back when storage fails before anything changed', async () => {
    const token = await issue();
    h.directory.failNext = new Error('directory down');
    const error = await redeem(token).catch((e) => e);
    expect(error).toMatchObject({ status: 503 });
    expect(codeOf(error)).toBe(CEREMONY_CODES.unavailable);
    expect(state()).toEqual(['ISSUED']);
    expect(h.store.rows[0].attempts).toBe(1);

    h.effects.failRevoke = 1;
    await expect(redeem(token)).rejects.toMatchObject({ status: 503 });
    expect(state()).toEqual(['ISSUED']);
    expect(h.admin.setCalls).toHaveLength(0); // sessions first, credential never
    await redeem(token);
    expect(state()).toEqual(['CONSUMED']);
  });

  it('gives a claim back ONLY for a definitive password refusal, and only up to the attempt cap', async () => {
    const token = await issue();
    h.admin.passwordOutcomes = ['rejected', 'rejected', 'rejected'];
    for (const attempt of [1, 2]) {
      const error = await redeem(token).catch((e) => e);
      expect(error).toMatchObject({ status: 400 });
      expect(codeOf(error)).toBe(CEREMONY_CODES.passwordRejected);
      expect(state()).toEqual(['ISSUED']);
      expect(h.store.rows[0].attempts).toBe(attempt);
    }
    await expect(redeem(token)).rejects.toMatchObject({ status: 400 });
    expect(state()).toEqual(['FAILED']); // cap (3) reached: the link is spent
    await expect(redeem(token)).rejects.toMatchObject({ status: 401 });
  });

  it('never replays after an ambiguous provider outcome', async () => {
    const token = await issue();
    h.admin.passwordOutcomes = ['unavailable'];
    const error = await redeem(token).catch((e) => e);
    expect(error).toMatchObject({ status: 503 });
    expect(codeOf(error)).toBe(CEREMONY_CODES.passwordIndeterminate);
    expect(state()).toEqual(['FAILED']);
    h.admin.setCalls.length = 0;
    await expect(redeem(token)).rejects.toMatchObject({ status: 401 });
    expect(h.admin.setCalls).toHaveLength(0);
    // Sessions were already ended: the account is safe, not half-changed.
    expect(h.effects.revoked).toEqual([USER_ID]);
  });

  it('never turns a completed credential change into a failure', async () => {
    const token = await issue();
    h.store.failNext = null;
    const finish = h.store.finish.bind(h.store);
    h.store.finish = () => Promise.reject(new Error('ack lost'));
    h.effects.clearForcedPasswordChange = () =>
      Promise.reject(new Error('profile write failed'));
    h.capture.scripted.push(new Error('provider exploded'));
    await expect(redeem(token)).resolves.toBeUndefined();
    expect(h.admin.passwords.get(USER_ID)).toBe(GOOD_PASSWORD);
    h.store.finish = finish;
  });

  it('warns, never fails, when the notice is not confirmed', async () => {
    h.capture.scripted.push({ status: 'FAILED' });
    await expect(redeem(await issue())).resolves.toBeUndefined();
  });

  it('settle swallows a failing step', async () => {
    await expect(
      settle(() => Promise.reject(new Error('x'))),
    ).resolves.toBeUndefined();
  });
});
