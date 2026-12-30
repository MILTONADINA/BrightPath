import {
  canonicalJson,
  normalizeIpv4Literal,
  signWebhook,
  verifyWebhookSignature,
  WEBHOOK_SIGNATURE_CONTRACT,
} from './graph-provider-webhook-delivery-policy-helper';

describe('webhook delivery policy coverage gaps', () => {
  it('flags an IPv4 part too large for a finite number as invalid', () => {
    expect(normalizeIpv4Literal('9'.repeat(400))).toBe('invalid');
    expect(normalizeIpv4Literal('127.1')).toBe('127.0.0.1');
    expect(normalizeIpv4Literal('example')).toBeNull();
  });

  it('canonicalises arrays element by element and drops undefined object members', () => {
    expect(
      canonicalJson([{ b: 1, a: undefined, c: [2, { z: 1, y: 2 }] }, null]),
    ).toBe('[{"b":1,"c":[2,{"y":2,"z":1}]},null]');
  });

  it('rejects a signature when headers or timestamp are missing or non-integer', () => {
    const h = WEBHOOK_SIGNATURE_CONTRACT.headers;
    const now = 1_800_000_000;
    const sig = signWebhook('secret', 'evt-1', now, '{}');
    const good = {
      [h.id]: 'evt-1',
      [h.timestamp]: String(now),
      [h.signature]: sig,
    };
    expect(verifyWebhookSignature('secret', good, '{}', now)).toBe(true);
    expect(
      verifyWebhookSignature(
        'secret',
        { ...good, [h.id]: undefined },
        '{}',
        now,
      ),
    ).toBe(false);
    expect(
      verifyWebhookSignature(
        'secret',
        { ...good, [h.signature]: undefined },
        '{}',
        now,
      ),
    ).toBe(false);
    expect(
      verifyWebhookSignature(
        'secret',
        { ...good, [h.timestamp]: '1.5' },
        '{}',
        now,
      ),
    ).toBe(false);
    expect(
      verifyWebhookSignature(
        'secret',
        { ...good, [h.timestamp]: 'abc' },
        '{}',
        now,
      ),
    ).toBe(false);
    expect(verifyWebhookSignature('other', good, '{}', now)).toBe(false);
  });
});
