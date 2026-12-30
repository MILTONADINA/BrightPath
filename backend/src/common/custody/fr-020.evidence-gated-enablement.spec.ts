import {
  EvidenceRecord,
  EvidenceRequirement,
  evaluateEvidenceGate,
} from './evidence-gate.policy';

const now = new Date('2026-11-10T00:00:00Z');
const req: EvidenceRequirement = {
  requirementId: 'sms-dpa',
  kind: 'LEGAL',
  subject: 'acct-1',
};
const good: EvidenceRecord = {
  requirementId: 'sms-dpa',
  kind: 'LEGAL',
  environment: 'PRODUCTION',
  validFrom: new Date('2026-01-01T00:00:00Z'),
  validUntil: new Date('2027-01-01T00:00:00Z'),
  verified: true,
  healthy: true,
  revoked: false,
  subject: 'acct-1',
};
const gate = (records: EvidenceRecord[], reqs = [req]) =>
  evaluateEvidenceGate('sms.send', reqs, records, now);

describe('FR-020 evidence-gated capability enablement', () => {
  it('allows new effects only with complete current evidence', () => {
    expect(gate([good]).newEffectsAllowed).toBe(true);
  });

  it.each<[string, EvidenceRecord[], string]>([
    ['missing', [], 'MISSING'],
    ['expired', [{ ...good, validUntil: now }], 'EXPIRED'],
    [
      'not yet valid',
      [{ ...good, validFrom: new Date('2027-01-01') }],
      'NOT_YET_VALID',
    ],
    ['sandbox-only', [{ ...good, environment: 'SANDBOX' }], 'SANDBOX_ONLY'],
    ['unverified', [{ ...good, verified: false }], 'UNVERIFIED'],
    ['unhealthy', [{ ...good, healthy: false }], 'UNHEALTHY'],
    ['revoked', [{ ...good, revoked: true }], 'REVOKED'],
    ['account mismatch', [{ ...good, subject: 'acct-2' }], 'SUBJECT_MISMATCH'],
    ['contradictory', [good, { ...good, subject: 'acct-2' }], 'CONTRADICTORY'],
  ])('blocks new effects when evidence is %s', (_label, records, defect) => {
    const d = gate(records);
    expect(d.newEffectsAllowed).toBe(false);
    expect(d.defects[0].defect).toBe(defect);
  });

  it('always leaves reconciliation available', () => {
    expect(gate([]).reconciliationAllowed).toBe(true);
  });

  it('a capability with no declared requirements cannot enable', () => {
    expect(gate([good], []).newEffectsAllowed).toBe(false);
  });

  it('a defect blocks only the dependent capability', () => {
    const other = evaluateEvidenceGate(
      'email.send',
      [{ requirementId: 'email-dpa', kind: 'LEGAL', subject: 'acct-1' }],
      [{ ...good, requirementId: 'email-dpa' }],
      now,
    );
    expect(gate([]).newEffectsAllowed).toBe(false);
    expect(other.newEffectsAllowed).toBe(true);
  });
});
