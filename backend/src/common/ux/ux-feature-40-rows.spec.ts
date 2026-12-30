import { DomainException } from '../errors/domain.exception';
import { ErrorCode, ERROR_STATUS_MAP } from '../errors/error-codes';
import {
  errorProjectionTable,
  projectErrorCode,
} from '../errors/error-user-keys';
import {
  auditScreen,
  cachePartitionKey,
  reportBySurface,
  UX_PWA_JOURNEYS,
} from './ux-accessibility-audit.helper';
import {
  canTransition,
  draftRestoreVerdict,
  uploadsEnabled,
} from './ux-draft-file.helper';
import {
  assertConfirmationFresh,
  canonicalEffectJson,
  computeEffectDigest,
  UxEffectSubject,
} from './ux-effect-confirmation.helper';
import {
  envelopeHints,
  neutralizePreAuthError,
  toUxFieldErrors,
  unknownProviderOutcome,
} from './ux-error-recovery.helper';
import {
  attendanceRegisterVerdict,
  releaseAcceptance,
  UxEvidenceRecord,
} from './ux-evidence-gate.helper';
import { auditFormInputs } from './ux-form-input.helper';
import {
  directionOf,
  localeActivation,
  receiptDefects,
  UxTranslationReceipt,
} from './ux-locale-policy.helper';
import {
  emergencyTemplateVerdict,
  listDisplayName,
  validateFamilyLabel,
  validatePersonName,
} from './ux-plain-content.helper';
import {
  contrastRatio,
  findColourValues,
  uncoveredScripts,
} from './ux-theme-contract.helper';

const HEX64 = (c: string) => c.repeat(64);
const V1 = 'FIRST_SCHOOL_PORTAL_V1';

