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
import { AccountSetupService } from './account-setup.service';
import type { BffCeremonyRuntime } from './bff-ceremony.runtime';
import { double } from '../../test/support/test-double';

describe('INV-SEC-030/031 account setup delivery', () => {
  let h: CeremonyHarness;
  let service: AccountSetupService;
  const input = {
    userId: USER_ID,
    email: 'new.teacher@school.example',
    role: 'teacher',
    recipientName: 'New Teacher',
  };
  const runtime = (components: unknown) =>
    double<BffCeremonyRuntime>({ components });

  beforeEach(() => {
    h = makeCeremonyHarness();
    service = new AccountSetupService(
      runtime(h.components),
      h.mail,
      () => h.clock.now,
    );
  });
  afterEach(() => jest.restoreAllMocks());

  it('issues one setup link, bounded by the configured lifetime, and mails it', async () => {
    expect(service.deliverable).toBe(true);
    await expect(service.issueAndSend(input)).resolves.toBe('SENT');

    expect(h.store.rows).toHaveLength(1);
    expect(h.store.rows[0]).toMatchObject({
      purpose: 'account_setup',
      userId: USER_ID,
      state: 'ISSUED',
      expiresAt: h.clock.now + 72 * 3_600_000,
    });
    const [message] = h.capture.messages;
    expect(message.kind).toBe('account_setup');
    expect(message.to).toBe('new.teacher@school.example');
    expect(message.text).toContain(`${PORTAL_ORIGIN}/set-password#token=`);
    expect(message.text).toContain('Hello New Teacher,');
    expect(message.subject).toBe('Set up your BrightPath account');
    await expect(
      h.store.claim('account_setup', capturedToken(message)),
    ).resolves.not.toBeNull();
  });

  it('uses the real clock when none is injected', async () => {
    const real = new AccountSetupService(runtime(h.components), h.mail);
    const before = Date.now();
    await expect(real.issueAndSend(input)).resolves.toBe('SENT');
    const { expiresAt } = h.store.rows[0];
    expect(expiresAt).toBeGreaterThanOrEqual(before + 72 * 3_600_000);
    expect(expiresAt).toBeLessThanOrEqual(Date.now() + 72 * 3_600_000);
  });

  it('a re-dispatch supersedes the earlier link so only the newest works', async () => {
    await service.issueAndSend(input);
    await service.issueAndSend(input);
    const [first, second] = h.capture.messages.map(capturedToken);
    await expect(h.store.claim('account_setup', first)).resolves.toBeNull();
    await expect(
      h.store.claim('account_setup', second),
    ).resolves.not.toBeNull();
  });

  it('issues nothing while ceremonies or mail are disabled', async () => {
    const noCeremonies = new AccountSetupService(runtime(null), h.mail);
    expect(noCeremonies.deliverable).toBe(false);
    await expect(noCeremonies.issueAndSend(input)).resolves.toBe(
      'UNDELIVERABLE',
    );

    const noMail = new AccountSetupService(
      runtime(h.components),
      new TransactionalMailService(new DisabledMailAdapter(), null),
    );
    expect(noMail.deliverable).toBe(false);
    await expect(noMail.issueAndSend(input)).resolves.toBe('UNDELIVERABLE');
    expect(h.store.rows).toHaveLength(0);
    expect(h.capture.messages).toHaveLength(0);
  });

  it('reports an unconfirmed delivery as in doubt, never as a thrown provisioning failure', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    h.capture.scripted.push({ status: 'FAILED' });
    await expect(service.issueAndSend(input)).resolves.toBe('IN_DOUBT');

    h.capture.scripted.push({ status: 'DISABLED' });
    await expect(service.issueAndSend(input)).resolves.toBe('UNDELIVERABLE');

    h.store.failNext = new Error('storage down for new.teacher@school.example');
    await expect(service.issueAndSend(input)).resolves.toBe('IN_DOUBT');
    expect(warn).toHaveBeenCalledWith(
      'Account setup delivery could not be confirmed',
    );
    expect(JSON.stringify(warn.mock.calls)).not.toContain('school.example');
  });

  it('spends no mail once the account budget for the window is exhausted', async () => {
    for (let i = 0; i < 3; i++) await service.issueAndSend(input);
    h.capture.reset();
    await expect(service.issueAndSend(input)).resolves.toBe('IN_DOUBT');
    expect(h.capture.messages).toHaveLength(0);
  });
});
