/**
 * Feature 11 row proofs: one test per spec row, each titled with the
 * requirement id(s) and the row label. Every assertion goes through the real
 * pure helper under test; nothing here is mocked.
 */
import {
  LIGHTHOUSE_SLOW_4G,
  DEVICE_MEASUREMENT_DIMENSIONS,
  isAdmissibleForRuntimeRelease,
  validateDeviceEnvelope,
  validateJourneyStudy,
  validateResearchRecord,
  validateTargetProfileProposal,
} from '../common/country-profiles';
import {
  calendarVersionFor,
  displayCurrency,
  isOffsetInstant,
  parseExactMoney,
  readCivilDate,
  schoolCivilDay,
  sumExactMoney,
} from '../common/graph-domain-persistence-policy-helper';
import {
  decideEmergencyAction,
  EMERGENCY_AUTHORITY_SCOPE,
  isStrictlyNarrowerScope,
  ORDINARY_PROMOTION_AUTHORITY_SCOPE,
} from '../common/release-recovery/emergency-path.helper';
import {
  RELEASE_FAILURE_CATALOGUE,
  RELEASE_FAILURE_KINDS,
} from '../common/release-recovery/failure-catalogue';
import { decideInitiatedPaymentRecovery } from '../common/release-recovery/initiated-payment-reconciliation.helper';
import { evaluateExecutableOperations } from '../common/release-recovery/profile-admission.helper';
import {
  RECOVERY_EXERCISE_PHASES,
  validateProfileRecoveryExercise,
  type ProfileRecoveryExercise,
} from '../common/release-recovery/recovery-exercise.validator';
import type { ProfileSignatureVerifier } from '../common/release-recovery/release-recovery.types';
import {
  NOT_RECORDED_LABEL,
  parseLocaleRuleSet,
  validateContact,
  validateLabelFieldRequirement,
  validateLabelSet,
  validateName,
} from './country-profiles-locale.helper';

const DIGEST = 'a'.repeat(64);
const ref = (p: string): string => `${p}@sha256:${DIGEST}`;
const bytes = (s: string): string => Buffer.from(s, 'utf8').toString('hex');

const research = {
  cohort: {
    label: 'Rural primary teachers, Western Kenya',
    country_codes: ['KE'],
  },
  recruitment: 'Purposive sample of 24 staff',
  setting: 'Six rural schools with intermittent power',
  devices: ['Android Go 2 GB shared phone'],
  languages: ['English', 'Swahili'],
  method: 'Contextual inquiry',
  limitations: ['One county only'],
  conflicts: [],
  approver: 'product-owner',
  dated_at: '2026-10-20',
  research_refs: [ref('evidence/research/ke.json')],
  source_kind: 'FIELD_OBSERVATION',
};

const slow4G = { label: 'Slow 4G', ...LIGHTHOUSE_SLOW_4G };
const UNIT: Record<string, string> = {
  STARTUP: 'ms',
  INTERACTION: 'ms',
  MEMORY: 'MB',
  STORAGE: 'MB',
  BATTERY: 'pct_per_hour',
  SYNC: 'ms',
};
const envelope = (): Record<string, unknown> => ({
  device: {
    model: 'Go-2GB',
    ram_gb: 2,
    obtainable_in_country: true,
    country_code: 'KE',
  },
  network_profile: { ...slow4G },
  thresholds: DEVICE_MEASUREMENT_DIMENSIONS.map((dimension) => ({
    dimension,
    limit: 1000,
    unit: UNIT[dimension],
  })),
  measurements: DEVICE_MEASUREMENT_DIMENSIONS.map((dimension) => ({
    dimension,
    value: 400,
    unit: UNIT[dimension],
    device_model: 'Go-2GB',
    network: { ...slow4G },
    evidence_ref: ref(`evidence/device/${dimension}.json`),
  })),
  image_bound_kb: 100,
  background_denied_run: {
    device_model: 'Go-2GB',
    background_work_denied: true,
    foreground_recovery_passed: true,
    evidence_ref: ref('evidence/bg.json'),
  },
});

