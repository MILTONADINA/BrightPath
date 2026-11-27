import {
  CONTRIBUTION_FAMILIES,
  type ContributionFamily,
  refusalAudit,
  validateFamilyReferences,
  verifyRelationship,
} from './graph-alumni-contribution-model-policy-helper';
import {
  lifecycleStateFor,
  projectInstants,
  projectOffer,
  reconcileFinanceClaim,
  taxTreatmentFor,
  verifyAcceptancePolicy,
} from '../alumni/alumni-contribution-model-rules.helper';

// Spec: features/feature-44-alumni-contribution-model.md (BP-BLUEPRINT-0695..0699).
describe('graph-alumni-contribution-model policy', () => {
  it('BP-BLUEPRINT-0695-AC-001 A service or in-kind offer is not settlement or custody', () => {
    for (const family of CONTRIBUTION_FAMILIES) {
      expect(projectOffer(family)).toEqual({
        state: 'OFFERED',
        settled: false,
        custody: false,
        completed: false,
        monetary_amount: null,
      });
    }
    // No shared "completed" or "received" status is available to set.
    const CANDIDATE_STATES = [
      'OFFERED',
      'RECEIVED_SETTLED',
      'ALLOCATED',
      'LEGACY_UNVERIFIED',
      'ACCEPTED',
      'CUSTODY_CONFIRMED',
      'CORRECTED',
      'SCHEDULED',
      'COMPLETED_EVIDENCED',
      'completed',
      'received',
    ];
    const declared = (family: ContributionFamily) =>
      CANDIDATE_STATES.filter((state) => {
        try {
          lifecycleStateFor(family, state);
          return true;
        } catch {
          return false;
        }
      });
    expect(declared('engagement')).not.toContain('completed');
    expect(declared('finance')).not.toContain('received');
    expect(declared('engagement')).toContain('COMPLETED_EVIDENCED');
    expect(declared('in_kind')).not.toContain('COMPLETED_EVIDENCED');
  });

  it('BP-BLUEPRINT-0696-AC-001 Ambiguous family or stale relationship is rejected', () => {
    expect(
      validateFamilyReferences({ finance: 'fs-1', engagement: 'mentor-1' }),
    ).toEqual({ ok: false, code: 'contribution_family_invalid', status: 422 });
    expect(validateFamilyReferences({})).toEqual({
      ok: false,
      code: 'contribution_family_invalid',
      status: 422,
    });
    expect(validateFamilyReferences({ in_kind: '   ' })).toMatchObject({
      ok: false,
      code: 'contribution_family_invalid',
    });
    expect(validateFamilyReferences({ in_kind: 'ik-1' })).toEqual({
      ok: true,
      family: 'in_kind',
    });

    const current = { alumnus_id: 'alumnus-a', status: 'current' as const };
    expect(verifyRelationship(current, 'alumnus-a')).toEqual({ ok: true });
    for (const status of ['stale', 'withdrawn'] as const) {
      expect(
        verifyRelationship({ alumnus_id: 'alumnus-a', status }, 'alumnus-a'),
      ).toEqual({ ok: false, code: 'relationship_stale', status: 409 });
    }
    expect(verifyRelationship(current, 'alumnus-b')).toMatchObject({
      ok: false,
      code: 'relationship_stale',
    });
    expect(verifyRelationship(null, 'alumnus-a')).toMatchObject({
      code: 'relationship_stale',
    });

    // The audit fact names the operation and code only, never an identifier.
    const audit = refusalAudit('contribution.offer', 'relationship_stale');
    expect(JSON.stringify(audit)).not.toMatch(/alumnus|fs-1|mentor/);
  });

  it('BP-BLUEPRINT-0697-AC-001 A typed donation amount never becomes received money', () => {
    // FR-007: a settlement is only evidence with the ledger's exact amount
    // and its own settled instant (settlementFactsWellFormed).
    const WELL_FORMED = {
      amount: '5000.00',
      settled_at: new Date('2026-03-01T09:00:00Z'),
    };
    // No settlement reference: the typed amount proves nothing.
    expect(reconcileFinanceClaim('KES', null)).toEqual({
      proved: false,
      received_money_created: false,
      receipt_allowed: false,
      signal: 'finance_reference_unreconciled',
    });
    // Settlement in another currency is unproved.
    expect(
      reconcileFinanceClaim('KES', {
        ...WELL_FORMED,
        currency: 'USD',
        status: 'settled',
      }),
    ).toMatchObject({ proved: false, receipt_allowed: false });
    // A reversed settlement is unproved.
    expect(
      reconcileFinanceClaim('KES', {
        ...WELL_FORMED,
        currency: 'KES',
        status: 'reversed',
      }),
    ).toMatchObject({ proved: false });
    // Only a settled, same-currency settlement is proved.
    expect(
      reconcileFinanceClaim('KES', {
        ...WELL_FORMED,
        currency: 'KES',
        status: 'settled',
      }),
    ).toEqual({
      proved: true,
      received_money_created: true,
      receipt_allowed: true,
      signal: null,
    });
  });

  it('BP-BLUEPRINT-0698-AC-001 Offer time is never the accepted or completed time', () => {
    const offer = {
      local: '2026-03-01T09:00',
      timezone_calendar_version: 'tz-2026a',
      source: 'offer_operation',
    };
    const acceptance = {
      local: '2026-04-10T10:00',
      timezone_calendar_version: 'tz-2026a',
      source: 'acceptance_operation',
    };
    const row = {
      offer_at: offer,
      acceptance_at: acceptance,
      created_at: '2026-03-01T09:00:01Z',
    };
    const projected = projectInstants(row);
    expect(projected.acceptance_at).toEqual(acceptance);
    expect(projected.acceptance_at).not.toEqual(projected.offer_at);
    expect(projected.service_completed_at).toBeNull();
    expect(projected.allocation_at).toBeNull();
    // created_at is never used to fill an authoritative instant.
    const moved = projectInstants({
      ...row,
      created_at: '2030-01-01T00:00:00Z',
    });
    expect(moved).toEqual(projected);
  });

  it('BP-BLUEPRINT-0699-AC-001 Tax treatment needs an approved valuation and tax authority', () => {
    // A tax flag or estimated value never establishes tax treatment.
    expect(
      taxTreatmentFor({ tax_deductible: true, estimated_value: '5000.00' }),
    ).toBe('not_determined');
    // Acceptance without an approved valuation policy is refused.
    expect(verifyAcceptancePolicy(null)).toEqual({
      ok: false,
      code: 'valuation_policy_required',
      status: 409,
    });
    expect(verifyAcceptancePolicy('policy-v1')).toEqual({
      ok: true,
      policy_version_id: 'policy-v1',
    });
  });
});
