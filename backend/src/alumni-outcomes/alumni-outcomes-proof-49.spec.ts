/**
 * Row proofs for feature 49 (FR-001..FR-015). Every case drives the real
 * helper or service; only Prisma is mocked (DB boundary).
 */
import { ErrorCode } from '../common/errors/error-codes';
import { AlumniMetricsService } from './alumni-metrics.service';
import { AlumniStatsService } from '../alumni/alumni-stats.service';
import { prismaClientDouble } from '../common/testing/prisma-double.spec-helper';
import { unboundEvidence } from './governed-evidence/evidence-double.spec-helper';
import {
  collectionAllowed,
  completenessLabel,
  METRIC_DEFINITION_ELEMENTS,
  MetricDefinitionView,
  projectMetricRead,
} from './alumni-metric-definition.helper';
import {
  buildEmploymentReport,
  FrozenCohort,
} from './alumni-employment-report.helper';
import { suppressPartition } from './alumni-outcome-suppression.helper';
import {
  assertPrecisionAllowed,
  chapterImplementationClaim,
  projectGeography,
} from './alumni-geography.helper';
import { AlumniChaptersService } from './alumni-chapters.service';
import {
  evaluateCompletionClaim,
  evaluateReleaseClaim,
  effectAuthorized,
  ALUMNI_EFFECTS,
} from './alumni-journey-claims.helper';
import {
  evaluateWirePrerequisites,
  reconciliationOpen,
} from './alumni-wire-prerequisite.helper';
import { regulatorRejections } from './alumni-regulator-schema.helper';
import { AlumniRegulatorSubmissionsService } from './alumni-regulator-submissions.service';
import { marketingClaimRejections } from './alumni-marketing-claim.helper';
import {
  ALUMNI_RECOVERY_MATRIX,
  journeyEnablable,
  matrixGaps,
  RECOVERY_CASES,
} from './alumni-recovery-matrix';
import {
  denyWithoutPresence,
  holdForModeration,
  resolveModerationAppeal,
  RESTRICTION_SURFACES,
  nextSettlementStep,
  propagationComplete,
  restoreGrants,
  restrictionPropagation,
  unsyncedBytesRecoverable,
} from './alumni-restriction.helper';
import { COMPLETE_DEFINITION, CTX } from './alumni-outcomes.spec-helper';

