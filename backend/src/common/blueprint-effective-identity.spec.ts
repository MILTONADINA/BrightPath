// Feature 35 rows US-35.1, FR-001, FR-002, FR-003, FR-004.
// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
import {
  type BlueprintApprovalRecord,
  type BlueprintCandidate,
  type ReconciliationManifestInput,
  evaluateAuthorityEvidence,
  evaluateAuthorityOverride,
  evaluateBlueprintEffectiveness,
  evaluateReconciliationManifest,
  routeMaterialConflict,
} from './blueprint-effective-identity.helper';
import {
  gitBlobId,
  sha256Digest,
} from './graph-surface-contracts-policy-helper';

const NOW = new Date('2026-11-10T12:00:00.000Z');
const BYTES = '# BLUEPRINT\napproved text\n';
const COMMIT = 'a'.repeat(40);
const SIGNERS = [
  { signerId: 'owner-key-1', validFrom: new Date('2026-01-01T00:00:00Z') },
];

const approvalFor = (
  bytes: string,
  over: Partial<BlueprintApprovalRecord> = {},
): BlueprintApprovalRecord => ({
  approvalRef: 'APPROVAL-1',
  bytesDigest: sha256Digest(bytes),
  blobSha: gitBlobId(bytes),
  commitSha: COMMIT,
  signerId: 'owner-key-1',
  effectiveFrom: new Date('2026-11-01T00:00:00Z'),
  ...over,
});
const PREVIOUS = approvalFor('# BLUEPRINT\nprevious\n', {
  approvalRef: 'APPROVAL-0',
});

const candidate = (
  bytes: string,
  over: Partial<BlueprintCandidate> = {},
): BlueprintCandidate => ({
  bytes,
  blobSha: gitBlobId(bytes),
  commitSha: COMMIT,
  signerId: 'owner-key-1',
  ...over,
});

