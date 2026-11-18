import {
  OWNER_RECEIPT_SCHEMA,
  requiresOwnerReceipt,
  verifyOwnerReceipt,
} from './owner-receipt.helper';
import { sha256Digest } from './release-authority-canonical.helper';

const policy = {
  keys: [],
  quorum: { APPROVE_WIDENING: { role: 'OWNER_APPROVER', threshold: 0 } },
} as never;

const NOW = new Date('2026-06-01T12:00:00.000Z');
const expected = {
  target_key: 'target-1',
  manifest_digest: 'sha256:abc',
  from: 'DISABLED' as const,
  to: 'STAGED' as const,
  intent_id: 'intent-1',
  now: NOW,
};
const body = {
  schema: OWNER_RECEIPT_SCHEMA,
  action: 'WIDEN',
  target_key: 'target-1',
  manifest_digest: 'sha256:abc',
  from_state: 'DISABLED',
  to_state: 'STAGED',
  intent_id: 'intent-1',
  issued_at: '2026-06-01T00:00:00.000Z',
  expires_at: '2026-06-02T00:00:00.000Z',
};
const wrap = (b: Record<string, unknown>) =>
  JSON.stringify({ body: b, signatures: [] });

describe('verifyOwnerReceipt', () => {
  it('reports a missing receipt or policy', () => {
    expect(verifyOwnerReceipt(null, policy, expected)).toEqual({
      ok: false,
      findings: ['OWNER_RECEIPT_MISSING'],
    });
    expect(verifyOwnerReceipt(wrap(body), null, expected)).toEqual({
      ok: false,
      findings: ['OWNER_RECEIPT_MISSING'],
    });
  });

  it('propagates envelope parse findings', () => {
    expect(verifyOwnerReceipt('not json', policy, expected)).toEqual({
      ok: false,
      findings: ['MANIFEST_UNPARSEABLE'],
    });
  });

  it('accepts an exact in-window receipt and returns its digest', () => {
    const bytes = wrap(body);
    expect(verifyOwnerReceipt(bytes, policy, expected)).toEqual({
      ok: true,
      digest: sha256Digest(bytes),
      action: 'WIDEN',
    });
  });

  it('flags every binding mismatch', () => {
    const verdict = verifyOwnerReceipt(
      wrap({
        ...body,
        action: 'NOPE',
        target_key: 'other',
        manifest_digest: 'sha256:zzz',
        from_state: 'ENABLED',
        intent_id: 'intent-2',
      }),
      policy,
      expected,
    );
    expect(verdict).toEqual({
      ok: false,
      findings: expect.arrayContaining([
        'OWNER_RECEIPT_ACTION_UNKNOWN',
        'OWNER_RECEIPT_WRONG_TARGET',
        'OWNER_RECEIPT_WRONG_MANIFEST',
        'OWNER_RECEIPT_WRONG_EDGE',
        'OWNER_RECEIPT_WRONG_INTENT',
      ]),
    });
  });

  it('flags invalid and out-of-window validity windows', () => {
    const invalid = verifyOwnerReceipt(
      wrap({ ...body, issued_at: 'garbage' }),
      policy,
      expected,
    );
    expect(invalid).toEqual({
      ok: false,
      findings: ['OWNER_RECEIPT_WINDOW_INVALID'],
    });
    const reversed = verifyOwnerReceipt(
      wrap({ ...body, expires_at: body.issued_at }),
      policy,
      expected,
    );
    expect(reversed).toEqual({
      ok: false,
      findings: ['OWNER_RECEIPT_WINDOW_INVALID'],
    });
    for (const now of [
      new Date('2026-05-31T00:00:00.000Z'),
      new Date('2026-06-02T00:00:00.000Z'),
    ]) {
      expect(verifyOwnerReceipt(wrap(body), policy, { ...expected, now })).toEqual({
        ok: false,
        findings: ['OWNER_RECEIPT_OUTSIDE_WINDOW'],
      });
    }
  });

  it('requires a receipt only for authority-widening edges', () => {
    expect(requiresOwnerReceipt('DISABLED', 'STAGED')).toBe(true);
    expect(requiresOwnerReceipt('SUSPENDED', 'ENABLED')).toBe(true);
    expect(requiresOwnerReceipt('ENABLED', 'SUSPENDED')).toBe(false);
  });
});
