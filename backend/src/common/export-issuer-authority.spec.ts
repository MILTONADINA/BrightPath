import {
  canIssueDocumentFrom,
  decideRetrieval,
  type RetrievalGrantState,
  type RetrievalRequest,
} from './graph-api-cohort-export-policy-helper';

/**
 * FR-018 (BPB-API-COHORT-EXPORT, BP-EXPORT-RETRIEVE-001): a USABLE upload or a
 * scan success never confers issuer authority on a generated document, and
 * retrieval independently rechecks purpose, recipient and exact artifact.
 */

const NOW = new Date('2026-11-10T07:00:00.000Z');
const LATER = new Date('2026-11-11T07:00:00.000Z');

const issuedGrant = (
  overrides: Partial<RetrievalGrantState> = {},
): RetrievalGrantState => ({
  state: 'READY',
  requesterId: 'registrar-1',
  purpose: 'OFFICIAL_DOCUMENT',
  recipients: [{ id: 'rec-1', confirmedAt: NOW, revokedAt: null }],
  expiresAt: LATER,
  artifactDigest: 'sha256-issued',
  ...overrides,
});

const retrieval = (
  overrides: Partial<RetrievalRequest> = {},
): RetrievalRequest => ({
  requesterId: 'registrar-1',
  purpose: 'OFFICIAL_DOCUMENT',
  recipientId: 'rec-1',
  artifactDigest: 'sha256-issued',
  now: NOW,
  ...overrides,
});

describe('FR-018 issuer authority separation', () => {
  it('FR-018 a USABLE upload never establishes an issued document, even when verified and complete', () => {
    expect(
      canIssueDocumentFrom({
        state: 'verified',
        complete: true,
        evidence: 'USABLE_UPLOAD',
      }),
    ).toBe(false);
  });

  it('FR-018 only a verified, complete server generation establishes an issued document', () => {
    expect(
      canIssueDocumentFrom({
        state: 'verified',
        complete: true,
        evidence: 'GENERATION',
      }),
    ).toBe(true);
    expect(
      canIssueDocumentFrom({
        state: 'generating',
        complete: true,
        evidence: 'GENERATION',
      }),
    ).toBe(false);
    expect(
      canIssueDocumentFrom({
        state: 'verified',
        complete: false,
        evidence: 'GENERATION',
      }),
    ).toBe(false);
  });

  it('FR-018 retrieval of an issued artifact rechecks the exact artifact, purpose and recipient', () => {
    expect(decideRetrieval(issuedGrant(), retrieval())).toEqual({
      allowed: true,
    });
    expect(
      decideRetrieval(
        issuedGrant(),
        retrieval({ artifactDigest: 'sha256-substituted' }),
      ),
    ).toEqual({ allowed: false, reason: 'ARTIFACT' });
    expect(
      decideRetrieval(
        issuedGrant(),
        retrieval({ purpose: 'SUPPORT_EVIDENCE' }),
      ),
    ).toEqual({ allowed: false, reason: 'PURPOSE' });
    expect(
      decideRetrieval(issuedGrant(), retrieval({ recipientId: 'rec-2' })),
    ).toEqual({ allowed: false, reason: 'RECIPIENT' });
  });

  it('FR-018 a previously issued document grant gives no retrieval after its expiry', () => {
    expect(decideRetrieval(issuedGrant(), retrieval({ now: LATER }))).toEqual({
      allowed: false,
      reason: 'EXPIRED',
    });
  });
});
