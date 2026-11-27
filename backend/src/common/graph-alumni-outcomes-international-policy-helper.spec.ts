import {
  completionPolicyInput,
  geographyPolicyInput,
  journeyRecoveryPolicyInput,
  metricDefinitionPolicyInput,
  outcomeCohortPolicyInput,
  regulatorPolicyInput,
  releaseClaimPolicyInput,
  wirePolicyInput,
} from './graph-alumni-outcomes-international-policy-helper';
import { ErrorCode } from './errors/error-codes';
import { METRIC_DEFINITION_ELEMENTS } from '../alumni-outcomes/alumni-metric-definition.helper';
import { COMPLETE_DEFINITION } from '../alumni-outcomes/alumni-outcomes.spec-helper';
import {
  ALUMNI_RELEASE_CLAIMS,
  JourneyEvidence,
} from '../alumni-outcomes/alumni-journey-claims.helper';
import { WIRE_PREREQUISITE_ELEMENTS } from '../alumni-outcomes/alumni-wire-prerequisite.helper';
import { RECOVERY_CASES } from '../alumni-outcomes/alumni-recovery-matrix';

// Spec: features/feature-49-alumni-outcomes-international.md (BP-BLUEPRINT-0726..0733).
const NOW = new Date('2026-11-10T00:00:00Z');

const COHORT = {
  id: 'c-1',
  purpose: 'RESEARCH' as const,
  period_start: new Date('2025-01-01'),
  period_end: new Date('2025-12-31'),
  provenance_ref: 'registrar-export-v3',
  selection_bias_note: 'survey reached graduates with a current contact only',
  row_count: 40,
  member_digest: 'd'.repeat(64),
};

const EVIDENCE: JourneyEvidence = {
  journey: 'EVENT_REGISTRATION',
  surface: 'PORTAL',
  mode: 'CONNECTED_ONLY',
  admitted_in_profile: null,
  provider_evidence_refs: [],
  merchant_evidence_ref: null,
  consent_evidence_ref: null,
  privacy_evidence_ref: null,
  recovery_evidence_ref: null,
  cache_max_age_seconds: null,
  cache_signature_ref: null,
};

const PREREQ = {
  country_code: 'GB',
  currency: 'GBP',
  account_ownership_ref: 'ACC-1',
  compliance_ref: 'AML-1',
  fees_fx_ref: 'FX-1',
  callback_reconciliation_ref: 'CB-1',
  refund_recovery_ref: 'RF-1',
  verified_at: new Date('2026-11-01T00:00:00Z'),
  valid_until: new Date('2026-12-01T00:00:00Z'),
};