const journey = (): Record<string, unknown> => ({
  journey: 'GUARDIAN',
  consent_ref: 'consent/2026-11-guardian',
  observations: [
    {
      id: 'o1',
      participant_ref: 'G01',
      text: 'Guardian found the fee balance quickly.',
      contradicts_specification: false,
    },
    {
      id: 'o2',
      participant_ref: 'G02',
      text: 'Guardian could not find the receipt.',
      contradicts_specification: true,
      spec_change_ref: 'sc1',
      ui_change: { ref: 'ui1', changed_at: '2026-11-05T10:00:00Z' },
    },
  ],
  failures: [
    {
      observation_id: 'o2',
      description: 'Receipt not located.',
      recovered: true,
    },
  ],
  triggered_spec_changes: [
    {
      ref: 'sc1',
      kind: 'ACCEPTANCE_CRITERION',
      reviewed_at: '2026-11-02T09:00:00Z',
    },
  ],
});

const rules = (
  calling: string,
  lengths: number[],
  leading: string[],
  example: string,
) => {
  const parsed = parseLocaleRuleSet({
    phone: {
      rule_id: `P-${calling}`,
      calling_code: calling,
      trunk_prefix: '0',
      national_number_lengths: lengths,
      leading_digits: leading,
      display_groups: [3, 3, 3],
      example,
    },
    address: {
      rule_id: `A-${calling}`,
      min_lines: 1,
      max_lines: 6,
      max_line_length: 200,
    },
    name: { rule_id: `N-${calling}`, max_length: 1000 },
    label_sets: ['FAMILY_RELATIONSHIP', 'GENDER', 'RELIGION', 'DISABILITY'],
  });
  if (!parsed.ruleSet) throw new Error(parsed.reasons.join(','));
  return parsed.ruleSet;
};

