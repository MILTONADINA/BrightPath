// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
// Feature 11 D2 policy-helper anchors (features/anchors/BPA-COUNTRY-PROFILES.json).
// Rows: FR-001, FR-002, FR-003, FR-008, US-11.1 (SC-003, SC-004).
// Other D2 anchors of this file (BP-LOCALE-*, BP-RELEASE-*, BP-BLUEPRINT-*)
// are owned by sibling groups and are added beside these cases.
import {
  AFRICAN_ISO_3166_ALPHA2_CODES,
  COUNTRY_PROFILE_CATALOGUE_STATUSES,
  COUNTRY_PROFILE_DEPENDENT_CLAIMS,
  DEVICE_MEASUREMENT_DIMENSIONS,
  JOURNEY_KINDS,
  LIGHTHOUSE_SLOW_4G,
  isAdmissibleForRuntimeRelease,
  isCountryProfileCatalogueStatus,
  validateCountryProfileVersion,
  validateDeviceEnvelope,
  validateJourneyStudy,
  validateResearchRecord,
  validateTargetProfileProposal,
} from './country-profiles';

const DIGEST = 'a'.repeat(64);
const ref = (path: string): string => `${path}@sha256:${DIGEST}`;

/* ---------------------------- FR-001 fixtures ---------------------------- */

const completeResearchRecord = Object.freeze({
  cohort: Object.freeze({
    label: 'Rural public primary teachers and guardians, Western Kenya',
    country_codes: Object.freeze(['KE']),
  }),
  recruitment: 'Purposive sample of 24 staff via county education office',
  setting: 'Six rural public primary schools with intermittent power',
  devices: Object.freeze(['Android Go 2 GB RAM shared family phone']),
  languages: Object.freeze(['English', 'Swahili']),
  method: 'Contextual inquiry and moderated task walkthroughs',
  limitations: Object.freeze(['One county; no learners under 10 observed']),
  conflicts: Object.freeze([]),
  approver: 'product-owner',
  dated_at: '2026-10-20',
  source_kind: 'FIELD_OBSERVATION',
});

const continentalClaim = Object.freeze({ scope: 'CONTINENTAL' });
const multiCountryClaim = Object.freeze({
  scope: 'MULTI_COUNTRY',
  country_codes: Object.freeze(['KE', 'NG']),
});
const kenyaClaim = Object.freeze({
  scope: 'SINGLE_COUNTRY',
  country_codes: Object.freeze(['KE']),
});

/* ---------------------------- FR-002 fixtures ---------------------------- */

const slow4G = Object.freeze({
  label: 'Lighthouse Slow 4G',
  rtt_ms: LIGHTHOUSE_SLOW_4G.rtt_ms,
  downlink_kbps: LIGHTHOUSE_SLOW_4G.downlink_kbps,
  uplink_kbps: LIGHTHOUSE_SLOW_4G.uplink_kbps,
});
const DEVICE_MODEL = 'Selected-Android-Go-2GB';
const UNITS: Record<string, string> = {
  STARTUP: 'ms',
  INTERACTION: 'ms',
  MEMORY: 'MB',
  STORAGE: 'MB',
  BATTERY: 'pct_per_hour',
  SYNC: 'ms',
};

function completeEnvelope(): Record<string, unknown> {
  return {
    device: {
      model: DEVICE_MODEL,
      ram_gb: 2,
      obtainable_in_country: true,
      country_code: 'KE',
    },
    network_profile: { ...slow4G },
    thresholds: DEVICE_MEASUREMENT_DIMENSIONS.map((dimension) => ({
      dimension,
      limit: 1000,
      unit: UNITS[dimension],
    })),
    measurements: DEVICE_MEASUREMENT_DIMENSIONS.map((dimension) => ({
      dimension,
      value: 500,
      unit: UNITS[dimension],
      device_model: DEVICE_MODEL,
      network: { ...slow4G },
      evidence_ref: ref(`evidence/device/${dimension.toLowerCase()}.json`),
    })),
    image_bound_kb: 120,
    background_denied_run: {
      device_model: DEVICE_MODEL,
      background_work_denied: true,
      foreground_recovery_passed: true,
      evidence_ref: ref('evidence/device/background-denied.json'),
    },
  };
}

/* ---------------------------- FR-003 fixtures ---------------------------- */

