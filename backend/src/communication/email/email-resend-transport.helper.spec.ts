import {
  EMAIL_DELIVERY_RETRYABLE,
  RESEND_SEND_URL,
  assertResendTransportAdmitted,
  isResendTransportSelected,
  resendIdempotencyKey,
  resendTransportConfig,
  sendViaResend,
} from './email-resend-transport.helper';
import { isTransientEmailError } from './email-retry.util';
import {
  SYSTEM_EMAIL_PROVIDER_UNAVAILABLE,
  SystemEmailSinkProvider,
} from './system-email/system-email-provider.adapter';

const EFFECT = '33333333-3333-4333-8333-333333333333';
const KEY = 're_test_sandbox_key_never_logged';
const MESSAGE = Object.freeze({
  to: 'identity@example.test',
  from: 'noreply@bp-staging.localhost',
  subject: 'Identity ceremony',
  html: '<a href="https://portal.example.test/recover">Continue</a>',
  text: 'https://portal.example.test/recover',
});

function resendEnv(): Record<string, string | undefined> {
  return { NODE_ENV: 'test', EMAIL_TRANSPORT: 'resend', RESEND_API_KEY: KEY };
}

function sinkEnv(): Record<string, string | undefined> {
  return {
    NODE_ENV: 'development',
    MAIL_SINK_ENABLED: 'true',
    SMTP_HOST: 'mailpit',
    SMTP_PORT: '1025',
  };
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function logger() {
  return { warn: jest.fn(), error: jest.fn(), log: jest.fn() };
}

function headersOf(call: unknown[]): Record<string, string> {
  return (call[1] as { headers: Record<string, string> }).headers;
}

describe('Sandbox Resend transport (OWNER-PROVIDER-001 Option A)', () => {
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    fetchMock = jest.spyOn(globalThis, 'fetch');
    jest.spyOn(Math, 'random').mockReturnValue(0);
  });
  afterEach(() => jest.restoreAllMocks());

  it('BPB-API-REPLAY FR-006: a 2xx with an id is accepted with that provider reference', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { id: 'resend-msg-1' }));
    await expect(
      sendViaResend({ apiKey: KEY }, MESSAGE, EFFECT, logger()),
    ).resolves.toEqual({ success: true, messageId: 'resend-msg-1' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(RESEND_SEND_URL);
    expect(init.method).toBe('POST');
    expect(headersOf(fetchMock.mock.calls[0])).toMatchObject({
      Authorization: `Bearer ${KEY}`,
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(String(init.body))).toEqual({
      from: MESSAGE.from,
      to: [MESSAGE.to],
      subject: MESSAGE.subject,
      html: MESSAGE.html,
      text: MESSAGE.text,
    });
  });

  it('ESE-02: the Idempotency-Key header equals the effect-derived key (mutation proof)', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { id: 'resend-msg-2' }));
    await sendViaResend({ apiKey: KEY }, MESSAGE, EFFECT, logger());
    expect(resendIdempotencyKey(EFFECT)).toBe(
      `brightpath-email-effect-${EFFECT}`,
    );
    expect(headersOf(fetchMock.mock.calls[0])['Idempotency-Key']).toBe(
      `brightpath-email-effect-${EFFECT}`,
    );
  });

  it('ESE-02: a retry through email-retry.util reuses the same Idempotency-Key, so it cannot double-send', async () => {
    fetchMock
      .mockRejectedValueOnce(
        Object.assign(new TypeError('fetch failed'), {
          cause: { code: 'ECONNREFUSED' },
        }),
      )
      .mockResolvedValueOnce(jsonResponse(200, { id: 'resend-msg-3' }));
    await expect(
      sendViaResend({ apiKey: KEY }, MESSAGE, EFFECT, logger()),
    ).resolves.toEqual({ success: true, messageId: 'resend-msg-3' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const keys = fetchMock.mock.calls.map(
      (c) => headersOf(c)['Idempotency-Key'],
    );
    expect(keys).toEqual([
      resendIdempotencyKey(EFFECT),
      resendIdempotencyKey(EFFECT),
    ]);
  });

  it('ESE-03: a 4xx is a permanent failure, sent once and never retried', async () => {
    for (const status of [400, 401, 403, 422]) {
      fetchMock.mockReset();
      fetchMock.mockResolvedValue(
        jsonResponse(status, {
          name: 'validation_error',
          message: `bad ${MESSAGE.to}`,
        }),
      );
      expect(isTransientEmailError({ statusCode: status })).toBe(false);
      await expect(
        sendViaResend({ apiKey: KEY }, MESSAGE, EFFECT, logger()),
      ).resolves.toEqual({ success: false, error: 'EMAIL_DELIVERY_FAILED' });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
  });

  it('ESE-03: a 429 or 5xx is classified retryable by email-retry.util, never a permanent failure', async () => {
    for (const status of [429, 500, 502, 503]) {
      fetchMock.mockReset();
      fetchMock.mockResolvedValue(
        jsonResponse(status, { name: 'application_error' }),
      );
      expect(isTransientEmailError({ statusCode: status })).toBe(true);
      await expect(
        sendViaResend({ apiKey: KEY }, MESSAGE, EFFECT, logger()),
      ).resolves.toEqual({ success: false, error: EMAIL_DELIVERY_RETRYABLE });
      // The catalogued NON_IDEMPOTENT_EXTERNAL policy decides re-sends; every
      // attempt it allows carries the same effect-derived key.
      for (const call of fetchMock.mock.calls)
        expect(headersOf(call)['Idempotency-Key']).toBe(
          resendIdempotencyKey(EFFECT),
        );
    }
  });

  it('ESE-03: a timeout or unclassified throw stays unknown and is never guessed', async () => {
    fetchMock.mockRejectedValue(
      new Error('The operation was aborted due to timeout'),
    );
    await expect(
      sendViaResend({ apiKey: KEY }, MESSAGE, EFFECT, logger()),
    ).resolves.toEqual({
      success: false,
      error: 'EMAIL_DELIVERY_INDETERMINATE',
    });
    fetchMock.mockReset();
    fetchMock.mockRejectedValue(new Error('boom'));
    await expect(
      sendViaResend({ apiKey: KEY }, MESSAGE, EFFECT, logger()),
    ).resolves.toEqual({
      success: false,
      error: 'EMAIL_DELIVERY_INDETERMINATE',
    });
  });

  it('BPB-API-REPLAY FR-006: a 2xx without a usable id is not an acceptance', async () => {
    for (const body of [{}, { id: '' }, { id: 7 }, 'not-json']) {
      fetchMock.mockReset();
      fetchMock.mockResolvedValue(
        typeof body === 'string'
          ? new Response(body, { status: 200 })
          : jsonResponse(200, body),
      );
      await expect(
        sendViaResend({ apiKey: KEY }, MESSAGE, EFFECT, logger()),
      ).resolves.toEqual({
        success: false,
        error: 'EMAIL_PROVIDER_MISSING_MESSAGE_ID',
      });
    }
  });

  it('ESE-04 / INV-SEC-005: the key, recipient and body are never logged or returned', async () => {
    const outcomes = [
      jsonResponse(200, { id: 'resend-msg-4' }),
      jsonResponse(422, { message: `invalid ${MESSAGE.to} ${KEY}` }),
      jsonResponse(503, { message: KEY }),
    ];
    const l = logger();
    const results: unknown[] = [];
    for (const response of outcomes) {
      fetchMock.mockReset();
      fetchMock.mockResolvedValue(response);
      results.push(await sendViaResend({ apiKey: KEY }, MESSAGE, EFFECT, l));
    }
    const written = JSON.stringify([
      l.warn.mock.calls,
      l.error.mock.calls,
      l.log.mock.calls,
      results,
    ]);
    for (const secret of [
      KEY,
      MESSAGE.to,
      MESSAGE.html,
      MESSAGE.text,
      MESSAGE.subject,
    ])
      expect(written).not.toContain(secret);
  });
});

describe('Resend transport selection (INV-SEC-057 sandbox only)', () => {
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    fetchMock = jest.spyOn(globalThis, 'fetch');
  });
  afterEach(() => jest.restoreAllMocks());

  it('is not selected unless EMAIL_TRANSPORT is exactly resend', async () => {
    for (const value of [undefined, '', 'Resend', 'smtp', 'resend ']) {
      const env = { ...sinkEnv(), EMAIL_TRANSPORT: value, RESEND_API_KEY: KEY };
      expect(isResendTransportSelected(env)).toBe(false);
      expect(resendTransportConfig(env)).toBeNull();
      const sink = jest.fn(() =>
        Promise.resolve({ messageId: '<sink@brightpath.invalid>' }),
      );
      const provider = new SystemEmailSinkProvider(() => env, sink);
      await expect(provider.initiate(MESSAGE, EFFECT)).resolves.toEqual({
        reference: '<sink@brightpath.invalid>',
      });
      expect(sink).toHaveBeenCalledTimes(1);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('a missing key fails closed with non-delivery, no fetch and no sink fallback', async () => {
    for (const key of [undefined, '', '   ']) {
      const env = { ...sinkEnv(), ...resendEnv(), RESEND_API_KEY: key };
      expect(resendTransportConfig(env)).toBeNull();
      const sink = jest.fn();
      const provider = new SystemEmailSinkProvider(() => env, sink);
      await expect(provider.initiate(MESSAGE, EFFECT)).rejects.toThrow(
        SYSTEM_EMAIL_PROVIDER_UNAVAILABLE,
      );
      expect(sink).not.toHaveBeenCalled();
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('a release-restricted runtime never reaches Resend and refuses to boot with it selected', async () => {
    for (const env of [
      { ...resendEnv(), NODE_ENV: 'production' },
      { ...resendEnv(), NODE_ENV: undefined },
      { ...resendEnv(), VERCEL: '1' },
      { ...resendEnv(), VERCEL_ENV: 'preview' },
    ]) {
      expect(resendTransportConfig(env)).toBeNull();
      expect(() => assertResendTransportAdmitted(env)).toThrow(
        /release-restricted/,
      );
      const provider = new SystemEmailSinkProvider(() => env, jest.fn());
      await expect(provider.initiate(MESSAGE, EFFECT)).rejects.toThrow(
        SYSTEM_EMAIL_PROVIDER_UNAVAILABLE,
      );
    }
    expect(() => assertResendTransportAdmitted(resendEnv())).not.toThrow();
    expect(() =>
      assertResendTransportAdmitted({ NODE_ENV: 'production' }),
    ).not.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('BPB-API-REPLAY FR-006: the system-email provider hands the reserved effect id to Resend', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { id: 'resend-msg-5' }));
    const provider = new SystemEmailSinkProvider(() => resendEnv(), jest.fn());
    await expect(provider.initiate(MESSAGE, EFFECT)).resolves.toEqual({
      reference: 'resend-msg-5',
    });
    expect(headersOf(fetchMock.mock.calls[0])['Idempotency-Key']).toBe(
      resendIdempotencyKey(EFFECT),
    );
  });

  it('ESE-04: a refused Resend send rejects with a closed code, never the key or recipient', async () => {
    fetchMock.mockResolvedValue(jsonResponse(422, { message: MESSAGE.to }));
    const provider = new SystemEmailSinkProvider(() => resendEnv(), jest.fn());
    const error = await provider
      .initiate(MESSAGE, EFFECT)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe('EMAIL_DELIVERY_FAILED');
    expect((error as Error).message).not.toContain(KEY);
  });
});