describe('Feature 11 row proofs', () => {
  it('BP-COUNTRY-RESEARCH-001 BP-COUNTRY-RESEARCH-AC-001 FR-001: a continental claim needs a representative cohort record and weak sources never close it', () => {
    const claim = { scope: 'CONTINENTAL' };
    expect(validateResearchRecord(research, claim).valid).toBe(true);
    // The record is valid for its own cohort only: a continental claim built on one Kenyan cohort is not closed.
    const kenyaOnly = validateResearchRecord(research, {
      scope: 'MULTI_COUNTRY',
      country_codes: ['KE', 'NG'],
    });
    expect(kenyaOnly.valid).toBe(false);
    for (const weak of [
      'GENERATED_PERSONA',
      'SINGLE_URBAN_ANECDOTE',
      'VENDOR_BLOG',
    ]) {
      const verdict = validateResearchRecord(
        { ...research, source_kind: weak },
        claim,
      );
      expect(verdict.valid).toBe(false);
      expect(verdict.reasons).toContain(
        'WEAK_SOURCE_CANNOT_CLOSE_MULTI_COUNTRY_CLAIM',
      );
    }
    for (const field of [
      'recruitment',
      'setting',
      'devices',
      'languages',
      'limitations',
    ] as const) {
      const incomplete: Record<string, unknown> = { ...research };
      delete incomplete[field];
      const verdict = validateResearchRecord(incomplete, claim);
      expect(verdict.valid).toBe(false);
      expect(verdict.reasons).toContain(`${field.toUpperCase()}_MISSING`);
    }
  });

  it('BP-DEVICE-PERFORMANCE-EVIDENCE-001 BP-DEVICE-PERFORMANCE-EVIDENCE-AC-001 FR-002: budgets freeze only from low-end measured evidence with bounded images and background-denied recovery', () => {
    expect(validateDeviceEnvelope(envelope())).toEqual({
      frozen: true,
      reasons: [],
    });
    const missingDim = envelope();
    missingDim.measurements = (
      missingDim.measurements as Array<Record<string, unknown>>
    ).filter((m) => m.dimension !== 'BATTERY');
    expect(validateDeviceEnvelope(missingDim)).toMatchObject({
      frozen: false,
      reasons: expect.arrayContaining(['MEASUREMENT_MISSING']),
    });
    const highRam = envelope();
    (highRam.device as Record<string, unknown>).ram_gb = 6;
    expect(validateDeviceEnvelope(highRam).reasons).toContain(
      'DEVICE_RAM_ABOVE_3_GB',
    );
    const unbounded = envelope();
    unbounded.image_bound_kb = undefined;
    expect(validateDeviceEnvelope(unbounded).reasons).toEqual([
      'IMAGES_UNBOUNDED',
    ]);
    const noRecovery = envelope();
    (
      noRecovery.background_denied_run as Record<string, unknown>
    ).foreground_recovery_passed = false;
    expect(validateDeviceEnvelope(noRecovery)).toEqual({
      frozen: false,
      reasons: ['FOREGROUND_RECOVERY_FAILED'],
    });
  });

  it('BP-JOURNEY-RESEARCH-001 BP-JOURNEY-RESEARCH-AC-001 FR-003: a journey study is consent-safe, records failures and changes the spec before the UI', () => {
    expect(validateJourneyStudy(journey())).toEqual({
      valid: true,
      reasons: [],
    });
    const noConsent = journey();
    delete noConsent.consent_ref;
    expect(validateJourneyStudy(noConsent).reasons).toContain(
      'CONSENT_REF_MISSING',
    );
    const noFailures = journey();
    noFailures.failures = undefined;
    expect(validateJourneyStudy(noFailures).reasons).toContain(
      'FAILURES_NOT_RECORDED',
    );
    // UI change dated BEFORE the reviewed spec change is refused.
    const uiFirst = journey();
    (uiFirst.observations as Array<Record<string, unknown>>)[1].ui_change = {
      ref: 'ui1',
      changed_at: '2026-11-01T09:00:00Z',
    };
    expect(validateJourneyStudy(uiFirst).reasons).toEqual([
      'UI_CHANGE_BEFORE_SPEC_CHANGE',
    ]);
    // Contradictory evidence without any spec change is refused.
    const noSpec = journey();
    const contradicting = (
      noSpec.observations as Array<Record<string, unknown>>
    )[1];
    delete contradicting.spec_change_ref;
    delete contradicting.ui_change;
    expect(validateJourneyStudy(noSpec).reasons).toEqual([
      'CONTRADICTION_WITHOUT_SPEC_CHANGE',
    ]);
  });

  it('BP-LOCALE-CONTACT-001 BP-LOCALE-CONTACT-AC-001 BP-LOCALE-CONTACT-AC-002 FR-004: contact rules come from the selected profile and never from a Kenyan pattern', () => {
    const uganda = rules('256', [9], ['7'], '+256 772 123 456');
    const kenya = rules('254', [9], ['7', '1'], '+254 712 345 678');
    const intl = validateContact(uganda, 'PHONE', '+256 772 123 456');
    const local = validateContact(uganda, 'PHONE', '0772-123-456');
    expect(intl).toMatchObject({ valid: true, canonical: '+256772123456' });
    // Display formatting never changes the stored identity.
    expect(local.canonical).toBe(intl.canonical);
    expect(intl.display).not.toBe(intl.canonical);
    // Kenyan rules do not accept it; the refusal names the profile, not a malformed number.
    expect(
      validateContact(kenya, 'PHONE', '+256 772 123 456').reasons[0].code,
    ).toBe('PHONE_COUNTRY_NOT_IN_SELECTED_PROFILE');
    // Plain-language error with the profile example, no echoed value, no safety facts.
    const refused = validateContact(uganda, 'PHONE', '12');
    expect(refused.reasons[0].message).toContain('+256 772 123 456');
    expect(refused.reasons[0].message).not.toMatch(
      /\+254|safe|emergency|police|ambulance/i,
    );
    expect(JSON.stringify(refused.reasons)).not.toContain('"12"');
    // Non-Western address stored verbatim; single-part name and configurable family labels valid.
    const address = 'ቦሌ ክፍለ ከተማ\nወረዳ 03\nአዲስ አበባ';
    const stored = validateContact(uganda, 'ADDRESS', address);
    expect(stored.valid).toBe(true);
    expect(bytes(stored.canonical as string)).toBe(bytes(address));
    expect(validateName(uganda.name, 'Amara').valid).toBe(true);
    expect(
      validateLabelSet(
        {
          label_set: 'FAMILY_RELATIONSHIP',
          values: ['Aunt (maternal)', 'Elder brother', NOT_RECORDED_LABEL],
          purpose_ref: 'PURPOSE-EMERGENCY',
        },
        null,
      ),
    ).toEqual([]);
  });

  it('BP-LOCALE-DEMOGRAPHICS-001 BP-LOCALE-DEMOGRAPHICS-AC-001 FR-005: sensitive labels are purpose-bound and can never be forced binary', () => {
    for (const set of [
      'FAMILY_RELATIONSHIP',
      'RELIGION',
      'GENDER',
      'DISABILITY',
    ]) {
      expect(
        validateLabelSet(
          { label_set: set, values: ['A', 'B'], purpose_ref: 'PURPOSE-X' },
          null,
        ),
      ).toEqual(['LABEL_NOT_RECORDED_MISSING']);
      expect(
        validateLabelSet(
          {
            label_set: set,
            values: ['A', 'B', NOT_RECORDED_LABEL],
            purpose_ref: null,
          },
          null,
        ),
      ).toEqual(['LABEL_PURPOSE_REQUIRED']);
      expect(
        validateLabelFieldRequirement({ label_set: set, required: true }),
      ).toEqual(['LABEL_REQUIRED_WITHOUT_PURPOSE']);
      expect(
        validateLabelFieldRequirement({
          label_set: set,
          required: true,
          purpose_ref: 'PURPOSE-X',
        }),
      ).toEqual([]);
    }
    expect(
      validateLabelSet(
        {
          label_set: 'GENDER',
          values: ['A', NOT_RECORDED_LABEL],
          purpose_ref: 'P',
        },
        ['RELIGION'],
      ),
    ).toContain('LABEL_SET_NOT_OFFERED_BY_PROFILE');
  });

  it('BP-LOCALE-NAMES-001 BP-LOCALE-NAMES-AC-001 BP-LOCALE-NAMES-AC-002 FR-006: names round-trip byte-for-byte without a first/last split or normalization', () => {
    const names = [
      'Amara',
      'Chukwuemeka Obi Okonkwo',
      'محمد بن عبد الله',
      'ኃይለ ሥላሴ',
      'አበበ',
      'Ọ̀kọ̀nkwọ́'.normalize('NFD'),
    ];
    for (const name of names) {
      const before = bytes(name);
      expect(validateName(null, name)).toEqual({
        valid: true,
        preserved: true,
        reasons: [],
      });
      expect(bytes(name)).toBe(before);
    }
    expect(validateName(null, '   ').reasons[0].message).toBe(
      'Enter the full name as it is written. If there is only one name, that is fine.',
    );
    expect(validateName(null, 'y'.repeat(1001)).reasons[0].code).toBe(
      'NAME_TOO_LONG',
    );
    const base = { phone: {}, address: {}, label_sets: [] };
    expect(
      parseLocaleRuleSet({
        ...base,
        name: { rule_id: 'N', max_length: 1000, require_last_name: true },
      }).reasons,
    ).toContain('NAME_RULES_INVALID');
  });

  it('BP-BLUEPRINT-0336-R03-AC-001 BP-BLUEPRINT-0386-R02-AC-001 BP-RELEASE-AC-010 BP-RELEASE-RECOVERY-001 FR-007: recovery is catalogued, narrow, never enables new operations and never trusts an outage', () => {
    for (const kind of RELEASE_FAILURE_KINDS) {
      expect(RELEASE_FAILURE_CATALOGUE[kind]).toMatchObject({
        failure: kind,
        receipt_immutable: true,
        enables_new_operations: false,
      });
    }
    expect(
      isStrictlyNarrowerScope(
        EMERGENCY_AUTHORITY_SCOPE,
        ORDINARY_PROMOTION_AUTHORITY_SCOPE,
      ),
    ).toBe(true);
    const request = {
      kind: 'DISABLE_OPERATIONS' as const,
      intent_id: 'i1',
      profile_id: 'p1',
      reason_code: 'KEY_COMPROMISE',
      current_operations: ['op.a', 'op.b'],
      operations_to_disable: ['op.b'],
      review_by: '2026-11-13T12:00:00.000Z',
    };
    const now = Date.parse('2026-11-12T12:00:00.000Z');
    expect(decideEmergencyAction(request, now)).toMatchObject({
      accepted: true,
      remaining_operations: ['op.a'],
      adds_operations: false,
    });
    expect(
      decideEmergencyAction({ ...request, operations_to_add: ['op.c'] }, now),
    ).toMatchObject({
      accepted: false,
      refusal: 'EMERGENCY_PATH_CANNOT_ADD_OPERATIONS',
    });
    // Missing profile, bad signature or unreachable control plane: nothing executable; a valid profile is the control.
    const artifact = {
      artifact_digest: 'sha256:art',
      catalogue_digest: 'sha256:cat',
      catalogue_operation_ids: ['op.a', 'op.b'],
      supported_profile_schema_versions: { min: 1, max: 1 },
    };
    const envelope = {
      profile_id: 'p1',
      sequence: 5,
      profile_schema_version: 1,
      artifact_digest: 'sha256:art',
      catalogue_digest: 'sha256:cat',
      effective_from: '2026-11-01T00:00:00.000Z',
      expires_at: '2026-12-01T00:00:00.000Z',
      state: 'ENABLED' as const,
      operations: ['op.a'],
      signature_ref: 'sig',
    };
    const accept: ProfileSignatureVerifier = () => ({
      valid: true,
      verifier_ref: 'v',
    });
    const reject: ProfileSignatureVerifier = () => ({
      valid: false,
      reason: 'SIGNATURE_INVALID',
    });
    const up = {
      status: 'REACHABLE' as const,
      anti_rollback_high_water_mark: 5,
    };
    expect(
      evaluateExecutableOperations(envelope, artifact, now, accept, up),
    ).toMatchObject({ admitted: true, executable_operations: ['op.a'] });
    for (const decision of [
      evaluateExecutableOperations(null, artifact, now, accept, up),
      evaluateExecutableOperations(envelope, artifact, now, reject, up),
      evaluateExecutableOperations(envelope, artifact, now, accept, {
        status: 'UNREACHABLE',
        anti_rollback_high_water_mark: 5,
      }),
      evaluateExecutableOperations(
        { ...envelope, sequence: 4 },
        artifact,
        now,
        accept,
        up,
      ),
    ]) {
      expect(decision.admitted).toBe(false);
      expect(decision.executable_operations).toHaveLength(0);
    }
    // Initiated payment: new effects denied, original payment reconcilable.
    const payment = {
      payment_id: 'pay-1',
      intent_id: 'in-1',
      tenant_id: 't',
      school_id: 's',
      status: 'INITIATED' as const,
      admitted_at: '2026-11-12T11:00:00.000Z',
    };
    const ctx = {
      condition: 'PROFILE_REVOKED' as const,
      fence_at: '2026-11-12T11:30:00.000Z',
      existing_payment: payment,
      authorized_reconciliation_operation_ids: ['op.rec'],
    };
    expect(
      decideInitiatedPaymentRecovery(
        { kind: 'NEW_BUSINESS_EFFECT', operation_id: 'op.pay' },
        ctx,
      ),
    ).toEqual({ outcome: 'DENIED', refusal: 'NEW_BUSINESS_EFFECT_DENIED' });
    expect(
      decideInitiatedPaymentRecovery(
        {
          kind: 'RECONCILE_INITIATED_PAYMENT',
          operation_id: 'op.rec',
          payment_id: 'pay-1',
          intent_id: 'in-1',
          tenant_id: 't',
          school_id: 's',
          action: 'QUERY_PROVIDER_STATUS',
        },
        ctx,
      ),
    ).toMatchObject({
      outcome: 'RECONCILIATION_ALLOWED',
      creates_new_effect: false,
    });
    // Game-day exercise: a complete one is valid; healthy-while-unreachable, erased audit history and unapproved enablement are refused.
    const phases = Object.fromEntries(
      RECOVERY_EXERCISE_PHASES.map((phase, i) => [
        phase,
        { completed_at: `2026-11-12T10:0${i}:00.000Z`, receipt_id: `r-${i}` },
      ]),
    );
    const exercise = {
      exercise_id: 'gd-1',
      profile_id: 'p1',
      started_at: '2026-11-12T09:00:00.000Z',
      completed_at: '2026-11-12T11:00:00.000Z',
      failures_introduced: [...RELEASE_FAILURE_KINDS],
      phases,
      approved_operations: ['op.a'],
      operations_enabled_during: ['op.a'],
      operations_enabled_after: ['op.a'],
      business_history: { before: 10, after: 10 },
      audit_history: { before: 40, after: 55 },
      user_notice_sent: true,
      operator_notice_sent: true,
      control_plane_observations: [
        {
          observed_at: '2026-11-12T10:30:00.000Z',
          status: 'UNREACHABLE',
          reported_profile_health: 'UNHEALTHY',
        },
      ],
    } as unknown as ProfileRecoveryExercise;
    expect(validateProfileRecoveryExercise(exercise)).toEqual({
      valid: true,
      errors: [],
    });
    const outage = {
      ...exercise,
      control_plane_observations: [
        {
          observed_at: '2026-11-12T10:30:00.000Z',
          status: 'UNKNOWN',
          reported_profile_health: 'HEALTHY',
        },
      ],
    } as unknown as ProfileRecoveryExercise;
    expect(validateProfileRecoveryExercise(outage).errors).toContain(
      'CONTROL_PLANE_UNAVAILABILITY_TREATED_AS_HEALTHY',
    );
    expect(
      validateProfileRecoveryExercise({
        ...exercise,
        audit_history: { before: 40, after: 39 },
      }).errors,
    ).toContain('AUDIT_HISTORY_ERASED');
    expect(
      validateProfileRecoveryExercise({
        ...exercise,
        operations_enabled_after: ['op.z'],
      }).errors,
    ).toContain('UNAPPROVED_OPERATION_ENABLED');
  });

  it('BP-TARGET-PROFILE-PROPOSAL-001 BP-TARGET-PROFILE-PROPOSAL-AC-001 FR-008: a proposal needs no artifact, is never ENABLED and never release-admissible', () => {
    const proposal = {
      country_code: 'GH',
      cohort_label: 'Urban public JHS teachers, Accra',
      research_refs: [ref('evidence/research/gh.json')],
      approver: 'product-owner',
      approved_at: '2026-11-01',
      status: 'PROPOSAL',
    };
    expect(validateTargetProfileProposal(proposal)).toEqual({
      valid: true,
      reasons: [],
    });
    expect(
      validateTargetProfileProposal({ ...proposal, status: 'ENABLED' }).reasons,
    ).toEqual(['PROPOSAL_LABELLED_ENABLED']);
    for (const candidate of [
      proposal,
      { ...proposal, status: 'ENABLED' },
      null,
    ]) {
      expect(isAdmissibleForRuntimeRelease(candidate)).toMatchObject({
        admissible: false,
        reason: 'PROPOSAL_NOT_RELEASE_ADMISSIBLE',
      });
    }
  });

  it('BP-BLUEPRINT-0033 FR-011: money carries explicit currency and exact decimals, a country default never reinterprets it, civil dates stay school-local', () => {
    expect(parseExactMoney({ amount: '10.0500', currency: 'GHS' })).toEqual({
      amount: '10.0500',
      currency: 'GHS',
    });
    expect(() => parseExactMoney({ amount: 10.05, currency: 'GHS' })).toThrow(
      'decimal string',
    );
    expect(() =>
      parseExactMoney({ amount: '10.05', currency: undefined }),
    ).toThrow('ISO 4217');
    expect(() => parseExactMoney({ amount: '10.05', currency: 'ghs' })).toThrow(
      'ISO 4217',
    );
    const stored = parseExactMoney({ amount: '0.1', currency: 'UGX' });
    expect(displayCurrency(stored, 'KES')).toBe('UGX');
    expect(
      sumExactMoney([
        stored,
        parseExactMoney({ amount: '0.2', currency: 'UGX' }),
      ]),
    ).toEqual({ amount: '0.3', currency: 'UGX' });
    expect(
      sumExactMoney([
        stored,
        parseExactMoney({ amount: '1', currency: 'KES' }),
      ]),
    ).toEqual({ error: 'CURRENCY_MIX_REJECTED' });
    // Civil date is school-local whatever the device offset; instants need an offset.
    expect(readCivilDate('2026-03-08', -720)).toBe(
      readCivilDate('2026-03-08', 840),
    );
    expect(
      schoolCivilDay(new Date('2026-03-08T22:30:00Z'), 'Africa/Nairobi'),
    ).toBe('2026-03-09');
    expect(
      schoolCivilDay(new Date('2026-03-08T22:30:00Z'), 'Africa/Lagos'),
    ).toBe('2026-03-08');
    expect(isOffsetInstant('2026-03-08T10:00:00')).toBe(false);
    expect(
      calendarVersionFor(
        [
          { version: 1, effectiveFrom: '2026-01-01' },
          { version: 2, effectiveFrom: '2026-06-01' },
        ],
        '2026-03-08',
      )?.version,
    ).toBe(1);
  });
});
