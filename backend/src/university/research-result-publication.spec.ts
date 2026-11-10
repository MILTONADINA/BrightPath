// BPB-RESEARCH-SUPERVISION FR-016 / FR-017 / US-77.9 / US-77.10 - result and publication.
import {
  containsPublicationClaim,
  evaluatePublicationRecord,
  evaluateResearchResult,
  projectAwardFromResearch,
} from './research-result-publication.helper';

const reason = {
  text: 'Design is sound for the stated question.',
  sourceRef: 'examination:decision-3',
};

describe('research supervision FR-016 and US-77.9 research result is not graduation', () => {
  const board = {
    issuerIsCurrentBoard: true,
    boardAuthorityActive: true,
    decisionRecorded: true,
    outcomeLabel: 'approved',
    reasons: [reason],
  };

  it('US-77.9 records only an immutable, source-bound result version and never edits a prior one', () => {
    const first = evaluateResearchResult([], board);
    expect(first).toEqual({ ok: true, version: 1, mutatesPrior: false });
    const superseding = evaluateResearchResult(
      [
        {
          version: 1,
          outcomeLabel: 'approved',
          reasons: [reason],
          issuedBy: 'board-1',
        },
      ],
      { ...board, outcomeLabel: 'rejected' },
    );
    expect(superseding).toEqual({ ok: true, version: 2, mutatesPrior: false });
  });

  it('FR-016 issues a result only from the current authorised board, after a decision, with cited reasons', () => {
    expect(
      evaluateResearchResult([], { ...board, issuerIsCurrentBoard: false }),
    ).toEqual({
      ok: false,
      code: 'AUTHORITY_MISSING',
    });
    expect(
      evaluateResearchResult([], { ...board, decisionRecorded: false }),
    ).toEqual({
      ok: false,
      code: 'OUTCOME_NOT_ISSUED',
    });
    expect(
      evaluateResearchResult([], {
        ...board,
        reasons: [{ text: 'ok', sourceRef: ' ' }],
      }),
    ).toEqual({
      ok: false,
      code: 'REASON_REQUIRED',
    });
  });

  it('US-77.9 grants no award when prerequisites are incomplete, even where the rule consumes the result', () => {
    expect(
      projectAwardFromResearch({ consumesResearchResult: true }, false),
    ).toEqual({
      awardGranted: false,
      reason: 'prerequisites_incomplete',
    });
  });

  it('FR-016 consumes the result only where the approved programme rule says so, and keeps the award pending with no rule', () => {
    expect(
      projectAwardFromResearch({ consumesResearchResult: false }, true),
    ).toEqual({
      awardGranted: false,
      reason: 'rule_does_not_consume',
    });
    expect(projectAwardFromResearch(null, true)).toEqual({
      awardGranted: false,
      reason: 'rule_not_configured',
    });
    expect(
      projectAwardFromResearch({ consumesResearchResult: true }, true),
    ).toEqual({
      awardGranted: true,
      reason: 'consumed_and_prerequisites_complete',
    });
  });
});

describe('research supervision FR-017 and US-77.10 publication provenance', () => {
  const base = {
    identifier: { kind: 'doi' as const, value: '10.1000/xyz123' },
    contributorRoles: ['author', 'corresponding author'],
    venue: 'Journal of Examples',
    verifiedSource: null,
    disclosureGrant: null,
  };

  it('US-77.10 labels an unverified DOI as unverified and claims no BrightPath publication or validation', () => {
    const verdict = evaluatePublicationRecord(base);
    expect(verdict).toEqual({
      ok: true,
      provenance: 'UNVERIFIED',
      label: 'Author-asserted; not verified by BrightPath',
      publicDisclosureAllowed: false,
    });
    if (!verdict.ok) return;
    expect(containsPublicationClaim(verdict.label)).toBe(false);
    expect(containsPublicationClaim('Published by BrightPath')).toBe(true);
  });

  it('FR-017 keeps the identifier and contributor roles and records a verified provenance only from a configured source', () => {
    const verdict = evaluatePublicationRecord({
      ...base,
      verifiedSource: 'Crossref',
    });
    expect(verdict).toMatchObject({
      ok: true,
      provenance: 'VERIFIED_BY_CONFIGURED_SOURCE',
      label: 'Verified by Crossref',
    });
  });

  it('FR-017 activates no public disclosure without its own purpose and audience grant', () => {
    expect(
      evaluatePublicationRecord({
        ...base,
        disclosureGrant: { purpose: 'public_disclosure', active: false },
      }),
    ).toMatchObject({ publicDisclosureAllowed: false });
    expect(
      evaluatePublicationRecord({
        ...base,
        disclosureGrant: { purpose: 'public_disclosure', active: true },
      }),
    ).toMatchObject({ publicDisclosureAllowed: true });
  });

  it('FR-017 refuses a malformed DOI', () => {
    expect(
      evaluatePublicationRecord({
        ...base,
        identifier: { kind: 'doi', value: 'not-a-doi' },
      }),
    ).toEqual({
      ok: false,
      code: 'IDENTIFIER_INVALID',
    });
  });
});
