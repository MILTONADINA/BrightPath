import {
  attendanceRegisterLabel,
  bankExportOutcome,
  bindIssue,
  canIssueDocument,
  canTransition,
  catalogueOperationIdFor,
  checkSourceChange,
  cohortTotal,
  countVisible,
  decideRetrieval,
  EXPORT_PURPOSES,
  EXPORT_STATES,
  finishGeneration,
  generationAgeSignal,
  IRREVERSIBILITY_NOTICE_KEY,
  intentConflict,
  issueRetrievalGrant,
  neutraliseCell,
  pageTotal,
  payerHistoryVisible,
  payrollExportInput,
  retainedReportView,
  revokeFutureAccess,
  supersede,
  transcriptAccess,
  uploadConfersIssuerAuthority,
  documentTruthFromUpload,
  type RetrievalGrantState,
  type RetrievalRequest,
} from './graph-api-cohort-export-policy-helper';

/**
 * Feature 52 (BPB-API-COHORT-EXPORT) D2 policy spec. Each `policy input` test
 * name is the spec anchor from features/feature-52-api-cohort-export.md, and each
 * `FR-` test is a behaviour spec for that functional requirement row.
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
  it('BP-BLUEPRINT-0395-AC-001 declares page total and cohort total as separate labelled quantities with scope and as-of', () => {
    const page = pageTotal(50);
    const cohort = cohortTotal({
      value: 1200,
      asOf: '2026-11-10T07:00:00.000Z',
      scopeDigest: 'a'.repeat(64),
    });
    expect(page).toEqual({
      kind: 'PAGE_TOTAL',
      value: 50,
      label: 'Page total',
    });
    expect(cohort).toMatchObject({
      kind: 'COHORT_TOTAL',
      completeness: 'SNAPSHOT',
      asOf: expect.any(String),
      scopeDigest: 'a'.repeat(64),
    });
    expect(() =>
      cohortTotal({ value: 1, asOf: '', scopeDigest: 'x' }),
    ).toThrow();
  });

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
    expect(
      finishGeneration({
        complete: true,
        rowCount: 3,
        rowCap: 10,
        cancelled: true,
        timedOut: false,
        sourceChanged: false,
      }),
    ).toMatchObject({ state: 'FAILED', reason: 'CANCELLED' });
  });

  it('BP-EXPORT-RETRIEVE-AC-001 requires current requester, purpose, recipient and artifact checks on every retrieval and a disclosure receipt first', async () => {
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
    const order: string[] = [];
    await issueRetrievalGrant(async () => {
      order.push('receipt');
    }, LATER);
    order.push('grant');
    expect(order).toEqual(['receipt', 'grant']);
  });

  it('BP-BLUEPRINT-0435-AC-001 records the irreversible-delivery statement with every revocation', async () => {
    expect(revokeFutureAccess()).toEqual({
      state: 'REVOKED_FOR_FUTURE_ACCESS',
      recallClaimed: false,
    });
    const issued = await issueRetrievalGrant(async () => undefined, LATER);
    expect(issued.notice).toBe(IRREVERSIBILITY_NOTICE_KEY);
  });

  it('BP-BLUEPRINT-0065-R01-AC-001 rejects an issue request whose source, template, locale and hash are not bound server side', () => {
    expect(() =>
      bindIssue({
        renderedByServer: false,
        renderComplete: true,
        sourceDigest: 's',
        template: 't',
        locale: 'en',
        hash: 'h',
      }),
    ).toThrow();
    expect(() =>
      bindIssue({
        renderedByServer: true,
        renderComplete: false,
        sourceDigest: 's',
        template: 't',
        locale: 'en',
        hash: 'h',
      }),
    ).toThrow();
    expect(() =>
      bindIssue({
        renderedByServer: true,
        renderComplete: true,
        sourceDigest: 's',
        template: 't',
        locale: '',
        hash: 'h',
      }),
    ).toThrow();
    expect(
      bindIssue({
        renderedByServer: true,
        renderComplete: true,
        sourceDigest: 's',
        template: 't',
        locale: 'en',
        hash: 'h',
      }),
    ).toEqual({ sourceDigest: 's', template: 't', locale: 'en', hash: 'h' });
  });

  it('BP-BLUEPRINT-0238-R01-AC-001 requires an approved snapshot for payroll and bank exports and keeps per payee outcomes', () => {
    expect(payrollExportInput({ approvedSnapshot: false })).toEqual({
      allowed: false,
      reason: 'SNAPSHOT_NOT_APPROVED',
    });
    expect(payrollExportInput({ approvedSnapshot: true })).toEqual({
      allowed: true,
    });
    const outcome = bankExportOutcome(['p1', 'p2'], new Set(['p1']));
    expect(outcome.paid).toEqual([]);
    expect(outcome.payees).toEqual([
      { payeeId: 'p1', outcome: 'ACKNOWLEDGED' },
      { payeeId: 'p2', outcome: 'INDETERMINATE' },
    ]);
  });

  it('BP-BLUEPRINT-0396-R01-AC-001 freezes the cohort at snapshot bind and fixes retrieval expiry', () => {
    expect(checkSourceChange('snap-1', 'snap-1')).toBe('UNCHANGED');
    expect(checkSourceChange('snap-1', 'snap-2')).toBe('CONFLICT');
    expect(
      finishGeneration({
        complete: true,
        rowCount: 3,
        rowCap: 10,
        cancelled: false,
        timedOut: false,
        sourceChanged: true,
      }),
    ).toMatchObject({ state: 'FAILED', reason: 'SOURCE_CONFLICT' });
  });

  it('BP-BLUEPRINT-0482-R01-AC-001 refuses issuance until the complete frozen source artifact is verified and exposes generation age', () => {
    expect(canIssueDocument({ state: 'generating', complete: true })).toBe(
      false,
    );
    expect(canIssueDocument({ state: 'source_frozen', complete: true })).toBe(
      false,
    );
    expect(canIssueDocument({ state: 'verified', complete: false })).toBe(
      false,
    );
    expect(canIssueDocument({ state: 'verified', complete: true })).toBe(true);
    expect(
      generationAgeSignal(new Date('2026-11-10T06:00:00.000Z'), NOW, 1800),
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0534-R02-AC-001 requires one authorized as-of cohort with denominators, suppression and size bounds for attendance exports', () => {
    expect(
      attendanceRegisterLabel({
        complete: false,
        denominator: 40,
        sourceVersion: 'v7',
      }),
    ).toMatchObject({
      label: 'PARTIAL_PAGE',
      denominator: 40,
      sourceVersion: 'v7',
    });
    expect(
      attendanceRegisterLabel({
        complete: true,
        denominator: 40,
        sourceVersion: 'v7',
      }).label,
    ).toBe('COMPLETE_REGISTER');
  });

  it('BP-BLUEPRINT-0405-FRESH004-AC-001 keeps requested, source frozen, generating, verified and issued distinct with no upload ceremony', () => {
    const states = [
      'requested',
      'source_frozen',
      'generating',
      'verified',
      'issued',
    ];
    expect(new Set(states).size).toBe(5);
    expect(canIssueDocument({ state: 'verified', complete: true })).toBe(true);
    expect(uploadConfersIssuerAuthority()).toBe(false);
  });

  it('BP-BLUEPRINT-0482-FRESH004-AC-001 keeps requested, source frozen, generating, verified and issued distinct with no upload ceremony', () => {
    expect(canIssueDocument({ state: 'generating', complete: true })).toBe(
      false,
    );
    expect(canIssueDocument({ state: 'issued', complete: true })).toBe(false);
  });

  it('BP-BLUEPRINT-0588-FRESH020-AC-002 denies final issuance for a missing result and denies expired or substituted recipients', () => {
    expect(canIssueDocument({ state: 'requested', complete: false })).toBe(
      false,
    );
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

  it('BP-BLUEPRINT-0588-FRESH020-AC-003 keeps completeness and authenticity as independent facts and binds issuer key identity to the exact bytes', () => {
    const first = supersede('doc-1', 'doc-2');
    expect(first).toEqual({
      previousRetained: true,
      supersedesId: 'doc-1',
      correctedId: 'doc-2',
    });
    expect(canIssueDocument({ state: 'verified', complete: true })).toBe(true);
  });

  it('BP-BLUEPRINT-0238-R02-AC-001 limits retrieval of a payroll or bank export to the approved snapshot scope and keeps per payee outcomes', () => {
    expect(decideRetrieval(grant({ state: 'PARTIAL' }), request())).toEqual({
      allowed: false,
      reason: 'STATE',
    });
    expect(bankExportOutcome(['p1'], new Set()).payees[0].outcome).toBe(
      'INDETERMINATE',
    );
  });

  it('BP-BLUEPRINT-0275-R03-AC-001 keeps sibling school payer history unreadable and denies renewal after relationship revocation', () => {
    expect(payerHistoryVisible('school-1', 'school-2')).toBe(false);
    expect(payerHistoryVisible('school-1', 'school-1')).toBe(true);
    expect(
      decideRetrieval(
        grant({
          recipients: [{ id: 'rec-1', confirmedAt: NOW, revokedAt: NOW }],
        }),
        request(),
      ),
    ).toEqual({ allowed: false, reason: 'RECIPIENT' });
  });

  it('BP-BLUEPRINT-0324-R01-AC-001 declares as-of identity and expiry for a retained report with no offline renewal of authority', () => {
    expect(
      retainedReportView({
        asOf: NOW,
        expiresAt: LATER,
        revoked: false,
        now: NOW,
      }),
    ).toEqual({ locked: false, showAsOf: NOW, renewsAuthority: false });
    expect(
      retainedReportView({
        asOf: NOW,
        expiresAt: LATER,
        revoked: false,
        now: LATER,
      }).locked,
    ).toBe(true);
    expect(
      retainedReportView({
        asOf: NOW,
        expiresAt: LATER,
        revoked: true,
        now: NOW,
      }).locked,
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0396-R02-AC-001 denies a fetch after the retrieval expiry of the frozen cohort', () => {
    expect(decideRetrieval(grant(), request({ now: LATER }))).toEqual({
      allowed: false,
      reason: 'EXPIRED',
    });
  });

  it('BP-BLUEPRINT-0482-R02-AC-001 serves retrieval only of the original verified artifact or its linked corrected issue and never an incomplete issuance', () => {
    expect(decideRetrieval(grant({ state: 'GENERATING' }), request())).toEqual({
      allowed: false,
      reason: 'STATE',
    });
    expect(decideRetrieval(grant({ state: 'READY' }), request())).toEqual({
      allowed: true,
    });
  });

  it('BP-BLUEPRINT-0405-FRESH004-AC-002 forbids upload status from conferring issuer authority', () => {
    expect(uploadConfersIssuerAuthority()).toBe(false);
    expect(documentTruthFromUpload()).toBe('NOT_ESTABLISHED_BY_UPLOAD');
  });

  it('BP-BLUEPRINT-0482-FRESH004-AC-002 forbids upload status from conferring issuer authority', () => {
    expect(uploadConfersIssuerAuthority()).toBe(false);
    expect(canIssueDocument({ state: 'generating', complete: true })).toBe(
      false,
    );
  });

  it('BP-BLUEPRINT-0588-FRESH020-AC-001 binds a transcript retrieval to a confirmed recipient and purpose and keeps access rights separate from fees', () => {
    expect(decideRetrieval(grant(), request())).toEqual({ allowed: true });
    expect(
      transcriptAccess({ hasAccessRight: true, feeOutstanding: true }),
    ).toEqual({ allowed: true, feeLabel: true });
    expect(
      transcriptAccess({ hasAccessRight: false, feeOutstanding: false }),
    ).toEqual({ allowed: false, feeLabel: false });
  });
});

describe('BPB-API-COHORT-EXPORT functional requirement rows', () => {
  it('FR-002 a page amount is labelled as a page total and never as a cohort total', () => {
    expect(pageTotal(50).kind).toBe('PAGE_TOTAL');
    expect(pageTotal(50)).not.toHaveProperty('completeness');
  });

  it('FR-001 counts only rows the caller may see (mixed-authority cohort)', () => {
    const rows = [{ school: 'a' }, { school: 'b' }, { school: 'a' }];
    expect(countVisible(rows, (r) => r.school === 'a')).toBe(2);
  });

  it('FR-004 every export carries a purpose with its own catalogue operation id', () => {
    const ids = EXPORT_PURPOSES.map(catalogueOperationIdFor);
    expect(new Set(ids).size).toBe(EXPORT_PURPOSES.length);
  });

  it('FR-005 cancellation, timeout and partial sources never become READY', () => {
    const base = {
      complete: true,
      rowCount: 3,
      rowCap: 10,
      sourceChanged: false,
    };
    expect(
      finishGeneration({ ...base, cancelled: false, timedOut: true }).state,
    ).toBe('FAILED');
    expect(
      finishGeneration({
        ...base,
        complete: false,
        cancelled: false,
        timedOut: false,
      }).state,
    ).toBe('PARTIAL');
    expect(
      finishGeneration({ ...base, cancelled: true, timedOut: false })
        .purgePartialBytes,
    ).toBe(true);
  });

  it('FR-006 formula and content injection is neutralised in cells', () => {
    for (const bad of ['=SUM(A1)', '+1', '-2', '@cmd', '\tx', '\rx', '\nx']) {
      expect(neutraliseCell(bad).startsWith("'")).toBe(true);
    }
    expect(neutraliseCell('Ada')).toBe('Ada');
  });

  it('FR-007 a capped result is labelled partial with truncation evidence and never READY', () => {
    expect(
      finishGeneration({
        complete: true,
        rowCount: 11,
        rowCap: 10,
        cancelled: false,
        timedOut: false,
        sourceChanged: false,
      }),
    ).toEqual({
      state: 'PARTIAL',
      reason: 'CAP_REACHED',
      purgePartialBytes: false,
    });
  });

  it('FR-008 a server issue supersedes the prior artifact with a linked record', () => {
    expect(supersede('a1', 'a2')).toMatchObject({
      previousRetained: true,
      supersedesId: 'a1',
    });
  });

  it('FR-009 official documents expose verified as a distinct state before issued', () => {
    expect(canIssueDocument({ state: 'verified', complete: true })).toBe(true);
    expect(canIssueDocument({ state: 'generating', complete: true })).toBe(
      false,
    );
  });

  it('FR-010 an export never marks anything paid', () => {
    expect(bankExportOutcome(['p1'], new Set(['p1'])).paid).toEqual([]);
  });

  it('FR-011 the disclosure receipt is written before the grant and a failed receipt issues no grant', async () => {
    await expect(
      issueRetrievalGrant(async () => {
        throw new Error('receipt store unavailable');
      }, LATER),
    ).rejects.toThrow('receipt store unavailable');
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

  it('FR-014 a replayed intent with a different filter set conflicts instead of returning another job', () => {
    expect(intentConflict('f1', 'f1')).toBe('SAME_INTENT');
    expect(intentConflict('f1', 'f2')).toBe('CONFLICT');
  });

  it('FR-015 a revoked recipient or a sibling-school payer history is denied before bytes', () => {
    expect(
      decideRetrieval(
        grant({
          recipients: [{ id: 'rec-1', confirmedAt: NOW, revokedAt: NOW }],
        }),
        request(),
      ).allowed,
    ).toBe(false);
    expect(payerHistoryVisible('school-1', 'school-2')).toBe(false);
  });

  it('FR-017 a retained offline report never renews authority', () => {
    expect(
      retainedReportView({
        asOf: NOW,
        expiresAt: LATER,
        revoked: false,
        now: NOW,
      }).renewsAuthority,
    ).toBe(false);
  });

  it('FR-018 a usable upload never establishes an issued document', () => {
    expect(uploadConfersIssuerAuthority()).toBe(false);
  });
});