describe('BPA-SURFACE-CONTRACTS D3', () => {
  it('BP-BLUEPRINT-0001-AC-001: one changed byte leaves the replacement ineffective', () => {
    const ok = evaluateBlueprintEffectiveness({
      candidate: candidate(BYTES),
      approval: approvalFor(BYTES),
      authorizedSigners: SIGNERS,
      previousEffective: PREVIOUS,
      now: NOW,
    });
    expect(ok.candidateEffective).toBe(true);
    expect(ok.effective?.approvalRef).toBe('APPROVAL-1');

    const changed = BYTES.replace('approved', 'appRoved');
    const byte = evaluateBlueprintEffectiveness({
      candidate: candidate(changed, { claimedVersion: 'v99-final' }),
      approval: approvalFor(BYTES),
      authorizedSigners: SIGNERS,
      previousEffective: PREVIOUS,
      now: NOW,
    });
    expect(byte.candidateEffective).toBe(false);
    expect(byte.supersessionRefused).toBe(true);
    expect(byte.effective).toBe(PREVIOUS);
    expect(byte.reasons).toEqual(
      expect.arrayContaining([
        'blueprint_bytes_mismatch',
        'blueprint_blob_mismatch',
      ]),
    );

    const commit = evaluateBlueprintEffectiveness({
      candidate: candidate(BYTES, { commitSha: 'b'.repeat(40) }),
      approval: approvalFor(BYTES),
      authorizedSigners: SIGNERS,
      previousEffective: PREVIOUS,
      now: NOW,
    });
    expect(commit.reasons).toEqual(['blueprint_commit_mismatch']);
    expect(commit.effective).toBe(PREVIOUS);

    const signer = evaluateBlueprintEffectiveness({
      candidate: candidate(BYTES, { signerId: 'engineer-key' }),
      approval: approvalFor(BYTES, { signerId: 'engineer-key' }),
      authorizedSigners: SIGNERS,
      previousEffective: PREVIOUS,
      now: NOW,
    });
    expect(signer.reasons).toEqual(['blueprint_signer_unauthorized']);
    expect(signer.effective).toBe(PREVIOUS);
  });

  it('BP-BLUEPRINT-0002-AC-001: stale ledger, missing trace or objection blocks authority', () => {
    const digest = sha256Digest(BYTES);
    const base: ReconciliationManifestInput = {
      spans: [{ id: 'S1', reviewedDigest: digest, currentDigest: digest }],
      traces: [{ id: 'T1', target: 'FR-001', targetExists: true }],
      objections: [{ id: 'O1', text: 'resolved concern', resolvedBy: 'owner' }],
      receipts: [
        {
          id: 'R1',
          profileId: 'FIRST_SCHOOL_PORTAL_V1',
          effectiveDate: '2026-11-01',
          documentDigest: digest,
        },
      ],
      expectedProfileId: 'FIRST_SCHOOL_PORTAL_V1',
      expectedEffectiveDate: '2026-11-01',
      documentDigest: digest,
    };
    expect(evaluateReconciliationManifest(base).admitAnchor).toBe(true);

    const bad = evaluateReconciliationManifest({
      ...base,
      spans: [
        {
          id: 'S1',
          reviewedDigest: digest,
          currentDigest: sha256Digest('drift'),
        },
      ],
      traces: [{ id: 'T2', target: 'FR-404', targetExists: false }],
      objections: [{ id: 'O2', text: 'open privacy objection' }],
      receipts: [
        {
          id: 'R2',
          profileId: 'OTHER_PROFILE',
          effectiveDate: '2026-11-01',
          documentDigest: digest,
        },
        {
          id: 'R3',
          profileId: 'FIRST_SCHOOL_PORTAL_V1',
          effectiveDate: '2026-10-01',
          documentDigest: digest,
        },
      ],
    });
    expect(bad.admitAnchor).toBe(false);
    expect(bad.authorizingReceipt).toBeNull();
    expect(bad.preservedObjections).toEqual([
      { id: 'O2', text: 'open privacy objection' },
    ]);
    expect(bad.findings.map((f) => f.reason)).toEqual([
      'manifest_span_stale',
      'manifest_trace_missing',
      'manifest_objection_unresolved',
      'receipt_wrong_profile',
      'receipt_wrong_date',
      'receipt_missing',
    ]);

    const routed = routeMaterialConflict(
      ['D4', 'D3'],
      [
        { id: 'spec', phase: 'D1' },
        { id: 'helper', phase: 'D3' },
        { id: 'journey', phase: 'D5' },
      ],
    );
    expect(routed.earliestAffectedPhase).toBe('D3');
    expect(routed.returned).toEqual([
      { id: 'helper', from: 'D3', to: 'D3' },
      { id: 'journey', from: 'D5', to: 'D3' },
    ]);
    expect(routed.unaffected).toEqual(['spec']);

    for (const domain of ['owner', 'legal', 'privacy', 'safety'] as const) {
      expect(
        evaluateAuthorityOverride({
          deciderDomain: 'engineering',
          delegatedCompetence: [],
          overridesDomain: domain,
        }).allowed,
      ).toBe(false);
    }
  });
});

describe('FR-001 Blueprint effective only with exact bytes, blob/commit and authorized signer', () => {
  it('refuses a signer outside its validity window and a not-yet-effective approval', () => {
    const expired = [
      {
        signerId: 'owner-key-1',
        validFrom: new Date('2026-01-01T00:00:00Z'),
        validUntil: new Date('2026-06-01T00:00:00Z'),
      },
    ];
    const v = evaluateBlueprintEffectiveness({
      candidate: candidate(BYTES),
      approval: approvalFor(BYTES),
      authorizedSigners: expired,
      previousEffective: null,
      now: NOW,
    });
    expect(v.reasons).toEqual(['blueprint_signer_unauthorized']);
    expect(v.effective).toBeNull();
    const future = evaluateBlueprintEffectiveness({
      candidate: candidate(BYTES),
      approval: approvalFor(BYTES, {
        effectiveFrom: new Date('2026-12-01T00:00:00Z'),
      }),
      authorizedSigners: SIGNERS,
      previousEffective: PREVIOUS,
      now: NOW,
    });
    expect(future.reasons).toEqual(['blueprint_not_yet_effective']);
  });

  it('refuses a candidate whose reported blob id disagrees with its bytes', () => {
    const v = evaluateBlueprintEffectiveness({
      candidate: candidate(BYTES, { blobSha: 'c'.repeat(40) }),
      approval: approvalFor(BYTES, { blobSha: 'c'.repeat(40) }),
      authorizedSigners: SIGNERS,
      previousEffective: PREVIOUS,
      now: NOW,
    });
    expect(v.reasons).toContain('blueprint_blob_mismatch');
  });
});