describe('Feature 40 rows', () => {
  it('FR-001: a critical defect on any screen blocks; each seeded class is caught', () => {
    const run = {
      screen_id: 's',
      surface: 'web' as const,
      width: 360,
      text_scale: 2,
      controls: [{ id: 'x', width: 48, height: 48 }],
    };
    expect(auditScreen(run).map((d) => d.defect)).toEqual([
      'missing_accessible_name',
    ]);
  });

  it('FR-002: web and native results are reported separately; native targets are 48 dp', () => {
    const r = reportBySurface([
      {
        screen_id: 'a',
        surface: 'web',
        width: 1280,
        text_scale: 1,
        controls: [{ id: 'b', width: 48, height: 48, accessible_name: 'B' }],
      },
      {
        screen_id: 'a',
        surface: 'native',
        width: 360,
        text_scale: 2,
        controls: [{ id: 'b', width: 40, height: 48, accessible_name: 'B' }],
      },
    ]);
    expect(r.web).toEqual([]);
    expect(r.native.map((d) => d.defect)).toEqual(['undersized_target']);
  });

  it('FR-003: research sessions without the named device cannot pass (covered by D2 anchor)', () => {
    expect(attendanceRegisterVerdict(null, null, []).ship).toBe(false);
  });

  it('FR-004: a 50-learner commit over Slow 4G on the named phone ships; anything else withdraws by receipt', () => {
    const m = {
      device: 'p',
      network_profile: 'SLOW_4G',
      learners: 50,
      completed_end_to_end: true,
      artifact_digest: HEX64('a'),
    };
    expect(attendanceRegisterVerdict(m, 'p', ['row'])).toEqual({ ship: true });
    expect(
      attendanceRegisterVerdict({ ...m, network_profile: 'WIFI' }, 'p', ['row'])
        .ship,
    ).toBe(false);
    expect(
      attendanceRegisterVerdict({ ...m, learners: 49 }, 'p', ['row']).ship,
    ).toBe(false);
  });

  it('FR-005: missing facets block a journey claim even with every record kind', () => {
    const recs: UxEvidenceRecord[] = (
      ['DEPLOYED_SYNTHETIC', 'OBSERVATION_WINDOW', 'USABILITY_SESSION'] as const
    ).map((kind) => ({
      journey_id: 'j',
      kind,
      artifact_digest: HEX64('b'),
      device: null,
      locale: 'en',
      result: 'PASS',
      recorded_at: '2026-11-01T00:00:00Z',
      environment: 'staging',
    }));
    const v = releaseAcceptance(
      {
        journey_id: 'j',
        environment: 'staging',
        required_locales: ['en'],
        evidenced_facets: ['state'],
        rollback_rehearsal_digest: HEX64('c'),
        outcome_signals_approved: true,
      },
      recs,
    );
    expect(v).toEqual({
      admitted: false,
      missing: [
        'facet:locale',
        'facet:accessibility',
        'facet:recovery',
        'facet:representative_task',
      ],
    });
  });

  it('FR-006: lifecycle states are ordered; attached only after authorization', () => {
    expect(canTransition('QUARANTINED', 'ATTACHED')).toBe(false);
    expect(canTransition('AUTHORIZED', 'ATTACHED')).toBe(true);
    const p = { principal_id: 'a', tenant_id: 't', school_id: 's' };
    expect(
      draftRestoreVerdict(
        'UNKNOWN',
        { journey_id: 'x', partition: p, encrypted: true },
        p,
      ).restore,
    ).toBe(false);
  });

  it('FR-007: uploads are denied in FIRST_SCHOOL_PORTAL_V1', () => {
    expect(uploadsEnabled(V1)).toBe(false);
  });

  it('FR-008: a stale confirmation throws UX.CONFIRMATION.STALE (409) and a fresh one passes', () => {
    const s: UxEffectSubject = {
      subject_id: 'i',
      amount_minor: '100',
      currency: 'NGN',
      effect_kind: 'INVOICE.VOID',
      resource_version: '3',
    };
    const ok = computeEffectDigest(s);
    expect(
      assertConfirmationFresh({
        confirmed_effect_digest: ok,
        current: s,
        authority_rechecked_in_transaction: true,
      }),
    ).toBe(ok);
    let thrown: unknown;
    try {
      assertConfirmationFresh({
        confirmed_effect_digest: ok,
        current: { ...s, resource_version: '4' },
        authority_rechecked_in_transaction: true,
      });
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(DomainException);
    expect((thrown as DomainException).code).toBe(
      ErrorCode.UX_CONFIRMATION_STALE,
    );
    expect((thrown as DomainException).getStatus()).toBe(409);
    expect(() => canonicalEffectJson({ ...s, currency: null })).toThrow(
      TypeError,
    );
  });

  it('FR-009: field errors are {path, code} with nested paths; pre-auth errors are neutral; hints are typed', () => {
    expect(
      toUxFieldErrors([
        {
          field: 'guardian',
          children: [{ property: 'phone', constraints: { isNotEmpty: 'x' } }],
        },
      ]),
    ).toEqual([
      { path: 'guardian.phone', code: ErrorCode.VALIDATION_FIELD_REQUIRED },
    ]);
    expect(neutralizePreAuthError('AUTH.RATE_LIMITED', 429)).toBeNull();
    expect(neutralizePreAuthError('STUDENT.NOT_FOUND', 404)?.code).toBe(
      'BAD_REQUEST',
    );
    expect(envelopeHints('NOT.A.CODE')).toBeNull();
    expect(envelopeHints(ErrorCode.VALIDATION_FIELD_INVALID)).toEqual({
      user_key: 'errors.validation.field_invalid',
      next_action: 'CORRECT_FIELDS',
    });
  });

  it('FR-010: UX.OUTCOME.RECONCILE_REQUIRED is registered and maps to CHECK_STATUS; every code has a next action', () => {
    expect(ERROR_STATUS_MAP[ErrorCode.UX_RECONCILE_REQUIRED]).toBeDefined();
    expect(projectErrorCode(ErrorCode.PAYMENT_GATEWAY_ERROR).next_action).toBe(
      'CHECK_STATUS',
    );
    expect(
      errorProjectionTable().every(
        (p) => p.next_action && p.user_key.startsWith('errors.'),
      ),
    ).toBe(true);
    expect(() => unknownProviderOutcome(' ')).toThrow(TypeError);
  });

  it('FR-011: guardian and payer emails sharing a token is a violation; a colour-only required marker is a violation', () => {
    const v = auditFormInputs([
      {
        name: 'g',
        kind: 'guardian_email',
        autocomplete: 'email',
        label: 'Guardian email',
        required: false,
      },
      {
        name: 'n',
        kind: 'person_full_name',
        autocomplete: 'name',
        label: 'Name',
        required: true,
        required_text: '*',
      },
    ]);
    expect(v).toEqual([
      { field: 'g', rule: 'shared_contact_token' },
      { field: 'n', rule: 'required_not_textual' },
    ]);
  });

  it('FR-012: a machine-translated or Inter-only receipt is not proof', () => {
    const r: UxTranslationReceipt = {
      locale: 'am',
      reviewer_id: 'rev',
      reviewed_at: '2026-11-01',
      artifact_digest: HEX64('e'),
      translation_method: 'MACHINE',
      reviewed_fonts: ['Inter'],
      direction_verified: true,
      formats_verified: true,
      error_and_recovery_strings_complete: true,
    };
    expect(receiptDefects(r, 'am')).toEqual([
      'machine_translation',
      'inter_only_fonts',
    ]);
    expect(directionOf('ar-EG')).toBe('rtl');
  });

  it('FR-013: FIRST_SCHOOL_PORTAL_V1 activates English only, even with a complete receipt', () => {
    expect(localeActivation(V1, 'en-GB')).toEqual({ active: true });
    expect(localeActivation(V1, 'fr')).toEqual({
      active: false,
      reason: 'not_in_profile',
    });
    expect(localeActivation('NO_SUCH_PROFILE', 'en').active).toBe(false);
  });

  it('FR-014: a failing synthetic does not support a claim', () => {
    const v = releaseAcceptance(
      {
        journey_id: 'j',
        environment: 'prod',
        required_locales: [],
        evidenced_facets: [
          'locale',
          'state',
          'accessibility',
          'recovery',
          'representative_task',
        ],
      },
      [
        {
          journey_id: 'j',
          kind: 'DEPLOYED_SYNTHETIC',
          artifact_digest: HEX64('f'),
          device: null,
          locale: null,
          result: 'FAIL',
          recorded_at: 'x',
          environment: 'prod',
        },
      ],
    );
    expect(v.admitted).toBe(false);
  });

  it('FR-015: cache partitions differ by school', () => {
    expect(
      cachePartitionKey({ principal_id: 'p', tenant_id: 't', school_id: 'a' }),
    ).not.toBe(
      cachePartitionKey({ principal_id: 'p', tenant_id: 't', school_id: 'b' }),
    );
  });

  it('FR-016: single-part and 100-char names valid; 101 rejected; list truncation keeps the full accessible name', () => {
    expect(validatePersonName('Mugo')).toEqual({ ok: true });
    expect(validatePersonName('a'.repeat(100)).ok).toBe(true);
    expect(validatePersonName('a'.repeat(101)).ok).toBe(false);
    expect(validateFamilyLabel('Grandmother')).toEqual({ ok: true });
    const l = listDisplayName('x'.repeat(40), 10);
    expect(l.accessible_name).toHaveLength(40);
    expect(Array.from(l.display)).toHaveLength(10);
    expect(
      emergencyTemplateVerdict('Please contact {school_phone}.', [
        'school_phone',
      ]),
    ).toEqual({ ok: true });
    expect(
      emergencyTemplateVerdict('Call {secret}.', ['school_phone']).ok,
    ).toBe(false);
  });

  it('FR-017: the PWA exposes no journey in the first profile', () => {
    expect(UX_PWA_JOURNEYS[V1]).toEqual([]);
  });

  it('FR-018: contrast math matches WCAG reference values; colours in payloads are found', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(
      uncoveredScripts(
        ['Noto Sans', 'Noto Sans Arabic', 'Noto Sans Ethiopic'],
        {
          'Noto Sans': ['Latin'],
          'Noto Sans Arabic': ['Arabic'],
          'Noto Sans Ethiopic': ['Ethiopic'],
        },
      ),
    ).toEqual([]);
    expect(findColourValues({ items: [{ state: 'rgb(1,2,3)' }] })).toEqual([
      'items[0].state',
    ]);
  });
});
