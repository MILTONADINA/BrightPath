import { createHmac } from 'node:crypto';
import {
  SANDBOX_SIGNATURE_HEADER,
  SANDBOX_TIMESTAMP_HEADER,
  SandboxProviderAdapter,
} from './provider-sandbox.adapter';
import type { ProviderOperationAdmission } from './provider-admission.register';
import type { ProviderInitiationRequest } from './provider-adapter.interface';

const KEY = Buffer.from('sandbox-test-key');
const NOW_MS = 1_800_000_000_000;
const TS = String(NOW_MS / 1000);
const admission = {} as ProviderOperationAdmission;
const script = jest.fn();
const adapter = new SandboxProviderAdapter('sb-1', KEY, script, () => NOW_MS);

const sign = (body: Buffer, ts = TS, key = KEY) =>
  createHmac('sha256', key)
    .update(Buffer.concat([Buffer.from(`${ts}.`), body]))
    .digest('hex');
const payload = (over: Record<string, unknown> = {}) =>
  Buffer.from(
    JSON.stringify({
      event_id: 'ev1',
      account_ref: 'acct',
      status: 'succeeded',
      merchant_reference: 'm1',
      provider_reference: 'p1',
      amount: '10.00',
      currency: 'KES',
      ...over,
    }),
  );
const verify = (
  body: Buffer,
  headers: Record<string, string | string[] | undefined>,
) => adapter.verifyCallback(body, headers, admission);
const signed = (body: Buffer, ts = TS) => ({
  [SANDBOX_SIGNATURE_HEADER]: sign(body, ts),
  [SANDBOX_TIMESTAMP_HEADER]: ts,
});

describe('SandboxProviderAdapter', () => {
  it('declares sandbox mode and the raw-body HMAC scheme', () => {
    expect(adapter.mode).toBe('sandbox');
    expect(adapter.callback_scheme).toBe('hmac_sha256_raw_body');
    expect(adapter.adapter_id).toBe('sb-1');
  });

  it('verifies a correctly signed callback and maps every bounded field', () => {
    const body = payload();
    expect(verify(body, signed(body))).toEqual({
      verified: true,
      event: {
        provider_event_id: 'ev1',
        account_ref: 'acct',
        merchant_reference: 'm1',
        provider_reference: 'p1',
        status: 'succeeded',
        amount: '10.00',
        currency: 'KES',
      },
    });
  });

  it('accepts array-valued headers (first value) and null optional fields', () => {
    const body = payload({
      merchant_reference: undefined,
      amount: 5,
      currency: '',
    });
    const h = signed(body);
    const res = verify(body, {
      [SANDBOX_SIGNATURE_HEADER]: [h[SANDBOX_SIGNATURE_HEADER], 'x'],
      [SANDBOX_TIMESTAMP_HEADER]: [TS],
    });
    expect(res).toMatchObject({
      verified: true,
      event: { merchant_reference: null, amount: null, currency: null },
    });
  });

  it.each([
    ['missing signature', () => ({ [SANDBOX_TIMESTAMP_HEADER]: TS })],
    [
      'missing timestamp',
      () => ({ [SANDBOX_SIGNATURE_HEADER]: 'a'.repeat(64) }),
    ],
    [
      'non numeric timestamp',
      () => ({
        [SANDBOX_SIGNATURE_HEADER]: 'a'.repeat(64),
        [SANDBOX_TIMESTAMP_HEADER]: '12ab',
      }),
    ],
  ])('rejects %s as malformed', (_n, headers) => {
    expect(verify(payload(), headers())).toEqual({
      verified: false,
      reason_class: 'malformed',
    });
  });

  it('rejects a timestamp outside the replay window', () => {
    const body = payload();
    const old = String(NOW_MS / 1000 - 301);
    expect(verify(body, signed(body, old))).toEqual({
      verified: false,
      reason_class: 'timestamp_out_of_window',
    });
  });

  it('rejects a wrong key, tampered body, and non-hex or short signatures', () => {
    const body = payload();
    const bad = { verified: false, reason_class: 'signature_invalid' };
    expect(
      verify(body, {
        [SANDBOX_SIGNATURE_HEADER]: sign(body, TS, Buffer.from('other')),
        [SANDBOX_TIMESTAMP_HEADER]: TS,
      }),
    ).toEqual(bad);
    expect(verify(payload({ amount: '99' }), signed(body))).toEqual(bad);
    expect(
      verify(body, {
        [SANDBOX_SIGNATURE_HEADER]: 'zz',
        [SANDBOX_TIMESTAMP_HEADER]: TS,
      }),
    ).toEqual(bad);
  });

  it('rejects an authentic but non-JSON or incomplete body as malformed', () => {
    const notJson = Buffer.from('not json');
    expect(verify(notJson, signed(notJson))).toEqual({
      verified: false,
      reason_class: 'malformed',
    });
    for (const over of [
      { event_id: undefined },
      { account_ref: 'x'.repeat(201) },
      { status: 'settled' },
    ]) {
      const b = payload(over);
      expect(verify(b, signed(b))).toEqual({
        verified: false,
        reason_class: 'malformed',
      });
    }
  });

  it('delegates initiation to the harness script', async () => {
    script.mockResolvedValue({ kind: 'accepted', provider_reference: 'pr' });
    const req = {
      effect_id: 'e',
      amount: '1',
      currency: 'KES',
      admission,
    } as ProviderInitiationRequest;
    await expect(adapter.initiate(req)).resolves.toEqual({
      kind: 'accepted',
      provider_reference: 'pr',
    });
    expect(script).toHaveBeenCalledWith(req);
  });

  it('uses the wall clock by default', () => {
    const real = new SandboxProviderAdapter('sb-2', KEY, script);
    const body = payload();
    const ts = String(Math.floor(Date.now() / 1000));
    expect(
      real.verifyCallback(body, signed(body, ts), admission).verified,
    ).toBe(true);
  });
});
