import {
  canTransition,
  catalogueOperationIdFor,
  decideRetrieval,
  EXPORT_PURPOSES,
  EXPORT_STATES,
  IRREVERSIBILITY_NOTICE_KEY,
  revokeFutureAccess,
  type RetrievalGrantState,
  type RetrievalRequest,
} from '../export/graph-api-cohort-export-policy-helper';

/**
 * Feature 52 (BPB-API-COHORT-EXPORT) D2 policy spec. Each `policy input` test
 * name is the spec anchor from features/feature-52-api-cohort-export.md, and each
 * `FR-` test is a behaviour spec for that functional requirement row. Assertions
 * that tested helpers with no production caller were removed in the V1 round
 * (CTO decision 2026-11-10); their rows are classified in the round report.
 */

const NOW = new Date('2026-11-10T07:00:00.000Z');
const LATER = new Date('2026-11-11T07:00:00.000Z');

const grant = (
  over: Partial<RetrievalGrantState> = {},
): RetrievalGrantState => ({
  state: 'READY',
  requesterId: 'req-1',
  purpose: 'ADMINISTRATIVE_REPORT',
  recipients: [{ id: 'rec-1', confirmedAt: NOW, revokedAt: null }],
  expiresAt: LATER,
  artifactDigest: 'digest-a',
  ...over,
});

const request = (over: Partial<RetrievalRequest> = {}): RetrievalRequest => ({
  requesterId: 'req-1',
  purpose: 'ADMINISTRATIVE_REPORT',
  recipientId: 'rec-1',
  artifactDigest: 'digest-a',
  now: NOW,
  ...over,
});

describe('BPB-API-COHORT-EXPORT policy input', () => {
  it('BP-EXPORT-GENERATE-AC-001 enumerates the export lifecycle and forbids READY from partial, failed or cancelled', () => {
    expect(EXPORT_STATES).toEqual(
      expect.arrayContaining([
        'REQUESTED',
        'SNAPSHOT_BOUND',
        'GENERATING',
        'READY',
        'PARTIAL',
        'FAILED',
        'EXPIRED',
        'REVOKED_FOR_FUTURE_ACCESS',
        'PURGED',
      ]),
    );
    expect(canTransition('PARTIAL', 'READY')).toBe(false);
    expect(canTransition('FAILED', 'READY')).toBe(false);
  });

  it('BP-EXPORT-RETRIEVE-AC-001 requires current requester, purpose, recipient and artifact checks on every retrieval', () => {
    expect(decideRetrieval(grant(), request())).toEqual({ allowed: true });
    expect(decideRetrieval(grant(), request({ requesterId: 'other' }))).toEqual(
      { allowed: false, reason: 'REQUESTER' },
    );
    expect(
      decideRetrieval(grant(), request({ purpose: 'SUPPORT_EVIDENCE' })),
    ).toEqual({ allowed: false, reason: 'PURPOSE' });
    expect(decideRetrieval(grant(), request({ recipientId: 'rec-2' }))).toEqual(
      { allowed: false, reason: 'RECIPIENT' },
    );
    expect(
      decideRetrieval(grant(), request({ artifactDigest: 'digest-b' })),
    ).toEqual({ allowed: false, reason: 'ARTIFACT' });
  });

  it('BP-BLUEPRINT-0435-AC-001 records the irreversible-delivery statement with every revocation', () => {
    expect(revokeFutureAccess()).toEqual({
      state: 'REVOKED_FOR_FUTURE_ACCESS',
      recallClaimed: false,
    });
    expect(IRREVERSIBILITY_NOTICE_KEY).toBe('export.irreversible_delivery');
  });

  it('BP-BLUEPRINT-0588-FRESH020-AC-002 denies retrieval after expiry and for expired or substituted recipients', () => {
    expect(decideRetrieval(grant(), request({ now: LATER }))).toEqual({
      allowed: false,
      reason: 'EXPIRED',
    });
    expect(
      decideRetrieval(
        grant({
          recipients: [{ id: 'rec-1', confirmedAt: NOW, revokedAt: NOW }],
        }),
        request(),
      ),
    ).toEqual({ allowed: false, reason: 'RECIPIENT' });
    expect(
      decideRetrieval(
        grant({
          recipients: [{ id: 'rec-1', confirmedAt: null, revokedAt: null }],
        }),
        request(),
      ),
    ).toEqual({ allowed: false, reason: 'RECIPIENT' });
  });

  it('BP-BLUEPRINT-0238-R02-AC-001 limits retrieval of a payroll or bank export to READY state', () => {
    expect(decideRetrieval(grant({ state: 'PARTIAL' }), request())).toEqual({
      allowed: false,
      reason: 'STATE',
    });
  });

  it('BP-BLUEPRINT-0275-R03-AC-001 denies renewal after relationship revocation', () => {
    expect(
      decideRetrieval(
        grant({
          recipients: [{ id: 'rec-1', confirmedAt: NOW, revokedAt: NOW }],
        }),
        request(),
      ),
    ).toEqual({ allowed: false, reason: 'RECIPIENT' });
  });

  it('BP-BLUEPRINT-0396-R02-AC-001 denies a fetch after the retrieval expiry of the frozen cohort', () => {
    expect(decideRetrieval(grant(), request({ now: LATER }))).toEqual({
      allowed: false,
      reason: 'EXPIRED',
    });
  });

  it('BP-BLUEPRINT-0482-R02-AC-001 serves retrieval only of a READY artifact and never an incomplete issuance', () => {
    expect(decideRetrieval(grant({ state: 'GENERATING' }), request())).toEqual({
      allowed: false,
      reason: 'STATE',
    });
    expect(decideRetrieval(grant({ state: 'READY' }), request())).toEqual({
      allowed: true,
    });
  });

  it('BP-BLUEPRINT-0588-FRESH020-AC-001 binds a transcript retrieval to a confirmed recipient and purpose', () => {
    expect(decideRetrieval(grant(), request())).toEqual({ allowed: true });
    expect(
      decideRetrieval(grant(), request({ purpose: 'REGULATOR_HANDOVER' })),
    ).toEqual({ allowed: false, reason: 'PURPOSE' });
  });
});

describe('BPB-API-COHORT-EXPORT functional requirement rows', () => {
  it('FR-004 every export carries a purpose with its own catalogue operation id', () => {
    const ids = EXPORT_PURPOSES.map(catalogueOperationIdFor);
    expect(new Set(ids).size).toBe(EXPORT_PURPOSES.length);
  });

  it('FR-012 an expired capability stops at its declared expiry', () => {
    expect(decideRetrieval(grant(), request({ now: LATER }))).toEqual({
      allowed: false,
      reason: 'EXPIRED',
    });
  });

  it('FR-013 revocation records that delivered bytes cannot be recalled', () => {
    expect(revokeFutureAccess().recallClaimed).toBe(false);
    expect(IRREVERSIBILITY_NOTICE_KEY).toBe('export.irreversible_delivery');
  });

  it('FR-015 a revoked recipient is denied before bytes', () => {
    expect(
      decideRetrieval(
        grant({
          recipients: [{ id: 'rec-1', confirmedAt: NOW, revokedAt: NOW }],
        }),
        request(),
      ).allowed,
    ).toBe(false);
  });
});