function completeJourneyStudy(): Record<string, unknown> {
  return {
    journey: 'TEACHER',
    consent_ref: 'consent/2026-10-teacher-study',
    observations: [
      {
        id: 'obs-1',
        participant_ref: 'T07',
        text: 'Participant marked attendance offline and recovered after reconnecting.',
        contradicts_specification: false,
      },
      {
        id: 'obs-2',
        participant_ref: 'T09',
        text: 'Participant expected the register to show yesterday first.',
        contradicts_specification: true,
        spec_change_ref: 'spec-change-1',
        ui_change: { ref: 'ui-change-1', changed_at: '2026-10-25T10:00:00Z' },
      },
    ],
    failures: [
      {
        observation_id: 'obs-2',
        description: 'Could not find the previous day register.',
        recovered: true,
      },
    ],
    triggered_spec_changes: [
      {
        ref: 'spec-change-1',
        kind: 'ACCEPTANCE_CRITERION',
        reviewed_at: '2026-10-22T09:00:00Z',
      },
    ],
  };
}

/* --------------------------- FR-008 fixtures ----------------------------- */

function completeProfileVersion(
  status: string = 'EVIDENCED',
): Record<string, unknown> {
  const evidence: Record<string, string[]> = {};
  for (const claim of COUNTRY_PROFILE_DEPENDENT_CLAIMS) {
    evidence[claim] = [ref(`evidence/ke/${claim}.json`)];
  }
  return {
    country_code: 'KE',
    version: 1,
    institution_types: ['PRIMARY'],
    locales: ['en-KE'],
    scripts: ['Latn'],
    direction: 'LTR',
    timezone_policy: { iana_zone: 'Africa/Nairobi' },
    calendar_policy: { calendar: 'gregory' },
    phone_rules: { rule_set_ref: 'phone/ke/v1' },
    address_rules: { rule_set_ref: 'address/ke/v1' },
    name_rules: { rule_set_ref: 'names/v1' },
    label_sets: { family: 'labels/family/v1' },
    currencies: ['KES'],
    device_envelope_ref: ref('evidence/device/envelope.json'),
    evidence_refs: evidence,
    status,
  };
}

const completeTargetProposal = Object.freeze({
  country_code: 'KE',
  cohort_label: 'Rural public primary teachers, Western Kenya',
  research_refs: Object.freeze([ref('evidence/research/ke-teachers.json')]),
  approver: 'product-owner',
  approved_at: '2026-10-28',
  status: 'PROPOSAL',
});

