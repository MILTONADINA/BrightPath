import {
  attendanceRegisterLabel,
  decideIssue,
  issuanceAgeSignal,
  officialDocumentStateFor,
  OFFICIAL_DOCUMENT_STATES,
  payrollExportAllowed,
  reconcileBankAcknowledgement,
  sealIssuedDocument,
  supersessionLink,
  verifyIssuedDocument,
  type IssueCandidate,
} from './cohort-export-issuance.helper';
import { issueBindingDigest } from './cohort-export-snapshot.helper';

const good: IssueCandidate = {
  origin: 'SERVER_RENDERER',
  render_complete: true,
  source_complete: true,
  all_results_published: true,
  state: 'VERIFIED',
  issuer_key_id: 'key-1',
};

describe('FR-008 no client or incomplete render is issued', () => {
  it('FR-008: a client-rendered PDF is refused', () => {
    expect(decideIssue({ ...good, origin: 'CLIENT' })).toBe('CLIENT_RENDERED');
  });

  it('FR-008: an incomplete renderer result is refused', () => {
    expect(decideIssue({ ...good, render_complete: false })).toBe(
      'RENDER_INCOMPLETE',
    );
  });

  it('FR-008: server issue binds source digest, template, locale and hash', () => {
    const b = {
      source_digest: 's',
      template_id: 't',
      template_version: '1',
      locale: 'en-KE',
      artifact_digest: 'a',
    };
    expect(issueBindingDigest(b)).not.toBe(
      issueBindingDigest({ ...b, locale: 'sw-KE' }),
    );
  });

  it('FR-008: a correction keeps the prior artifact and links supersession', () => {
    expect(supersessionLink('old', 'd1', 'd2')).toEqual({
      supersedes_id: 'old',
      prior_digest: 'd1',
      corrected_digest: 'd2',
    });
    expect(() => supersessionLink('old', 'd1', 'd1')).toThrow();
  });
});

describe('FR-009 official document states, age and signature binding', () => {
  it('FR-009: requested, source_frozen, generating, verified and issued are distinct', () => {
    expect(new Set(OFFICIAL_DOCUMENT_STATES).size).toBe(5);
    expect(
      ['REQUESTED', 'SNAPSHOT_BOUND', 'GENERATING', 'VERIFIED', 'READY'].map(
        officialDocumentStateFor,
      ),
    ).toEqual([
      'requested',
      'source_frozen',
      'generating',
      'verified',
      'issued',
    ]);
  });

  it('FR-009: an unpublished or missing result is never issued as final', () => {
    expect(decideIssue({ ...good, all_results_published: false })).toBe(
      'RESULT_UNPUBLISHED',
    );
    expect(decideIssue({ ...good, source_complete: false })).toBe(
      'SOURCE_PARTIAL',
    );
    expect(decideIssue({ ...good, state: 'GENERATING' })).toBe('NOT_VERIFIED');
    expect(decideIssue(good)).toBeNull();
  });

  it('FR-009: a stuck generation raises the age signal', () => {
    const changed = new Date('2026-11-10T00:00:00Z');
    expect(
      issuanceAgeSignal(changed, new Date('2026-11-10T01:00:00Z'), 900),
    ).toEqual({
      age_seconds: 3600,
      stuck: true,
    });
  });

  it('FR-009: issuance needs no upload, quarantine or scan step', () => {
    expect(
      decideIssue({
        ...good,
        upload_status: undefined,
        scan_status: undefined,
      }),
    ).toBeNull();
  });

  it('FR-009: verification stays truthful after rotation and revocation', () => {
    const issuedAt = new Date('2026-11-01T00:00:00Z');
    const seal = sealIssuedDocument('d'.repeat(64), 'key-1', issuedAt);
    const key = {
      key_id: 'key-1',
      valid_from: new Date('2026-01-01'),
      rotated_at: null,
      revoked_at: null,
    };
    expect(verifyIssuedDocument(seal, 'd'.repeat(64), [key], null)).toBe(
      'VALID',
    );
    expect(
      verifyIssuedDocument(
        seal,
        'd'.repeat(64),
        [{ ...key, rotated_at: new Date('2026-11-05') }],
        null,
      ),
    ).toBe('VALID_KEY_SINCE_ROTATED');
    expect(
      verifyIssuedDocument(
        seal,
        'd'.repeat(64),
        [{ ...key, revoked_at: new Date('2026-11-05') }],
        null,
      ),
    ).toBe('KEY_REVOKED_AFTER_ISSUE');
    expect(verifyIssuedDocument(seal, 'e'.repeat(64), [key], null)).toBe(
      'BYTES_MISMATCH',
    );
    expect(verifyIssuedDocument(seal, 'd'.repeat(64), [key], 'new-id')).toBe(
      'SUPERSEDED',
    );
  });
});

describe('FR-010 payroll, bank and attendance exports', () => {
  it('FR-010: only an approved snapshot produces a payroll or bank file', () => {
    expect(payrollExportAllowed('APPROVED')).toBe(true);
    expect(payrollExportAllowed('DRAFT')).toBe(false);
    expect(payrollExportAllowed(null)).toBe(false);
  });

  it('FR-010: export success marks nothing paid; partial acks stay indeterminate', () => {
    const out = reconcileBankAcknowledgement(
      ['p1', 'p2', 'p3'],
      new Map([
        ['p1', 'ACKNOWLEDGED' as const],
        ['p2', 'REJECTED' as const],
      ]),
    );
    expect(out.map((o) => o.outcome)).toEqual([
      'ACKNOWLEDGED',
      'REJECTED',
      'INDETERMINATE',
    ]);
    expect(out.every((o) => o.marked_paid === false)).toBe(true);
  });

  it('FR-010: a partial or stale attendance page is not a complete register', () => {
    const complete = {
      page_is_partial: false,
      page_is_stale: false,
      cohort_as_of: new Date(),
      denominator: 30,
      recorded_rows: 30,
      source_versions_bound: true,
    };
    expect(attendanceRegisterLabel(complete)).toBe('COMPLETE_REGISTER');
    expect(
      attendanceRegisterLabel({ ...complete, page_is_partial: true }),
    ).toBe('PARTIAL_NOT_A_REGISTER');
    expect(attendanceRegisterLabel({ ...complete, page_is_stale: true })).toBe(
      'PARTIAL_NOT_A_REGISTER',
    );
    expect(attendanceRegisterLabel({ ...complete, recorded_rows: 29 })).toBe(
      'PARTIAL_NOT_A_REGISTER',
    );
  });
});
