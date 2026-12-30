import {
  evaluateEvidenceGate,
  type EvidenceRecord,
} from './evidence-gate.policy';

describe('evidence gate contradictions', () => {
  it('rejects two records for one requirement that name different environments', () => {
    const now = new Date('2026-06-01T00:00:00Z');
    const base: EvidenceRecord = {
      requirementId: 'req-1',
      kind: 'LEGAL',
      environment: 'PRODUCTION',
      validFrom: new Date('2026-01-01T00:00:00Z'),
      validUntil: null,
      verified: true,
      healthy: true,
      revoked: false,
      subject: 'provider-1',
    };
    const decision = evaluateEvidenceGate(
      'cap-1',
      [{ requirementId: 'req-1', kind: 'LEGAL', subject: 'provider-1' }],
      [base, { ...base, environment: 'SANDBOX' }],
      now,
    );
    expect(decision.newEffectsAllowed).toBe(false);
    expect(decision.defects).toEqual([
      { requirementId: 'req-1', defect: 'CONTRADICTORY' },
    ]);
  });
});
