import {
  claimableResidency,
  effectiveRuleValue,
  isSpecificEvidence,
  stripProtectedFields,
  type EffectiveRule,
} from './compliance-claim.policy';
import {
  evaluateEvidenceGate,
  type EvidenceRecord,
  type EvidenceRequirement,
} from './evidence-gate.policy';
import {
  missingMatrixFields,
  resolveMatrixEntry,
  type JurisdictionMatrixEntry,
} from './jurisdiction-matrix.policy';

/** Credited proofs for BP-LEGAL-001 (one title per row). */
const NOW = new Date('2026-11-10T00:00:00Z');
const entry = (
  over: Partial<JurisdictionMatrixEntry> = {},
): JurisdictionMatrixEntry => ({
  jurisdiction: 'ZZ',
  dataClass: 'staff.leave',
  version: 1,
  lawfulPurpose: 'leave administration',
  controllerRole: 'school',
  processorRole: 'platform',
  basis: 'contract',
  minimumFields: ['staff_id'],
  residency: 'in-country',
  transfer: 'none',
  rightsHandling: {
    access: 'a',
    export: 'e',
    correction: 'c',
    objection: 'o',
    erasure: 'x',
  },
  retention: 'per counsel matrix',
  legalHold: 'hold register',
  backupTreatment: 'age-out',
  incidentDeadline: 'per counsel matrix',
  approver: 'counsel-1',
  effectiveFrom: new Date('2026-01-01T00:00:00Z'),
  effectiveUntil: null,
  ...over,
});
const req: EvidenceRequirement = {
  requirementId: 'sms-dpa',
  kind: 'LEGAL',
  subject: 'acct-1',
};
const evidence: EvidenceRecord = {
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

describe('BP-LEGAL-001 legal matrix gating credited rows', () => {
  it('BP-LEGAL-001 FR-019: processing resolves only against a complete, approved, effective matrix entry with no defaulted field', () => {
    expect(missingMatrixFields(entry())).toEqual([]);
    expect(
      resolveMatrixEntry([entry()], 'ZZ', 'staff.leave', NOW)?.version,
    ).toBe(1);
    for (const field of [
      'approver',
      'retention',
      'incidentDeadline',
      'basis',
      'backupTreatment',
    ] as const) {
      expect(missingMatrixFields(entry({ [field]: '' }))).toEqual([field]);
      expect(
        resolveMatrixEntry(
          [entry({ [field]: '  ' })],
          'ZZ',
          'staff.leave',
          NOW,
        ),
      ).toBeNull();
    }
    expect(
      missingMatrixFields(
        entry({
          rightsHandling: {
            access: 'a',
            export: 'e',
            correction: '',
            objection: 'o',
            erasure: 'x',
          },
        }),
      ),
    ).toEqual(['rightsHandling.correction']);
    expect(
      resolveMatrixEntry(
        [entry({ effectiveUntil: new Date('2026-06-01T00:00:00Z') })],
        'ZZ',
        'staff.leave',
        NOW,
      ),
    ).toBeNull();
  });

  it('BP-LEGAL-001 FR-020: each evidence defect blocks only the dependent capability while reconciliation stays available', () => {
    const decide = (records: EvidenceRecord[]) =>
      evaluateEvidenceGate('sms.send', [req], records, NOW);
    expect(decide([evidence]).newEffectsAllowed).toBe(true);
    const cases: [EvidenceRecord[], string][] = [
      [[], 'MISSING'],
      [[{ ...evidence, validUntil: NOW }], 'EXPIRED'],
      [[{ ...evidence, environment: 'SANDBOX' }], 'SANDBOX_ONLY'],
      [[{ ...evidence, healthy: false }], 'UNHEALTHY'],
      [[{ ...evidence, verified: false }], 'UNVERIFIED'],
      [[{ ...evidence, revoked: true }], 'REVOKED'],
      [[{ ...evidence, subject: 'acct-2' }], 'SUBJECT_MISMATCH'],
      [[evidence, { ...evidence, subject: 'acct-9' }], 'CONTRADICTORY'],
    ];
    for (const [records, defect] of cases) {
      const d = decide(records);
      expect(d.newEffectsAllowed).toBe(false);
      expect(d.reconciliationAllowed).toBe(true);
      expect(d.defects[0].defect).toBe(defect);
    }
    const unrelated = evaluateEvidenceGate(
      'email.send',
      [{ ...req, requirementId: 'mail-dpa' }],
      [{ ...evidence, requirementId: 'mail-dpa' }],
      NOW,
    );
    expect(unrelated.newEffectsAllowed).toBe(true);
  });

  it('BP-LEGAL-001 FR-021: law names, wildcards, region changes and sample constants prove nothing and protected fields are stripped', () => {
    for (const generic of ['GDPR', 'POPIA', '*.school.org', ''])
      expect(isSpecificEvidence(generic)).toBe(false);
    expect(isSpecificEvidence('DPA-17-signed-2026-11-02')).toBe(true);
    expect(
      claimableResidency('af-south-1', {
        migratedRegion: null,
        receiptId: null,
      }),
    ).toBeNull();
    expect(
      claimableResidency('af-south-1', {
        migratedRegion: 'af-south-1',
        receiptId: 'rc-1',
      }),
    ).toBe('af-south-1');
    const rule: EffectiveRule = {
      kind: 'LEAVE',
      scope: { country: 'ZZ', employer: 'emp-1' },
      value: 21,
      effectiveFrom: new Date('2026-01-01T00:00:00Z'),
      effectiveUntil: null,
      approvedBy: 'counsel-1',
    };
    expect(
      effectiveRuleValue(
        [],
        'LEAVE',
        { country: 'ZZ', employer: 'emp-1' },
        NOW,
      ),
    ).toBeNull();
    expect(
      effectiveRuleValue(
        [rule],
        'LEAVE',
        { country: 'ZZ', employer: 'emp-2' },
        NOW,
      ),
    ).toBeNull();
    expect(
      effectiveRuleValue(
        [{ ...rule, approvedBy: '' }],
        'LEAVE',
        { country: 'ZZ', employer: 'emp-1' },
        NOW,
      ),
    ).toBeNull();
    expect(
      effectiveRuleValue(
        [rule],
        'LEAVE',
        { country: 'ZZ', employer: 'emp-1' },
        NOW,
      ),
    ).toBe(21);
    const packet = { name: 'N', religion: 'r', health: 'h' };
    expect(
      stripProtectedFields(packet, ['religion', 'health'], new Set()),
    ).toEqual({ name: 'N' });
    expect(
      stripProtectedFields(packet, ['religion', 'health'], new Set(['health'])),
    ).toEqual({ name: 'N', health: 'h' });
  });
});