describe('FR-002 mutable version string, header or date is never evidence', () => {
  it('refuses mutable evidence kinds and requires one immutable kind', () => {
    expect(
      evaluateAuthorityEvidence([{ kind: 'version_string', ref: 'v2' }])
        .accepted,
    ).toBe(false);
    expect(
      evaluateAuthorityEvidence([
        { kind: 'header', ref: 'Status: Approved' },
        { kind: 'bytes_digest', ref: 'x' },
      ]).accepted,
    ).toBe(false);
    expect(
      evaluateAuthorityEvidence([{ kind: 'date', ref: '2026-11-10' }])
        .findings[0].reason,
    ).toBe('mutable_authority_evidence');
    expect(
      evaluateAuthorityEvidence([
        { kind: 'bytes_digest', ref: 'x' },
        { kind: 'signed_receipt', ref: 'r' },
      ]).accepted,
    ).toBe(true);
    expect(evaluateAuthorityEvidence([]).accepted).toBe(false);
  });
});

describe('FR-003 manifest receipt for the wrong document never authorizes', () => {
  it('rejects a receipt bound to a different document digest', () => {
    const d = sha256Digest(BYTES);
    const v = evaluateReconciliationManifest({
      spans: [],
      traces: [],
      objections: [],
      receipts: [
        {
          id: 'R',
          profileId: 'P',
          effectiveDate: '2026-11-01',
          documentDigest: sha256Digest('other'),
        },
      ],
      expectedProfileId: 'P',
      expectedEffectiveDate: '2026-11-01',
      documentDigest: d,
    });
    expect(v.admitAnchor).toBe(false);
    expect(v.findings.map((f) => f.reason)).toEqual([
      'receipt_wrong_document',
      'receipt_missing',
    ]);
  });
});

describe('FR-004 conflict routing and delegated competence', () => {
  it('leaves everything unaffected without a conflict and honours explicit delegation', () => {
    expect(
      routeMaterialConflict([], [{ id: 'a', phase: 'D2' }]).returned,
    ).toEqual([]);
    expect(
      evaluateAuthorityOverride({
        deciderDomain: 'engineering',
        delegatedCompetence: ['privacy'],
        overridesDomain: 'privacy',
      }).allowed,
    ).toBe(true);
    expect(
      evaluateAuthorityOverride({
        deciderDomain: 'engineering',
        delegatedCompetence: [],
        overridesDomain: 'engineering',
      }).allowed,
    ).toBe(true);
    expect(
      evaluateAuthorityOverride({
        deciderDomain: 'legal',
        delegatedCompetence: [],
        overridesDomain: 'safety',
      }).findings[0].reason,
    ).toBe('authority_outside_competence');
  });
});

describe('US-35.1 know exactly which Blueprint and ledger are effective', () => {
  it('one changed byte with the approval reference kept is ineffective; the previous document stays effective', () => {
    const replaced = `${BYTES} `;
    const v = evaluateBlueprintEffectiveness({
      candidate: candidate(replaced, { claimedVersion: 'APPROVAL-1' }),
      approval: approvalFor(BYTES),
      authorizedSigners: SIGNERS,
      previousEffective: PREVIOUS,
      now: NOW,
    });
    expect(v.candidateEffective).toBe(false);
    expect(v.effective?.approvalRef).toBe('APPROVAL-0');
  });
});