describe('graph country profiles policy helper', () => {
  // FR-001 / US-11.1 / SC-003
  it('BP-COUNTRY-RESEARCH-AC-001: A generated persona, one urban anecdote or vendor blog cannot close', () => {
    for (const weak of [
      'GENERATED_PERSONA',
      'SINGLE_URBAN_ANECDOTE',
      'VENDOR_BLOG',
    ]) {
      const record = { ...completeResearchRecord, source_kind: weak };
      for (const claim of [continentalClaim, multiCountryClaim]) {
        const verdict = validateResearchRecord(record, claim);
        expect(verdict.valid).toBe(false);
        expect(verdict.reasons).toContain(
          'WEAK_SOURCE_CANNOT_CLOSE_MULTI_COUNTRY_CLAIM',
        );
      }
      // Deny by default for a single-country claim as well.
      expect(validateResearchRecord(record, kenyaClaim).reasons).toContain(
        'WEAK_SOURCE_NOT_REPRESENTATIVE',
      );
    }

    // A vendor blog with no cohort fields names every missing field at once.
    const vendorOnly = validateResearchRecord(
      { source_kind: 'VENDOR_BLOG', approver: 'x', dated_at: '2026-10-01' },
      continentalClaim,
    );
    expect(vendorOnly.valid).toBe(false);
    expect(vendorOnly.reasons).toEqual(
      expect.arrayContaining([
        'COHORT_MISSING',
        'RECRUITMENT_MISSING',
        'SETTING_MISSING',
        'DEVICES_MISSING',
        'LANGUAGES_MISSING',
        'LIMITATIONS_MISSING',
      ]),
    );

    const missingFields: ReadonlyArray<readonly [string, string]> = [
      ['recruitment', 'RECRUITMENT_MISSING'],
      ['setting', 'SETTING_MISSING'],
      ['devices', 'DEVICES_MISSING'],
      ['languages', 'LANGUAGES_MISSING'],
      ['limitations', 'LIMITATIONS_MISSING'],
    ];
    for (const [field, reason] of missingFields) {
      const record: Record<string, unknown> = { ...completeResearchRecord };
      delete record[field];
      const verdict = validateResearchRecord(record, kenyaClaim);
      expect(verdict.valid).toBe(false);
      expect(verdict.reasons).toContain(reason);
    }
    expect(
      validateResearchRecord(
        { ...completeResearchRecord, limitations: [] },
        kenyaClaim,
      ).reasons,
    ).toContain('LIMITATIONS_MISSING');

    // The record speaks only for its actual cohort.
    expect(
      validateResearchRecord(completeResearchRecord, multiCountryClaim).reasons,
    ).toEqual(['COHORT_DOES_NOT_COVER_CLAIMED_COUNTRY']);
    expect(
      validateResearchRecord(
        { ...completeResearchRecord, source_kind: 'BLOG_POST' },
        kenyaClaim,
      ).reasons,
    ).toContain('SOURCE_KIND_UNKNOWN');
    expect(validateResearchRecord(null, kenyaClaim).valid).toBe(false);
    expect(validateResearchRecord(completeResearchRecord, {}).reasons).toEqual([
      'CLAIM_SCOPE_INVALID',
    ]);

    // Complete fixture is accepted (continental and single-country claims).
    expect(validateResearchRecord(completeResearchRecord, kenyaClaim)).toEqual({
      valid: true,
      reasons: [],
    });
    expect(
      validateResearchRecord(completeResearchRecord, continentalClaim).valid,
    ).toBe(true);
    expect(AFRICAN_ISO_3166_ALPHA2_CODES).toHaveLength(54);
  });

  // FR-002 / US-11.1 / SC-004
  it('BP-DEVICE-PERFORMANCE-EVIDENCE-AC-001: Startup, interaction, memory, storage, battery and sync', () => {
    expect(validateDeviceEnvelope(completeEnvelope())).toEqual({
      frozen: true,
      reasons: [],
    });

    const overRam = completeEnvelope();
    (overRam.device as Record<string, unknown>).ram_gb = 4;
    expect(validateDeviceEnvelope(overRam).reasons).toContain(
      'DEVICE_RAM_ABOVE_3_GB',
    );

    const notObtainable = completeEnvelope();
    (notObtainable.device as Record<string, unknown>).obtainable_in_country =
      false;
    expect(validateDeviceEnvelope(notObtainable).reasons).toContain(
      'DEVICE_NOT_OBTAINABLE_IN_COUNTRY',
    );

    for (const dimension of DEVICE_MEASUREMENT_DIMENSIONS) {
      const missing = completeEnvelope();
      missing.measurements = (
        missing.measurements as Array<Record<string, unknown>>
      ).filter((m) => m.dimension !== dimension);
      const verdict = validateDeviceEnvelope(missing);
      expect(verdict.frozen).toBe(false);
      expect(verdict.reasons).toContain('MEASUREMENT_MISSING');
    }

    // A fast network (4G LTE-like) is not evidence.
    const fast = completeEnvelope();
    fast.network_profile = {
      label: 'Fast 4G',
      rtt_ms: 40,
      downlink_kbps: 9000,
      uplink_kbps: 9000,
    };
    expect(validateDeviceEnvelope(fast).reasons).toContain(
      'NETWORK_BETTER_THAN_SLOW_4G',
    );
    const fastMeasurement = completeEnvelope();
    const measurements = fastMeasurement.measurements as Array<
      Record<string, unknown>
    >;
    measurements[0] = {
      ...measurements[0],
      network: {
        label: 'wifi',
        rtt_ms: 10,
        downlink_kbps: 50000,
        uplink_kbps: 20000,
      },
    };
    expect(validateDeviceEnvelope(fastMeasurement)).toEqual({
      frozen: false,
      reasons: [
        'MEASUREMENT_NETWORK_BETTER_THAN_SLOW_4G',
        'MEASUREMENT_MISSING',
      ],
    });

    const otherDevice = completeEnvelope();
    (
      otherDevice.measurements as Array<Record<string, unknown>>
    )[1].device_model = 'Flagship-12GB';
    expect(validateDeviceEnvelope(otherDevice).reasons).toContain(
      'MEASUREMENT_NOT_ON_SELECTED_DEVICE',
    );

    const unbounded = completeEnvelope();
    unbounded.image_bound_kb = null;
    expect(validateDeviceEnvelope(unbounded).reasons).toEqual([
      'IMAGES_UNBOUNDED',
    ]);

    const noBackgroundRun = completeEnvelope();
    noBackgroundRun.background_denied_run = null;
    expect(validateDeviceEnvelope(noBackgroundRun).reasons).toEqual([
      'BACKGROUND_DENIED_RUN_MISSING',
    ]);

    const recoveryFailed = completeEnvelope();
    (
      recoveryFailed.background_denied_run as Record<string, unknown>
    ).foreground_recovery_passed = false;
    expect(validateDeviceEnvelope(recoveryFailed).reasons).toEqual([
      'FOREGROUND_RECOVERY_FAILED',
    ]);

    const backgroundAllowed = completeEnvelope();
    (
      backgroundAllowed.background_denied_run as Record<string, unknown>
    ).background_work_denied = false;
    expect(validateDeviceEnvelope(backgroundAllowed).reasons).toContain(
      'BACKGROUND_WORK_NOT_DENIED',
    );
    expect(validateDeviceEnvelope(undefined).frozen).toBe(false);
  });

  // FR-003 / US-11.1
  it('BP-JOURNEY-RESEARCH-AC-001: A teacher/guardian/learner/admin journey study records consent-safe', () => {
    for (const journey of JOURNEY_KINDS) {
      expect(
        validateJourneyStudy({ ...completeJourneyStudy(), journey }),
      ).toEqual({ valid: true, reasons: [] });
    }
    expect(
      validateJourneyStudy({ ...completeJourneyStudy(), journey: 'NURSE' })
        .reasons,
    ).toContain('JOURNEY_UNKNOWN');

    const noConsent = completeJourneyStudy();
    delete noConsent.consent_ref;
    expect(validateJourneyStudy(noConsent).reasons).toContain(
      'CONSENT_REF_MISSING',
    );

    const withText = (text: string): Record<string, unknown> => {
      const study = completeJourneyStudy();
      const observations = study.observations as Array<Record<string, unknown>>;
      observations[0] = { ...observations[0], text };
      return study;
    };
    expect(
      validateJourneyStudy(withText('She wrote to amina.k@example.org'))
        .reasons,
    ).toContain('EMAIL_SHAPED_VALUE');
    expect(
      validateJourneyStudy(withText('Called back on +254 712 345 678')).reasons,
    ).toContain('PHONE_SHAPED_VALUE');
    expect(
      validateJourneyStudy(withText('Mrs Wanjiru could not log in')).reasons,
    ).toContain('NAME_SHAPED_VALUE');
    // An ISO date is not mistaken for a phone number.
    expect(validateJourneyStudy(withText('Seen on 2026-10-20')).valid).toBe(
      true,
    );

    const named = completeJourneyStudy();
    (named.observations as Array<Record<string, unknown>>)[0].participant_ref =
      'Amina Otieno';
    expect(validateJourneyStudy(named).reasons).toContain(
      'PARTICIPANT_NOT_PSEUDONYMOUS',
    );
    const identifyingField = completeJourneyStudy();
    (identifyingField.observations as Array<Record<string, unknown>>)[0].phone =
      'redacted';
    expect(validateJourneyStudy(identifyingField).reasons).toContain(
      'IDENTIFYING_FIELD_PRESENT',
    );

    const noFailures = completeJourneyStudy();
    delete noFailures.failures;
    expect(validateJourneyStudy(noFailures).reasons).toContain(
      'FAILURES_NOT_RECORDED',
    );

    // Contradictory evidence changes the specification/AC BEFORE the UI.
    const uiWithoutSpec = completeJourneyStudy();
    const contradicting = (
      uiWithoutSpec.observations as Array<Record<string, unknown>>
    )[1];
    delete contradicting.spec_change_ref;
    expect(validateJourneyStudy(uiWithoutSpec).reasons).toContain(
      'UI_CHANGE_BEFORE_SPEC_CHANGE',
    );

    const contradictionOnly = completeJourneyStudy();
    const pending = (
      contradictionOnly.observations as Array<Record<string, unknown>>
    )[1];
    delete pending.spec_change_ref;
    delete pending.ui_change;
    expect(validateJourneyStudy(contradictionOnly).reasons).toEqual([
      'CONTRADICTION_WITHOUT_SPEC_CHANGE',
    ]);

    const uiFirst = completeJourneyStudy();
    (uiFirst.observations as Array<Record<string, unknown>>)[1].ui_change = {
      ref: 'ui-change-1',
      changed_at: '2026-10-21T09:00:00Z',
    };
    expect(validateJourneyStudy(uiFirst).reasons).toEqual([
      'UI_CHANGE_BEFORE_SPEC_CHANGE',
    ]);

    const unknownSpec = completeJourneyStudy();
    unknownSpec.triggered_spec_changes = [];
    expect(validateJourneyStudy(unknownSpec).reasons).toEqual(
      expect.arrayContaining([
        'SPEC_CHANGE_REF_UNKNOWN',
        'UI_CHANGE_BEFORE_SPEC_CHANGE',
      ]),
    );
  });

  // FR-008 / FR-009 / US-11.1 / SC-003
  it('BP-TARGET-PROFILE-PROPOSAL-AC-001: Engineering can specify an approved country/cohort test target', () => {
    // A proposal needs no built artifact.
    expect(validateTargetProfileProposal(completeTargetProposal)).toEqual({
      valid: true,
      reasons: [],
    });
    expect(
      validateTargetProfileProposal({
        ...completeTargetProposal,
        status: 'ENABLED',
      }).reasons,
    ).toEqual(['PROPOSAL_LABELLED_ENABLED']);

    // ...and never satisfies runtime release admission, whatever it carries.
    for (const candidate of [
      completeTargetProposal,
      { ...completeTargetProposal, status: 'ENABLED' },
      completeProfileVersion('EVIDENCED'),
      null,
    ]) {
      expect(isAdmissibleForRuntimeRelease(candidate)).toEqual({
        admissible: false,
        reason: 'PROPOSAL_NOT_RELEASE_ADMISSIBLE',
        reasons: ['PROPOSAL_NOT_RELEASE_ADMISSIBLE'],
      });
    }

    // Catalogue states exclude ENABLED.
    expect(COUNTRY_PROFILE_CATALOGUE_STATUSES).toEqual([
      'PROPOSAL',
      'EVIDENCED',
      'RETIRED',
    ]);
    expect(isCountryProfileCatalogueStatus('ENABLED')).toBe(false);
    expect(isCountryProfileCatalogueStatus('EVIDENCED')).toBe(true);
    expect(
      validateCountryProfileVersion(completeProfileVersion('ENABLED')).reasons,
    ).toEqual(['STATUS_ENABLED_IS_NOT_A_CATALOGUE_STATE']);
    expect(
      validateCountryProfileVersion(completeProfileVersion('ACTIVE')).reasons,
    ).toEqual(['STATUS_UNKNOWN']);

    // Complete EVIDENCED version is accepted.
    expect(validateCountryProfileVersion(completeProfileVersion())).toEqual({
      valid: true,
      reasons: [],
      unavailable_claims: [],
    });

    // EVIDENCED requires evidence for every dependent claim.
    const thin = completeProfileVersion();
    (thin.evidence_refs as Record<string, unknown>).phone_rules = [];
    const thinVerdict = validateCountryProfileVersion(thin);
    expect(thinVerdict.reasons).toEqual(['EVIDENCED_CLAIM_WITHOUT_EVIDENCE']);
    expect(thinVerdict.unavailable_claims).toEqual(['phone_rules']);

    // A PROPOSAL may lack evidence; the claim is reported unavailable.
    const proposal = completeProfileVersion('PROPOSAL');
    proposal.evidence_refs = {};
    proposal.device_envelope_ref = null;
    const proposalVerdict = validateCountryProfileVersion(proposal);
    expect(proposalVerdict.valid).toBe(true);
    expect(proposalVerdict.unavailable_claims).toEqual(
      COUNTRY_PROFILE_DEPENDENT_CLAIMS,
    );

    for (const [field, value, reason] of [
      ['country_code', 'ke', 'COUNTRY_CODE_INVALID'],
      ['country_code', 'XX', 'COUNTRY_CODE_INVALID'],
      ['country_code', 'KEN', 'COUNTRY_CODE_INVALID'],
      ['version', 1.5, 'VERSION_NOT_POSITIVE_INTEGER'],
      ['version', 0, 'VERSION_NOT_POSITIVE_INTEGER'],
      ['phone_rules', undefined, 'PHONE_RULES_MISSING'],
      ['currencies', ['shilling'], 'CURRENCIES_INVALID'],
      ['scripts', ['latin'], 'SCRIPTS_INVALID'],
    ] as const) {
      const record = completeProfileVersion();
      record[field] = value;
      expect(validateCountryProfileVersion(record).reasons).toContain(reason);
    }
  });
});
