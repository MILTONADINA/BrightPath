import {
  MUTATION_PROOF_TARGETS,
  TYPED_OFFLINE_REGISTER,
  TYPED_OFFLINE_SIGNALS,
  missingRehearsals,
  redactReceipt,
  rowActivationBlockers,
  signalDefects,
} from './release-global-ac.helper';

describe('FR-014 register applicability is honoured per row', () => {
  it('FR-014 the 0017 row has 001..012 PENDING and only 013 APPLIES', () => {
    const blockers = rowActivationBlockers('BP-BLUEPRINT-0017-001');
    expect(blockers).toHaveLength(12);
    expect(TYPED_OFFLINE_REGISTER['BP-BLUEPRINT-0017-001']['AC-013']).toBe(
      'APPLIES',
    );
  });

  it.each([
    'BP-RELEASE-MANIFEST-001',
    'BP-RELEASE-OPERATIONS-001',
    'BP-RELEASE-TCB-001',
  ])(
    'FR-014 %s: 007, 010..013 APPLIES; 001..006, 008, 009 PENDING block activation',
    (row) => {
      const cells = TYPED_OFFLINE_REGISTER[row];
      for (const a of [
        'AC-007',
        'AC-010',
        'AC-011',
        'AC-012',
        'AC-013',
      ] as const)
        expect(cells[a]).toBe('APPLIES');
      expect(rowActivationBlockers(row)).toEqual([
        'AC-001',
        'AC-002',
        'AC-003',
        'AC-004',
        'AC-005',
        'AC-006',
        'AC-008',
        'AC-009',
      ]);
    },
  );

  it('FR-014 an unknown row is not activatable', () => {
    expect(rowActivationBlockers('BP-NOPE')).toBe('UNKNOWN_ROW');
  });

  it('FR-014 AC-007 receipts are redacted to identifiers, outcome and reasons', () => {
    const redacted = redactReceipt({
      receipt_id: 'r1',
      intent_id: 'i1',
      action: 'ADMIT',
      result: 'REFUSED',
      reasons: ['BAD_SIGNATURE'],
      manifest_body: { secret: true },
      signatures: ['sig'],
      actor_user_id: 'u1',
    });
    expect(redacted).toEqual({
      receipt_id: 'r1',
      intent_id: 'i1',
      action: 'ADMIT',
      result: 'REFUSED',
      reasons: ['BAD_SIGNATURE'],
    });
  });

  it('FR-014 AC-011 every signal has owner, threshold and runbook', () => {
    expect(signalDefects(TYPED_OFFLINE_SIGNALS)).toEqual([]);
    expect(
      signalDefects([{ metric: 'x', owner: '', threshold: 't', runbook: 'r' }]),
    ).toEqual(['x']);
  });

  it('FR-014 AC-010 every rehearsal path must pass against a named topology', () => {
    expect(missingRehearsals([])).toEqual([
      'MIXED_VERSION_COEXISTENCE',
      'ROLLBACK',
      'FEATURE_DISABLE',
    ]);
    expect(
      missingRehearsals([
        {
          path: 'MIXED_VERSION_COEXISTENCE',
          topology_ref: 'local-replay',
          passed: true,
        },
        { path: 'ROLLBACK', topology_ref: 'local-replay', passed: true },
        { path: 'FEATURE_DISABLE', topology_ref: '', passed: true },
      ]),
    ).toEqual(['FEATURE_DISABLE']);
  });

  it('FR-014 AC-012 names the mutation-proof targets', () => {
    expect(MUTATION_PROOF_TARGETS).toHaveLength(5);
  });
});
