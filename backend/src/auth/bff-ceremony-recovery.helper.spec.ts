import { Logger } from '@nestjs/common';
import { capturedToken } from '../transactional-mail/adapters/capture-mail.adapter';
import { DisabledMailAdapter } from '../transactional-mail/adapters/disabled-mail.adapter';
import { TransactionalMailService } from '../transactional-mail/transactional-mail.service';
import {
  PORTAL_ORIGIN,
  USER_ID,
  makeCeremonyHarness,
  type CeremonyHarness,
} from '../../test/support/bff-ceremony-fixtures';
import { CEREMONY_CODES } from './bff-ceremony-errors.helper';
import { issueRecoveryLink } from './bff-ceremony-recovery.helper';

describe('INV-SEC-030 recovery request', () => {
  let h: CeremonyHarness;
  const request = (email: string) =>
    issueRecoveryLink(h.components, h.mail, email, () => h.clock.now);

  beforeEach(() => {
    h = makeCeremonyHarness();
    h.directory.add();
  });
  afterEach(() => jest.restoreAllMocks());

  it('issues exactly one single-use link and mails it to the ACCOUNT address', async () => {
    await request('  Teacher@School.Example ');

    expect(h.store.rows).toHaveLength(1);
    expect(h.store.rows[0]).toMatchObject({
      purpose: 'recovery',
      userId: USER_ID,
      origin: PORTAL_ORIGIN,
      state: 'ISSUED',
      expiresAt: h.clock.now + 30 * 60_000,
    });
    expect(h.capture.messages).toHaveLength(1);
    const [message] = h.capture.messages;
    expect(message.kind).toBe('password_recovery');
    expect(message.to).toBe('teacher@school.example');
    expect(message.text).toContain(`${PORTAL_ORIGIN}/reset-password#token=`);
    // Only the digest is stored; the plaintext token exists only in the mail.
    const token = capturedToken(message);
    expect(JSON.stringify(h.store.rows)).not.toContain(token.split('.')[1]);
    await expect(h.store.claim('recovery', token)).resolves.not.toBeNull();
  });

  it('does nothing observable for an unknown, ambiguous or ineligible mailbox', async () => {
    await request('nobody@school.example');
    h.directory.findByEmail = () => Promise.resolve(null);
    await request('teacher@school.example');
    expect(h.store.rows).toHaveLength(0);
    expect(h.capture.messages).toHaveLength(0);
  });

  it('supersedes the previous link and stops minting once the budget is spent', async () => {
    await request('teacher@school.example');
    await request('teacher@school.example');
    const [first, second] = h.capture.messages.map(capturedToken);
    await expect(h.store.claim('recovery', first)).resolves.toBeNull();
    await expect(h.store.claim('recovery', second)).resolves.not.toBeNull();

    await request('teacher@school.example'); // third of three
    expect(h.capture.messages).toHaveLength(3);
    // The fourth request inside the window is silently budgeted away: same
    // outcome for the caller, no new link, no mail.
    await expect(request('teacher@school.example')).resolves.toBeUndefined();
    expect(h.capture.messages).toHaveLength(3);
    expect(h.store.rows).toHaveLength(3);
  });

  it('is unavailable only as a deployment fact, before any account lookup', async () => {
    const disabled = new TransactionalMailService(
      new DisabledMailAdapter(),
      null,
    );
    const lookup = jest.spyOn(h.directory, 'findByEmail');
    const error = await issueRecoveryLink(
      h.components,
      disabled,
      'teacher@school.example',
      () => h.clock.now,
    ).catch((e) => e);
    expect(error).toMatchObject({ status: 503 });
    expect(error.getResponse().code).toBe(CEREMONY_CODES.unavailable);
    expect(lookup).not.toHaveBeenCalled();
    expect(h.store.rows).toHaveLength(0);
  });

  it('never fails or leaks when the provider does not confirm', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    h.capture.scripted.push({ status: 'FAILED' });
    await expect(request('teacher@school.example')).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith('Recovery mail was not sent (failed)');
    expect(JSON.stringify(warn.mock.calls)).not.toContain('school.example');
    // The unused link exists and the user may simply ask again.
    expect(h.store.rows).toHaveLength(1);
  });
});
