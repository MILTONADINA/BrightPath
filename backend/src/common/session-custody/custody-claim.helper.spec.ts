import {
  CUSTODY_REJECTION_COPY,
  evaluateCustodyClaim,
  verifyCustodyTrace,
} from './custody-claim.helper';

const FULL = {
  landedClauseIds: ['INV-SEC-022'],
  acceptedThreatModelIds: ['TM-NATIVE-001'],
  acceptedAdrIds: ['ADR-008'],
};
const NONE = {
  landedClauseIds: [],
  acceptedThreatModelIds: [],
  acceptedAdrIds: [],
};
const claim = (status?: string | null, evidenceIds: string[] = []) => ({
  source: 'profile:NATIVE_V1',
  design: 'refresh-only-secure-adapter',
  status,
  evidenceIds,
});

describe('BPA-SESSION-CUSTODY FR-001 / US-34.1 custody claim verifier', () => {
  it('FR-001: an ACCEPTED claim without INV-SEC-022, threat model and ADR fails with the missing-evidence reason', () => {
    const v = evaluateCustodyClaim(claim('ACCEPTED'), NONE);
    expect(v).toEqual({
      kind: 'rejected',
      source: 'profile:NATIVE_V1',
      design: 'refresh-only-secure-adapter',
      reason: 'missing_evidence',
      missing: ['clause_absent', 'threat_model_absent', 'adr_absent'],
    });
  });

  it('FR-001: citing an ADR id is not enough while the clause has not landed', () => {
    const v = evaluateCustodyClaim(
      claim('ACCEPTED', ['TM-NATIVE-001', 'ADR-008']),
      {
        ...FULL,
        landedClauseIds: ['INV-SEC-021'],
      },
    );
    expect(v.kind).toBe('rejected');
    expect(v.kind === 'rejected' && v.missing).toEqual(['clause_absent']);
  });

  it('FR-001: evidence that exists but is not cited does not accept the claim', () => {
    const v = evaluateCustodyClaim(claim('ACCEPTED', ['ADR-008']), FULL);
    expect(v.kind === 'rejected' && v.missing).toEqual(['threat_model_absent']);
  });

  it('FR-001: a fully evidenced ACCEPTED claim is accepted', () => {
    const v = evaluateCustodyClaim(
      claim('ACCEPTED', ['ADR-008', 'TM-NATIVE-001']),
      FULL,
    );
    expect(v).toMatchObject({
      kind: 'accepted',
      evidenceIds: ['ADR-008', 'TM-NATIVE-001'],
    });
  });

  it('FR-001: the same design stated as PROPOSED passes as a proposal', () => {
    expect(evaluateCustodyClaim(claim('PROPOSED'), NONE).kind).toBe('proposal');
  });

  it('US-34.1 edge: an omitted custody field is "no claim", never accepted', () => {
    for (const s of [undefined, null, '']) {
      expect(evaluateCustodyClaim(claim(s), FULL).kind).toBe('no_claim');
    }
  });

  it('US-34.1 edge: an unknown or lower-case status fails closed', () => {
    for (const s of ['accepted', 'APPROVED', 'ACCEPTED ']) {
      const v = evaluateCustodyClaim(claim(s), FULL);
      expect(v.kind === 'rejected' && v.reason).toBe('unknown_status');
    }
  });

  it('US-34.1: one rejected claim fails the whole trace and custody stays not accepted', () => {
    const t = verifyCustodyTrace(
      [claim('PROPOSED'), claim('ACCEPTED', ['ADR-008'])],
      NONE,
    );
    expect(t.ok).toBe(false);
    expect(t.custodyAccepted).toBe(false);
    expect(t.rejected).toHaveLength(1);
  });

  it('US-34.1: a trace of proposals passes and does not accept custody', () => {
    const t = verifyCustodyTrace([claim('PROPOSED'), claim(undefined)], NONE);
    expect(t).toMatchObject({ ok: true, custodyAccepted: false });
  });

  it('US-34.1 missing INV-SEC-022 evidence fails: refresh-only custody recorded as accepted is rejected while a proposal of the same design passes', () => {
    const accepted = claim('ACCEPTED', ['TM-NATIVE-001', 'ADR-008']);
    const t = verifyCustodyTrace([accepted, claim('PROPOSED')], {
      ...FULL,
      landedClauseIds: [],
    });
    expect(t.ok).toBe(false);
    expect(t.custodyAccepted).toBe(false);
    expect(t.rejected).toEqual([
      {
        kind: 'rejected',
        source: 'profile:NATIVE_V1',
        design: 'refresh-only-secure-adapter',
        reason: 'missing_evidence',
        missing: ['clause_absent'],
      },
    ]);
    expect(t.verdicts[1].kind).toBe('proposal');
  });

  it('US-34.1: operator copy names the clause and the next step, no value', () => {
    expect(CUSTODY_REJECTION_COPY).toContain('INV-SEC-022');
    expect(CUSTODY_REJECTION_COPY).toContain('Mark it PROPOSED');
  });
});
