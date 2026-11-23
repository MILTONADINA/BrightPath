import {
  OWNER_RECEIPT_SCHEMA,
  requiresOwnerReceipt,
  verifyOwnerReceipt,
} from './owner-receipt.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  signEnvelope,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';

const signer = testSigner('disposable-owner');
const policy = testPolicy([{ signer, roles: ['OWNER_APPROVER'] }]);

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
const wrap = (b: typeof body) => signEnvelope(b, [signer]);

describe('verifyOwnerReceipt', () => {
  it('RELEASE-AUTH-AC-003 reports a missing receipt or policy', () => {
    expect(verifyOwnerReceipt(null, policy, expected)).toEqual({
      ok: false,
      findings: ['OWNER_RECEIPT_MISSING'],
    });
    expect(verifyOwnerReceipt(wrap(body), null, expected)).toEqual({
      ok: false,
      findings: ['OWNER_RECEIPT_MISSING'],
    });
  });

  it('RELEASE-AUTH-AC-003 propagates envelope parse findings', () => {
    expect(verifyOwnerReceipt('not json', policy, expected)).toEqual({
      ok: false,
      findings: ['MANIFEST_UNPARSEABLE'],
    });
  });

  it('RELEASE-AUTH-AC-003 accepts an exact in-window test-signed owner receipt and returns its digest', () => {
    const bytes = wrap(body);
    expect(verifyOwnerReceipt(bytes, policy, expected)).toEqual({
      ok: true,
      digest: sha256Digest(bytes),
      action: 'WIDEN',
    });
  });

  it('RELEASE-AUTH-AC-003 refuses an unsigned receipt despite exact bindings', () => {
    expect(
      verifyOwnerReceipt(
        JSON.stringify({ body, signatures: [] }),
        policy,
        expected,
      ),
    ).toEqual({
      ok: false,
      findings: ['QUORUM_INSUFFICIENT'],
    });
  });

  it('RELEASE-AUTH-AC-003 refuses a forged signature using a trusted owner key id', () => {
    const forged = testSigner(signer.key_id);
    expect(
      verifyOwnerReceipt(signEnvelope(body, [forged]), policy, expected),
    ).toEqual({
      ok: false,
      findings: [`SIGNATURE_INVALID:${signer.key_id}`, 'QUORUM_INSUFFICIENT'],
    });
  });

  it('RELEASE-AUTH-AC-003 refuses a revoked owner key and a profile-only signer', () => {
    for (const restricted of [
      testPolicy([{ signer, roles: ['OWNER_APPROVER'], revoked: true }]),
      testPolicy([{ signer, roles: ['PROFILE_SIGNER'] }]),
    ]) {
      expect(verifyOwnerReceipt(wrap(body), restricted, expected)).toEqual({
        ok: false,
        findings: [
          restricted.keys[0].revoked
            ? `SIGNER_REVOKED:${signer.key_id}`
            : `SIGNER_UNAUTHORIZED:${signer.key_id}`,
          'QUORUM_INSUFFICIENT',
        ],
      });
    }
  });

  it('RELEASE-AUTH-AC-003 flags every binding mismatch', () => {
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

  it('RELEASE-AUTH-AC-003 flags invalid and out-of-window validity windows', () => {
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
      expect(
        verifyOwnerReceipt(wrap(body), policy, { ...expected, now }),
      ).toEqual({
        ok: false,
        findings: ['OWNER_RECEIPT_OUTSIDE_WINDOW'],
      });
    }
  });

  it('RELEASE-AUTH-AC-003 requires a receipt only for authority-widening edges', () => {
    expect(requiresOwnerReceipt('DISABLED', 'STAGED')).toBe(true);
    expect(requiresOwnerReceipt('SUSPENDED', 'ENABLED')).toBe(true);
    expect(requiresOwnerReceipt('ENABLED', 'SUSPENDED')).toBe(false);
  });
});