const DEF: MetricDefinitionView = {
  ...COMPLETE_DEFINITION,
  state: 'ACTIVE',
  kill_switch_engaged: false,
};
const COHORT: FrozenCohort = {
  id: 'c-1',
  purpose: 'RESEARCH',
  period_start: new Date('2025-01-01'),
  period_end: new Date('2025-12-31'),
  provenance_ref: 'registrar-export-2025',
  selection_bias_note: 'contactable alumni over-represented',
  row_count: 100,
  member_digest: 'd',
};
const NOW = new Date('2026-11-10T00:00:00Z');
const WIRE_PRE = {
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
const WIRE_REQ = { country_code: 'GB', currency: 'GBP', account_ref: 'ACC-1' };

describe('feature 49 row proofs', () => {
  it('BP-BLUEPRINT-0726-001 FR-001: collection is denied by default and by the absence of any single element', async () => {
    expect(collectionAllowed(null)).toBe(false);
    for (const element of METRIC_DEFINITION_ELEMENTS) {
      expect(collectionAllowed({ ...DEF, [element]: null })).toBe(false);
    }
    expect(collectionAllowed(DEF)).toBe(true);
    expect(collectionAllowed({ ...DEF, kill_switch_engaged: true })).toBe(
      false,
    );
    const prisma = {
      $transaction: jest.fn(),
      alumni_metric_definitions: { findFirst: jest.fn() },
    };
    const service = new AlumniMetricsService(
      prismaClientDouble(prisma),
      unboundEvidence(),
    );
    await expect(
      service.activate(CTX, {
        organization_id: 'o-1',
        intent_id: 'i',
        name: 'n',
        ...COMPLETE_DEFINITION,
        retention: undefined,
      } as never),
    ).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_METRIC_NOT_MEASURED,
      details: { missing_elements: ['retention'] },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0726-001 FR-002: no complete label without evidence, a withdrawn claim shows no number, and zero placeholders are not measurements', async () => {
    const value = {
      numerator: '30',
      denominator: '50',
      nonresponse_count: 12,
      cohort_size: 50,
      source_evidence_ref: 'S',
      nonresponse_evidence_ref: 'N',
    };
    expect(completenessLabel(DEF, value)).toBe('COMPLETE');
    expect(
      completenessLabel(DEF, { ...value, nonresponse_evidence_ref: null }),
    ).not.toBe('COMPLETE');
    expect(
      completenessLabel(DEF, { ...value, source_evidence_ref: null }),
    ).not.toBe('COMPLETE');
    expect(
      projectMetricRead({ ...DEF, state: 'WITHDRAWN' }, value),
    ).toMatchObject({ completeness: 'NOT_MEASURED', numerator: null });
    const stats = new AlumniStatsService({
      alumni: {
        count: jest.fn().mockResolvedValue(3),
        groupBy: jest.fn().mockResolvedValue([]),
      },
    } as never);
    const res = await stats.getStatistics('t-1', {
      tenantWide: true,
      organizationIds: [],
    });
    expect(res.mentors).not.toBe(0);
    expect(res.publicProfiles).not.toBe(0);
  });

  it('BP-BLUEPRINT-0727-001 FR-003: employment denominator is the frozen cohort, nonrespondents are reported distinctly and never invented', () => {
    const r = buildEmploymentReport(
      COHORT,
      { employmentGranted: 70, employed: 30, industries: [] },
      {},
    );
    expect(r.denominator).toBe(100);
    expect(r.categories.find((c) => c.key === 'NONRESPONSE')?.count).toBe(40);
    expect(r.cohort).toMatchObject({
      provenance_ref: 'registrar-export-2025',
      selection_bias_note: 'contactable alumni over-represented',
    });
    expect(() =>
      buildEmploymentReport(
        COHORT,
        { employmentGranted: 101, employed: 1, industries: [] },
        {},
      ),
    ).toThrow(
      expect.objectContaining({
        code: ErrorCode.ALUMNI_OUTCOME_DENOMINATOR_REJECTED,
      }),
    );
  });

  it('BP-BLUEPRINT-0727-001 FR-004: salary is not published, identifying cells are suppressed and a complete-population claim is refused', () => {
    const r = buildEmploymentReport(
      COHORT,
      {
        employmentGranted: 60,
        employed: 40,
        industries: [
          { key: 'a', count: 35 },
          { key: 'b', count: 5 },
        ],
      },
      {},
    );
    expect(r.salary).toEqual({
      state: 'NOT_MEASURED',
      reason: 'NO_APPROVED_SALARY_COLLECTION',
    });
    expect(r.industries.every((c) => c.count === null || c.count >= 10)).toBe(
      true,
    );
    expect(
      suppressPartition([
        { key: 'x', count: 2 },
        { key: 'y', count: 30 },
      ]).filter((c) => c.suppressed),
    ).toHaveLength(2);
    expect(() =>
      buildEmploymentReport(
        COHORT,
        { employmentGranted: 50, employed: 50, industries: [] },
        { claimCompletePopulation: true },
      ),
    ).toThrow(
      expect.objectContaining({
        code: ErrorCode.ALUMNI_OUTCOME_DENOMINATOR_REJECTED,
      }),
    );
  });

  it('BP-BLUEPRINT-0728-001 FR-005: precise geography is refused and every projection applies the minimum cohort', () => {
    expect(() => assertPrecisionAllowed('PRECISE', 'REGION')).toThrow(
      expect.objectContaining({
        code: ErrorCode.ALUMNI_GEOGRAPHY_PRECISION_REFUSED,
      }),
    );
    expect(() => assertPrecisionAllowed('COUNTRY', null)).toThrow();
    const p = projectGeography('REGION', null, [
      { region_code: 'A', count: 6 },
      { region_code: 'B', count: 3 },
    ]);
    expect(p.total).toBeNull();
    expect(p.regions).toEqual([]);
    expect(p.person_markers).toEqual([]);
  });

  it('BP-BLUEPRINT-0728-001 FR-006: a new chapter is pending and infers no members, wire authority or implementation', async () => {
    const row = {
      id: 'ch',
      name: 'N',
      region_level: 'REGION',
      region_code: 'KE',
      international: false,
      state: 'PENDING_APPROVAL',
      approval_ref: null,
      request_digest: 'x',
    };
    const tx = {
      alumni_chapters: { create: jest.fn().mockResolvedValue(row) },
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      alumni_chapters: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const res = await new AlumniChaptersService(prisma as never).create(CTX, {
      organization_id: 'o-1',
      intent_id: 'i',
      name: 'N',
      region_level: 'REGION',
      region_code: 'KE',
      international: false,
      purpose_grant_ref: 'P',
      cohort_grant_ref: 'C',
    });
    expect(res).toMatchObject({
      state: 'PENDING_APPROVAL',
      inferred_members: 0,
      wire_authority: false,
      implementation: 'NOT_ACTIVE',
    });
    expect(
      chapterImplementationClaim({ state: 'APPROVED', approval_ref: 'A' }),
    ).toBe('APPROVED_NO_IMPLEMENTATION_CLAIM');
    expect(tx.alumni_chapters.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't-1',
      organization_id: 'o-1',
    });
  });

  it('BP-BLUEPRINT-0729-001 FR-007: a responsive portal never supports a mobile or provider claim and native/PWA stay refused even with full evidence', () => {
    const full = {
      journey: 'DIRECTORY',
      surface: 'NATIVE',
      mode: 'CONNECTED_ONLY',
      admitted_in_profile: 'P',
      provider_evidence_refs: ['x'],
      merchant_evidence_ref: 'm',
      consent_evidence_ref: 'c',
      privacy_evidence_ref: 'p',
      recovery_evidence_ref: 'r',
      cache_max_age_seconds: null,
      cache_signature_ref: null,
    } as const;
    for (const claim of [
      'MOBILE_READY',
      'NATIVE',
      'PWA',
      'MPESA_DONATION',
      'SMS_REMINDER',
      'WHATSAPP_LINK',
    ] as const) {
      expect(
        evaluateReleaseClaim(claim, [], ['RESPONSIVE_PORTAL']).supported,
      ).toBe(false);
      expect(evaluateReleaseClaim(claim, [full]).supported).toBe(false);
    }
  });

  it('BP-BLUEPRINT-0730-001 FR-008: wire settlement stays denied with every prerequisite present and each missing one is named', () => {
    expect(evaluateWirePrerequisites(WIRE_REQ, WIRE_PRE, NOW)).toEqual([
      'WIRE_SETTLEMENT_DISABLED',
    ]);
    expect(
      evaluateWirePrerequisites(
        WIRE_REQ,
        { ...WIRE_PRE, compliance_ref: null },
        NOW,
      ),
    ).toContain('MISSING_COMPLIANCE_REF');
    expect(
      evaluateWirePrerequisites(
        WIRE_REQ,
        { ...WIRE_PRE, fees_fx_ref: null },
        NOW,
      ),
    ).toContain('MISSING_FEES_FX_REF');
  });

  it('BP-BLUEPRINT-0730-001 FR-008: an international chapter carries no wire authority and still needs its own purpose and cohort grants and approval (virtual events: NO_CODE, PARTIAL)', async () => {
    const row = {
      id: 'ch-i',
      name: 'Intl',
      region_level: 'COUNTRY',
      region_code: 'GB',
      international: true,
      state: 'PENDING_APPROVAL',
      approval_ref: null,
      request_digest: 'x',
    };
    const tx = {
      alumni_chapters: { create: jest.fn().mockResolvedValue(row) },
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      alumni_chapters: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const res = await new AlumniChaptersService(prisma as never).create(CTX, {
      organization_id: 'o-1',
      intent_id: 'i-int',
      name: 'Intl',
      region_level: 'COUNTRY',
      region_code: 'GB',
      international: true,
      purpose_grant_ref: 'P-INT',
      cohort_grant_ref: 'C-INT',
    });
    expect(res).toMatchObject({
      international: true,
      state: 'PENDING_APPROVAL',
      inferred_members: 0,
      wire_authority: false,
      implementation: 'NOT_ACTIVE',
    });
    expect(res).not.toHaveProperty('members');
    expect(tx.alumni_chapters.create.mock.calls[0][0].data).toMatchObject({
      international: true,
      state: 'PENDING_APPROVAL',
      purpose_grant_ref: 'P-INT',
      cohort_grant_ref: 'C-INT',
    });
    // Chapter membership is never wire authority, even when international.
    expect(
      evaluateWirePrerequisites(
        { ...WIRE_REQ, authority_basis: ['chapter:ch-i'] },
        WIRE_PRE,
        NOW,
      ),
    ).toContain('CHAPTER_OR_LOCATION_CONSENT_IS_NOT_WIRE_AUTHORITY');
  });

  it('BP-BLUEPRINT-0730-001 FR-009: stale or unknown inputs deny, location consent is no wire authority and prior effects stay reconcilable', () => {
    const stale = {
      ...WIRE_PRE,
      valid_until: new Date('2026-11-01T00:00:00Z'),
    };
    expect(evaluateWirePrerequisites(WIRE_REQ, stale, NOW)).toContain(
      'STALE_PREREQUISITE',
    );
    expect(
      evaluateWirePrerequisites({ ...WIRE_REQ, country_code: 'XX' }, null, NOW),
    ).toEqual(expect.arrayContaining(['UNKNOWN_COUNTRY', 'UNKNOWN_ACCOUNT']));
    expect(
      evaluateWirePrerequisites(
        { ...WIRE_REQ, currency: 'ZZZ' },
        WIRE_PRE,
        NOW,
      ),
    ).toContain('UNKNOWN_CURRENCY');
    expect(
      evaluateWirePrerequisites(
        { ...WIRE_REQ, authority_basis: ['chapter:c1'] },
        WIRE_PRE,
        NOW,
      ),
    ).toContain('CHAPTER_OR_LOCATION_CONSENT_IS_NOT_WIRE_AUTHORITY');
    expect(reconciliationOpen('INDETERMINATE')).toBe(true);
    expect(reconciliationOpen('DENIED')).toBe(false);
  });

  it("BP-BLUEPRINT-0731-001 FR-010: a regulator submission needs that regulator's current approved schema and exact authority", () => {
    const schema = {
      regulator: 'A',
      version: '2',
      current: true,
      minimum_dataset: ['f'],
      authority_ref: 'AU',
    };
    const input = {
      regulator: 'A',
      schema_regulator: 'A',
      schema_version: '2',
      authority_ref: 'AU',
      dataset_fields: ['f'],
    };
    expect(regulatorRejections(input)).toEqual(['SCHEMA_NOT_APPROVED']);
    expect(regulatorRejections(input, [schema])).toEqual([]);
    expect(
      regulatorRejections({ ...input, schema_regulator: 'NITA' }, [schema]),
    ).toContain('SCHEMA_REGULATOR_MISMATCH');
    expect(regulatorRejections(input, [{ ...schema, current: false }])).toEqual(
      ['SCHEMA_VERSION_NOT_CURRENT'],
    );
    expect(
      regulatorRejections({ ...input, authority_ref: 'ZZ' }, [schema]),
    ).toEqual(['AUTHORITY_MISMATCH']);
  });

  it('BP-BLUEPRINT-0731-001 FR-010: fields outside the minimum dataset are refused and a correction appends a retained receipt without editing the submission', async () => {
    const schema = {
      regulator: 'A',
      version: '2',
      current: true,
      minimum_dataset: ['f'],
      authority_ref: 'AU',
    };
    expect(
      regulatorRejections(
        {
          regulator: 'A',
          schema_regulator: 'A',
          schema_version: '2',
          authority_ref: 'AU',
          dataset_fields: ['f', 'salary'],
        },
        [schema],
      ),
    ).toEqual(['FIELDS_OUTSIDE_MINIMUM_DATASET']);
    const tx = {
      alumni_regulator_correction_receipts: {
        create: jest.fn().mockResolvedValue({
          id: 'r-1',
          submission_id: 's-1',
          receipt_ref: 'RCPT',
        }),
      },
      alumni_regulator_submissions: {
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      alumni_regulator_correction_receipts: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      alumni_regulator_submissions: {
        findFirst: jest.fn().mockResolvedValue({ id: 's-1' }),
      },
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const res = await new AlumniRegulatorSubmissionsService(
      prisma as never,
    ).correct(CTX, 's-1', {
      organization_id: 'o-1',
      intent_id: 'i-2',
      reason_code: 'DATA_ERROR',
      receipt_ref: 'RCPT',
      correction_digest: 'a'.repeat(64),
    });
    expect(res).toEqual({
      id: 'r-1',
      submission_id: 's-1',
      receipt_ref: 'RCPT',
    });
    expect(
      tx.alumni_regulator_correction_receipts.create,
    ).toHaveBeenCalledTimes(1);
    expect(tx.alumni_regulator_submissions.update).not.toHaveBeenCalled();
    expect(tx.alumni_regulator_submissions.updateMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0731-001 FR-011: nonresponse is never unemployment and a marketing claim needs methodology, period and aggregation without profile data', () => {
    const base = {
      methodology_ref: 'M',
      period_start: new Date('2025-01-01'),
      period_end: new Date('2025-12-31'),
      authorization_ref: 'A',
      cohort_size: 200,
      denominator: 200,
      nonresponse_count: 50,
      nonresponse_treatment: 'SEPARATE',
      includes_profile_data: false,
      profile_allows_outcome_claims: true,
    } as const;
    expect(marketingClaimRejections(base)).toEqual([]);
    expect(
      marketingClaimRejections({
        ...base,
        nonresponse_treatment: 'AS_UNEMPLOYED',
      }),
    ).toContain('NONRESPONSE_NOT_SEPARATE');
    expect(
      marketingClaimRejections({ ...base, includes_profile_data: true }),
    ).toContain('IDENTIFIABLE_PROFILE_DATA');
    expect(
      marketingClaimRejections({ ...base, methodology_ref: undefined }),
    ).toContain('METHODOLOGY_MISSING');
    expect(marketingClaimRejections({ ...base, denominator: 100 })).toEqual([
      'DENOMINATOR_MISSING',
    ]);
  });

  it('BP-BLUEPRINT-0732-001 FR-012: populated screens and prototypes never complete a capability; only all four evidence refs do', () => {
    expect(
      evaluateCompletionClaim({
        basis: ['POPULATED_SCREENS', 'DONATION_PROTOTYPE'],
      }).status,
    ).toBe('UNSUPPORTED');
    expect(
      evaluateCompletionClaim({
        consent_evidence_ref: 'C',
        privacy_evidence_ref: 'P',
        money_evidence_ref: 'M',
      }).status,
    ).toBe('UNSUPPORTED');
    expect(
      evaluateCompletionClaim({
        consent_evidence_ref: 'C',
        privacy_evidence_ref: 'P',
        money_evidence_ref: 'M',
        release_evidence_ref: 'R',
      }).status,
    ).toBe('SUPPORTED');
  });

  it('BP-BLUEPRINT-0733-001 FR-013: an effect without current server authority refuses even with a cached projection unless the exact operation is admitted', () => {
    for (const effect of ALUMNI_EFFECTS) {
      expect(
        effectAuthorized({
          effect,
          operation: 'op',
          serverAuthorityCurrent: false,
          holdsCachedProjection: true,
        }),
      ).toBe(false);
      expect(
        effectAuthorized({
          effect,
          operation: 'op',
          serverAuthorityCurrent: true,
          holdsCachedProjection: false,
        }),
      ).toBe(true);
    }
    const admitted = ['CAPACITY:register'];
    expect(
      effectAuthorized({
        effect: 'CAPACITY',
        operation: 'register',
        serverAuthorityCurrent: false,
        holdsCachedProjection: false,
        admitted,
      }),
    ).toBe(true);
    expect(
      effectAuthorized({
        effect: 'CAPACITY',
        operation: 'cancel',
        serverAuthorityCurrent: false,
        holdsCachedProjection: true,
        admitted,
      }),
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0733-001 FR-014: the verification matrix covers all thirteen cases and any journey with a gap cannot be enabled', () => {
    expect(RECOVERY_CASES).toHaveLength(13);
    for (const journey of Object.keys(ALUMNI_RECOVERY_MATRIX)) {
      expect(matrixGaps(journey).length).toBeGreaterThan(0);
      expect(journeyEnablable(journey)).toBe(false);
    }
    const proof = {
      expected: 'e',
      signal: 's',
      containment: 'c',
      recovery: 'r',
      proof_ref: 'ref',
    };
    const full = Object.fromEntries(RECOVERY_CASES.map((c) => [c, proof]));
    expect(journeyEnablable('J', { J: full })).toBe(true);
    expect(
      journeyEnablable('J', {
        J: { ...full, DEVICE_LOSS: { ...proof, proof_ref: null } },
      }),
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0733-001 FR-014: claimed matrix proofs carry all four fields and a proof_ref, and matrixGaps lists exactly the missing cases', () => {
    const claimed = ALUMNI_RECOVERY_MATRIX.EVENT_REGISTRATION;
    const claimedCases = Object.keys(
      claimed,
    ) as (typeof RECOVERY_CASES)[number][];
    expect(claimedCases.sort()).toEqual(
      ['CROSS_SCHOOL_AND_DIRECT_OBJECT_LOOKUP', 'EVENT_CAPACITY_RACE'].sort(),
    );
    for (const c of claimedCases) {
      const p = claimed[c]!;
      for (const f of [
        'expected',
        'signal',
        'containment',
        'recovery',
        'proof_ref',
      ] as const) {
        expect(typeof p[f]).toBe('string');
        expect((p[f] as string).length).toBeGreaterThan(0);
      }
    }
    expect([...matrixGaps('EVENT_REGISTRATION')].sort()).toEqual(
      RECOVERY_CASES.filter((c) => !claimedCases.includes(c)).sort(),
    );
    expect(matrixGaps('CONTRIBUTION')).toEqual(
      RECOVERY_CASES.filter((c) => c !== 'IDENTITY_REPLAY'),
    );
  });

  it('BP-BLUEPRINT-0733-001 FR-014: an abusive posting is held with history retained and the appeal open; only an authorized reviewer resolves it and a reversal demands revalidation', () => {
    const hold = holdForModeration('d');
    expect(hold).toMatchObject({
      visible: false,
      history_retained: true,
      appeal_open: true,
    });
    expect([...hold.surfaces].sort()).toEqual([...RESTRICTION_SURFACES].sort());
    expect(resolveModerationAppeal(hold, 'REVERSED', false)).toEqual({
      visible: false,
      history_retained: true,
      revalidation_required: false,
      appeal_open: true,
    });
    expect(resolveModerationAppeal(hold, 'REVERSED', true)).toMatchObject({
      visible: false,
      revalidation_required: true,
      history_retained: true,
      appeal_open: false,
    });
    expect(resolveModerationAppeal(hold, 'UPHELD', true)).toMatchObject({
      visible: false,
      revalidation_required: false,
      history_retained: true,
    });
  });

  it('BP-BLUEPRINT-0733-001 FR-015: denials leak no presence, restrictions reach every surface, an indeterminate operation is reconciled not re-charged and restore keeps revoked grants dead', () => {
    const body = (r: string) => {
      try {
        denyWithoutPresence(r);
      } catch (e) {
        return JSON.stringify(
          (e as { getResponse: () => unknown }).getResponse(),
        );
      }
      return '';
    };
    expect(body('wrong_scope')).toBe(body('absent'));
    expect(propagationComplete(restrictionPropagation('d', 'DISCLOSURE'))).toBe(
      true,
    );
    expect(restrictionPropagation('d', 'IDENTITY').reverify_identity).toBe(
      true,
    );
    expect(
      nextSettlementStep({
        state: 'INDETERMINATE',
        operation_id: 'o',
        reconciliation_ref: 'r',
      }),
    ).toBe('RECONCILE_ORIGINAL');
    expect(
      nextSettlementStep({ state: 'CONFLICT', retained_operation_id: 'o' }),
    ).toBe('RETURN_EXISTING');
    expect(
      restoreGrants(
        [
          { grant_id: 'g1', revoked_at: null },
          { grant_id: 'g2', revoked_at: new Date() },
          { grant_id: 'g3', revoked_at: null },
        ],
        new Set(['g1']),
      ).map((g) => g.grant_id),
    ).toEqual(['g3']);
    expect(unsyncedBytesRecoverable()).toBe(false);
  });
});