describe('BPB-ALUMNI-OUTCOMES-INTERNATIONAL policy input', () => {
  it('BP-BLUEPRINT-0726-AC-001 requires a metric definition to carry inventory, purpose, population, denominator, nonresponse, window, retention, minimum cohort, correction and kill switch', () => {
    const none = metricDefinitionPolicyInput(null);
    expect(none.missing_elements).toEqual([...METRIC_DEFINITION_ELEMENTS]);
    expect(none).toMatchObject({
      collection_allowed: false,
      completeness: 'NOT_MEASURED',
      activates: false,
    });

    for (const element of [
      'event_inventory_ref',
      'purpose',
      'population',
      'denominator_rule',
      'nonresponse_rule',
      'window',
      'retention',
      'min_cohort',
      'correction_route',
      'kill_switch_owner_ref',
    ] as const) {
      const input = metricDefinitionPolicyInput({
        ...COMPLETE_DEFINITION,
        [element]: null,
      });
      expect(input.missing_elements).toContain(element);
      expect(input.collection_allowed).toBe(false);
      expect(input.activation_allowed).toBe(false);
    }
    // A minimum cohort below the platform floor counts as missing.
    expect(
      metricDefinitionPolicyInput({ ...COMPLETE_DEFINITION, min_cohort: 3 })
        .missing_elements,
    ).toEqual(['min_cohort']);
    // An engaged kill switch denies collection even when complete.
    expect(
      metricDefinitionPolicyInput(COMPLETE_DEFINITION, {
        kill_switch_engaged: true,
      }).collection_allowed,
    ).toBe(false);

    const complete = metricDefinitionPolicyInput(COMPLETE_DEFINITION);
    expect(complete.missing_elements).toEqual([]);
    expect(complete.collection_allowed).toBe(true);
    // No value yet: never COMPLETE, never a zero. Register cells still block.
    expect(complete.completeness).toBe('NOT_MEASURED');
    expect(complete.register_blockers).toHaveLength(12);
    expect(complete.activation_allowed).toBe(false);
  });

  it('BP-BLUEPRINT-0727-AC-001 binds an outcome cohort period provenance and nonresponse limits and forbids a fabricated denominator', () => {
    const ok = outcomeCohortPolicyInput(COHORT, {
      employmentGranted: 30,
      employed: 20,
      industries: [],
    });
    expect(ok.bound).toEqual({
      period: true,
      provenance: true,
      selection_bias_note: true,
    });
    expect(ok.refusal).toBeNull();
    expect(ok.report?.denominator).toBe(40);
    expect(ok.report?.coverage).toBe('PARTIAL');
    expect(ok.report?.categories.map((c) => c.key)).toEqual([
      'EMPLOYED',
      'NONRESPONSE',
      'GRANT_ABSENT',
    ]);
    expect(ok.nonresponse_is_unemployment).toBe(false);

    // A numerator larger than the approved denominator is fabricated.
    const fabricated = outcomeCohortPolicyInput(COHORT, {
      employmentGranted: 50,
      employed: 45,
      industries: [],
    });
    expect(fabricated.refusal?.code).toBe(
      ErrorCode.ALUMNI_OUTCOME_DENOMINATOR_REJECTED,
    );
    expect(fabricated.report).toBeNull();
    expect(fabricated.activation_allowed).toBe(false);

    // A complete-population claim with nonrespondents is refused.
    const overclaim = outcomeCohortPolicyInput(
      COHORT,
      { employmentGranted: 40, employed: 30, industries: [] },
      { claimCompletePopulation: true },
    );
    expect(overclaim.refusal?.code).toBe(
      ErrorCode.ALUMNI_OUTCOME_DENOMINATOR_REJECTED,
    );

    // Missing period/provenance/bias note is not a bound cohort.
    const unbound = outcomeCohortPolicyInput(
      {
        ...COHORT,
        provenance_ref: ' ',
        selection_bias_note: '',
        period_end: new Date('2024-01-01'),
      },
      { employmentGranted: 0, employed: 0, industries: [] },
    );
    expect(unbound.bound).toEqual({
      period: false,
      provenance: false,
      selection_bias_note: false,
    });
    expect(unbound.activation_allowed).toBe(false);
  });

  it('BP-BLUEPRINT-0728-AC-001 limits geography to a consented coarse level with a minimum cohort and no chapter inference', () => {
    for (const level of ['CITY', 'PRECISE'] as const) {
      const refused = geographyPolicyInput(level, 'PRECISE', [
        { region_code: 'KE-30', count: 500 },
      ]);
      expect(refused.refusal?.code).toBe(
        ErrorCode.ALUMNI_GEOGRAPHY_PRECISION_REFUSED,
      );
      expect(refused.projection).toBeNull();
    }
    // Country-only consent cannot answer REGION.
    expect(geographyPolicyInput('REGION', 'COUNTRY', []).refusal?.code).toBe(
      ErrorCode.ALUMNI_GEOGRAPHY_PRECISION_REFUSED,
    );
    // Below the minimum cohort the whole result is withheld.
    const small = geographyPolicyInput('COUNTRY', 'COUNTRY', [
      { region_code: 'KE', count: 4 },
      { region_code: 'UG', count: 3 },
    ]);
    expect(small.projection).toMatchObject({
      total: null,
      regions: [],
      person_markers: [],
    });
    const large = geographyPolicyInput('COUNTRY', 'REGION', [
      { region_code: 'KE', count: 30 },
      { region_code: 'UG', count: 2 },
      { region_code: 'TZ', count: 15 },
    ]);
    expect(large.projection?.total).toBe(47);
    expect(large.projection?.regions.find((r) => r.key === 'UG')).toMatchObject(
      { count: null, suppressed: true },
    );
    // No chapter is inferred or implemented from a projection.
    expect(large.chapter_members_inferred).toBe(0);
    expect(large.chapter_implementation).toBe('NOT_ACTIVE');
    expect(
      geographyPolicyInput('COUNTRY', 'COUNTRY', [], {
        state: 'APPROVED',
        approval_ref: 'A-1',
      }).chapter_implementation,
    ).toBe('APPROVED_NO_IMPLEMENTATION_CLAIM');
    expect(large.activation_allowed).toBe(false);
  });

  it('BP-BLUEPRINT-0729-AC-001 requires the exact admitted journey and provider evidence record before a mobile native pwa or provider claim', () => {
    for (const claim of ALUMNI_RELEASE_CLAIMS) {
      const input = releaseClaimPolicyInput(
        claim,
        [EVIDENCE],
        ['RESPONSIVE_PORTAL'],
      );
      expect(input.supported).toBe(false);
      expect(input.reasons).toContain('APPEARANCE_IS_NOT_EVIDENCE');
      expect(input.reasons).toContain('NO_ADMITTED_JOURNEY');
      expect(input.activation_allowed).toBe(false);
    }
    const admittedNoProvider = releaseClaimPolicyInput('SMS_REMINDER', [
      {
        ...EVIDENCE,
        admitted_in_profile: 'P-1',
        consent_evidence_ref: 'C',
        privacy_evidence_ref: 'P',
        recovery_evidence_ref: 'R',
      },
    ]);
    expect(admittedNoProvider.reasons).toEqual(
      expect.arrayContaining([
        'OWNER_PROVIDER_001_NO_PROVIDER',
        'PROVIDER_EVIDENCE_MISSING:EVENT_REGISTRATION',
      ]),
    );
    expect(releaseClaimPolicyInput('MOBILE_READY', []).reasons).toContain(
      'O_49_3_NO_NATIVE_OR_PWA_JOURNEY',
    );
  });

  it('BP-BLUEPRINT-0730-AC-001 lists the wire prerequisites and denies a new effect when any is missing or stale while preserving reconciliation', () => {
    const request = {
      country_code: 'GB',
      currency: 'GBP',
      account_ref: 'ACC-1',
    };
    const full = wirePolicyInput(request, PREREQ, NOW);
    // Settlement stays independently disabled even with every input present.
    expect(full.settlement_enabled).toBe(false);
    expect(full.denial_reasons).toEqual(['WIRE_SETTLEMENT_DISABLED']);
    expect(full.new_effect_allowed).toBe(false);

    for (const element of WIRE_PREREQUISITE_ELEMENTS) {
      const input = wirePolicyInput(
        request,
        { ...PREREQ, [element]: null },
        NOW,
      );
      expect(input.denial_reasons).toContain(
        `MISSING_${element.toUpperCase()}`,
      );
      expect(input.new_effect_allowed).toBe(false);
    }
    expect(
      wirePolicyInput(
        request,
        { ...PREREQ, valid_until: new Date('2026-11-01T00:00:00Z') },
        NOW,
      ).denial_reasons,
    ).toContain('STALE_PREREQUISITE');
    expect(
      wirePolicyInput({ ...request, country_code: 'XX' }, null, NOW)
        .denial_reasons,
    ).toEqual(expect.arrayContaining(['UNKNOWN_COUNTRY', 'UNKNOWN_ACCOUNT']));
    // A denial of a new effect never closes the prior effect's reconciliation.
    const prior = wirePolicyInput(request, null, NOW, 'INDETERMINATE');
    expect(prior.new_effect_allowed).toBe(false);
    expect(prior.prior_reconciliation_open).toBe(true);
    expect(
      wirePolicyInput(request, null, NOW, 'DENIED').prior_reconciliation_open,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0731-AC-001 versions each regulator schema and minimum dataset and rejects nonresponse as unemployment', () => {
    const submission = {
      regulator: 'TVETA',
      schema_regulator: 'NITA',
      schema_version: '2026.1',
      authority_ref: 'AUTH-1',
      dataset_fields: ['cohort_year', 'employed_count'],
    };
    // No schema is approved today; a NITA-shaped file for another regulator is refused.
    const none = regulatorPolicyInput(submission);
    expect(none.approved_schemas).toBe(0);
    expect(none.refusal?.code).toBe(ErrorCode.ALUMNI_REGULATOR_SCHEMA_MISMATCH);
    expect((none.refusal?.details as { reasons: string[] }).reasons).toEqual(
      expect.arrayContaining([
        'SCHEMA_REGULATOR_MISMATCH',
        'SCHEMA_NOT_APPROVED',
      ]),
    );
    const registry = [
      {
        regulator: 'TVETA',
        version: '2026.1',
        current: false,
        minimum_dataset: ['cohort_year'],
        authority_ref: 'AUTH-1',
      },
    ];
    const versioned = regulatorPolicyInput(
      { ...submission, schema_regulator: 'TVETA' },
      registry,
    );
    expect(
      (versioned.refusal?.details as { reasons: string[] }).reasons,
    ).toEqual(['SCHEMA_VERSION_NOT_CURRENT', 'FIELDS_OUTSIDE_MINIMUM_DATASET']);
    // Nonresponse mapped to unemployment is rejected before any schema check.
    const unemployed = regulatorPolicyInput({
      ...submission,
      category_mapping: { NONRESPONSE: 'UNEMPLOYED' },
    });
    expect(unemployed.refusal).toMatchObject({
      code: ErrorCode.ALUMNI_OUTCOME_DENOMINATOR_REJECTED,
      details: { mapped_to: 'UNEMPLOYED' },
    });
    expect(
      regulatorPolicyInput(submission, [], {
        nonresponse_treatment: 'AS_UNEMPLOYED',
      }).marketing_rejections,
    ).toContain('NONRESPONSE_NOT_SEPARATE');
  });

  it('BP-BLUEPRINT-0732-AC-001 ties availability and completion claims to consent privacy money and release evidence', () => {
    const empty = completionPolicyInput({
      basis: ['POPULATED_SCREENS', 'DONATION_PROTOTYPE'],
    });
    expect(empty.status).toBe('UNSUPPORTED');
    expect(empty.missing).toEqual([
      'CONSENT',
      'PRIVACY',
      'MONEY',
      'RELEASE',
      'APPEARANCE_IS_NOT_EVIDENCE',
    ]);
    for (const omit of [
      'consent_evidence_ref',
      'privacy_evidence_ref',
      'money_evidence_ref',
      'release_evidence_ref',
    ] as const) {
      const evidence = {
        consent_evidence_ref: 'C',
        privacy_evidence_ref: 'P',
        money_evidence_ref: 'M',
        release_evidence_ref: 'R',
        [omit]: null,
      };
      expect(completionPolicyInput(evidence).status).toBe('UNSUPPORTED');
    }
    const supported = completionPolicyInput({
      consent_evidence_ref: 'C',
      privacy_evidence_ref: 'P',
      money_evidence_ref: 'M',
      release_evidence_ref: 'R',
    });
    expect(supported.status).toBe('SUPPORTED');
    // Even supported evidence does not activate: register cells are PENDING.
    expect(supported.activation_allowed).toBe(false);
  });

  it('BP-BLUEPRINT-0733-AC-001 requires each enabled journey to select connected-only or a signed cached projection with its own recovery proof', () => {
    // An unsigned or unbounded cache collapses to CONNECTED_ONLY.
    expect(
      journeyRecoveryPolicyInput({ ...EVIDENCE, mode: 'SIGNED_CACHE' })
        .effective_mode,
    ).toBe('CONNECTED_ONLY');
    expect(
      journeyRecoveryPolicyInput({
        ...EVIDENCE,
        mode: 'SIGNED_CACHE',
        cache_max_age_seconds: 3600,
        cache_signature_ref: 'SIG-1',
      }).effective_mode,
    ).toBe('SIGNED_CACHE');
    expect(
      journeyRecoveryPolicyInput({
        ...EVIDENCE,
        mode: 'SIGNED_CACHE',
        cache_max_age_seconds: 7 * 86_400,
        cache_signature_ref: 'SIG-1',
      }).effective_mode,
    ).toBe('CONNECTED_ONLY');

    const today = journeyRecoveryPolicyInput(EVIDENCE);
    expect(today.recovery_gaps.length).toBeGreaterThan(0);
    expect(today.cached_effect_authorized).toBe(false);
    expect(today.activation_allowed).toBe(false);

    // Even a gap-free matrix and an admitted journey stays blocked by the register.
    const proof = {
      expected: 'e',
      signal: 's',
      containment: 'c',
      recovery: 'r',
      proof_ref: 'p',
    };
    const full = {
      J: Object.fromEntries(RECOVERY_CASES.map((c) => [c, proof])),
    };
    const gapFree = journeyRecoveryPolicyInput(
      { ...EVIDENCE, journey: 'J', admitted_in_profile: 'P-1' },
      full,
    );
    expect(gapFree.recovery_gaps).toEqual([]);
    expect(gapFree.register_blockers).toHaveLength(12);
    expect(gapFree.activation_allowed).toBe(false);
  });
});
