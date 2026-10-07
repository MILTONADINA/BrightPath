import { CaptureMailAdapter, capturedToken } from './capture-mail.adapter';
import { DisabledMailAdapter } from './disabled-mail.adapter';
import { ResendMailAdapter } from './resend-mail.adapter';
import {
  CONTRACT_MESSAGE,
  describeTransactionalMailAdapterContract,
} from '../../../test/support/transactional-mail-contract';
import type { EmailResult } from '../../communication/email/email.service';

describeTransactionalMailAdapterContract({
  name: 'disabled',
  enabled: false,
  create: () => new DisabledMailAdapter(),
  expect: {
    accepted: 'DISABLED',
    refused: 'DISABLED',
    'transport-throws': 'DISABLED',
  },
});

describeTransactionalMailAdapterContract({
  name: 'capture',
  enabled: true,
  create: (scenario) => {
    const adapter = new CaptureMailAdapter();
    if (scenario === 'refused') adapter.scripted.push({ status: 'FAILED' });
    // The capture adapter has no transport; a scripted failure is its analogue.
    if (scenario === 'transport-throws')
      adapter.scripted.push({ status: 'FAILED' });
    return adapter;
  },
  expect: { accepted: 'SENT', refused: 'FAILED', 'transport-throws': 'FAILED' },
});

describeTransactionalMailAdapterContract({
  name: 'resend (over the existing EmailService)',
  enabled: true,
  create: (scenario) => {
    const send = jest.fn((): Promise<EmailResult> => {
      if (scenario === 'accepted')
        return Promise.resolve({ success: true, messageId: 're_abc123' });
      if (scenario === 'refused')
        return Promise.resolve({
          success: false,
          error: 'EMAIL_DELIVERY_FAILED',
        });
      return Promise.reject(new Error('socket hang up'));
    });
    return new ResendMailAdapter(
      { sendEmail: send },
      'BrightPath <noreply@mail.example>',
    );
  },
  expect: { accepted: 'SENT', refused: 'FAILED', 'transport-throws': 'FAILED' },
});

describe('capture adapter', () => {
  it('records copies, scripts outcomes and failures, and resets', async () => {
    const adapter = new CaptureMailAdapter();
    adapter.scripted.push({ status: 'FAILED' }, new Error('boom'));

    await expect(adapter.send(CONTRACT_MESSAGE)).resolves.toEqual({
      status: 'FAILED',
    });
    await expect(adapter.send(CONTRACT_MESSAGE)).rejects.toThrow('boom');
    const accepted = await adapter.send({ ...CONTRACT_MESSAGE });
    expect(accepted.status).toBe('SENT');
    expect(adapter.messages).toHaveLength(3);
    expect(adapter.messages[0]).not.toBe(CONTRACT_MESSAGE);

    adapter.reset();
    expect(adapter.messages).toHaveLength(0);
    expect(adapter.scripted).toHaveLength(0);
  });

  it('extracts the token from a fragment link and refuses a message without one', () => {
    expect(capturedToken(CONTRACT_MESSAGE)).toBe(
      'k1.CANARY_TOKEN_never_logged_0123456789abcdefghijk',
    );
    expect(() =>
      capturedToken({ ...CONTRACT_MESSAGE, text: 'no link here' }),
    ).toThrow('Captured message carries no token link');
  });
});

describe('resend adapter', () => {
  const email = { sendEmail: jest.fn() };
  const adapter = new ResendMailAdapter(
    email,
    'BrightPath <noreply@mail.example>',
  );
  beforeEach(() => email.sendEmail.mockReset());

  it('sends one message from the explicit sender with both bodies', async () => {
    email.sendEmail.mockResolvedValue({ success: true, messageId: 're_1' });
    await expect(adapter.send(CONTRACT_MESSAGE)).resolves.toEqual({
      status: 'SENT',
      providerMessageId: 're_1',
    });
    expect(email.sendEmail).toHaveBeenCalledWith({
      from: 'BrightPath <noreply@mail.example>',
      to: 'person@school.example',
      subject: CONTRACT_MESSAGE.subject,
      html: CONTRACT_MESSAGE.html,
      text: CONTRACT_MESSAGE.text,
    });
  });

  it('never reports the legacy development simulation or a missing key as delivery', async () => {
    email.sendEmail.mockResolvedValueOnce({
      success: true,
      messageId: 'mock-1700000000000-abc',
    });
    await expect(adapter.send(CONTRACT_MESSAGE)).resolves.toEqual({
      status: 'DISABLED',
    });
    email.sendEmail.mockResolvedValueOnce({
      success: false,
      error: 'EMAIL_NOT_CONFIGURED',
    });
    await expect(adapter.send(CONTRACT_MESSAGE)).resolves.toEqual({
      status: 'DISABLED',
    });
    email.sendEmail.mockResolvedValueOnce({ success: true });
    await expect(adapter.send(CONTRACT_MESSAGE)).resolves.toEqual({
      status: 'FAILED',
    });
  });
});
