/**
 * Feature 40 FR-001..FR-015 row proofs. Every title carries the requirement id
 * and the row id. The units under test are the real pure helpers; nothing is
 * mocked.
 */
import { ErrorCode } from '../errors/error-codes';
import { DomainException } from '../errors/domain.exception';
import {
  errorProjectionTable,
  projectErrorCode,
} from '../errors/error-user-keys';
import {
  auditScreen,
  cachePartitionKey,
  focusAfterVirtualization,
  journeyAccessibilityVerdict,
  mustClearBeforePaint,
  mutationStatusKey,
  reportBySurface,
  UxScreenRun,
} from './ux-accessibility-audit.helper';
import {
  canTransition,
  draftRestoreVerdict,
  resumeOffered,
  storageStateLabelKey,
  uploadsEnabled,
  UX_STORAGE_STATES,
} from './ux-draft-file.helper';
import {
  assertConfirmationFresh,
  computeEffectDigest,
  confirmationSourceGrantsAuthority,
  exactLiteralConfirmed,
  UX_NON_AUTHORITATIVE_CONFIRMATION_SOURCES,
  UxEffectSubject,
} from './ux-effect-confirmation.helper';
import {
  neutralizePreAuthCeremonyError,
  neutralizePreAuthError,
  offersChargeAgain,
  toUxFieldErrors,
  unknownProviderOutcome,
  withoutSubmittedValues,
} from './ux-error-recovery.helper';
import {
  attendanceRegisterVerdict,
  attendanceResearchVerdict,
  implementationAuthorized,
  releaseAcceptance,
  UX_ATTENDANCE_CONDITIONS,
  UxEvidenceRecord,
} from './ux-evidence-gate.helper';
import { auditFormInputs, UxRenderedField } from './ux-form-input.helper';
import {
  directionOf,
  isolateIdentifier,
  localeActivation,
  receiptDefects,
  UxTranslationReceipt,
} from './ux-locale-policy.helper';

const D = (c: string) => c.repeat(64);
const V1 = 'FIRST_SCHOOL_PORTAL_V1';
const NAMED = 'named-low-end-phone';

const goodControl = {
  id: 'save',
  width: 48,
  height: 48,
  accessible_name: 'Save',
};
const run = (over: Partial<UxScreenRun> = {}): UxScreenRun => ({
  screen_id: 's',
  surface: 'web',
  width: 360,
  text_scale: 2,
  controls: [goodControl],
  ...over,
});

function session(
  condition: (typeof UX_ATTENDANCE_CONDITIONS)[number],
  over: Partial<UxEvidenceRecord> = {},
): UxEvidenceRecord {
  return {
    journey_id: 'att',
    kind: 'USABILITY_SESSION',
    artifact_digest: D('a'),
    device: NAMED,
    locale: 'en',
    result: 'PASS',
    recorded_at: '2026-11-01',
    condition,
    independent: true,
    ...over,
  };
}

describe('Feature 40 row proofs', () => {
  it('BP-UX-ACCESSIBILITY-001 FR-001: each seeded defect class is caught, is critical and blocks the journey', () => {
    expect(auditScreen(run())).toEqual([]);
    const seeded: Array<[Partial<UxScreenRun>, string]> = [
      [
        {
          dialogs: [
            { id: 'd', opener_id: 'save', focused_after_close: 'body' },
          ],
        },
        'focus_not_returned',
      ],
      [
        {
          dialogs: [{ id: 'd', opener_id: 'save', focused_after_close: null }],
        },
        'focus_not_returned',
      ],
      [
        { charts: [{ id: 'c', has_text_equivalent: false }] },
        'chart_only_meaning',
      ],
      [
        { controls: [{ ...goodControl, gesture_only: true }] },
        'gesture_only_action',
      ],
      [{ controls: [{ ...goodControl, width: 30 }] }, 'undersized_target'],
      [{ hidden_horizontal_loss_px: 12 }, 'hidden_horizontal_loss'],
    ];
    for (const [over, defect] of seeded) {
      expect(auditScreen(run(over)).map((d) => d.defect)).toEqual([defect]);
    }
    const crit = auditScreen(
      run({ charts: [{ id: 'c', has_text_equivalent: false }] }),
    )[0];
    expect(crit.severity).toBe('critical');
    const clean = [360, 768, 1280].flatMap((width) =>
      [1, 2].map((text_scale) => run({ width, text_scale })),
    );
    expect(journeyAccessibilityVerdict(clean).blocked).toBe(false);
    const bad = clean.map((r, i) =>
      i === 0 ? { ...r, charts: [{ id: 'c', has_text_equivalent: false }] } : r,
    );
    expect(journeyAccessibilityVerdict(bad).blocked).toBe(true);
    // a missing approved width x scale cell also blocks
    expect(journeyAccessibilityVerdict(clean.slice(1)).missing_cells).toEqual([
      '360@1',
    ]);
  });

  it('BP-UX-ACCESSIBILITY-001 FR-002: web and native are reported separately and the native floor is 48 dp', () => {
    const r = reportBySurface([
      run({
        surface: 'web',
        width: 1280,
        controls: [{ ...goodControl, width: 30, target_exception_id: 'ex-1' }],
      }),
      run({ surface: 'native', controls: [{ ...goodControl, width: 47 }] }),
    ]);
    expect(r.web).toEqual([]); // recorded web exception allows the 24 px floor
    expect(r.native.map((d) => d.defect)).toEqual(['undersized_target']);
    expect(r.native[0].surface).toBe('native');
    // the exception never applies to native, and below 24 px fails on web
    expect(
      auditScreen(
        run({
          surface: 'native',
          controls: [
            { ...goodControl, width: 30, target_exception_id: 'ex-1' },
          ],
        }),
      ).length,
    ).toBe(1);
    expect(
      auditScreen(
        run({
          controls: [
            { ...goodControl, width: 20, target_exception_id: 'ex-1' },
          ],
        }),
      ).length,
    ).toBe(1);
  });

  it('BP-UX-ATTENDANCE-RESEARCH-001 FR-003: all five conditions need independent sessions on the named device', () => {
    const all = UX_ATTENDANCE_CONDITIONS.map((c) => session(c));
    expect(attendanceResearchVerdict(all, 'att', NAMED)).toEqual({
      admitted: true,
    });
    expect(attendanceResearchVerdict(all, 'att', null)).toEqual({
      admitted: false,
      missing: ['named_device'],
    });
    expect(
      attendanceResearchVerdict(
        all.filter((s) => s.condition !== 'ROSTER_DRIFT'),
        'att',
        NAMED,
      ),
    ).toEqual({
      admitted: false,
      missing: ['condition:ROSTER_DRIFT'],
    });
    const notIndependent = all.map((s) =>
      s.condition === 'TEXT_SCALE' ? { ...s, independent: false } : s,
    );
    expect(attendanceResearchVerdict(notIndependent, 'att', NAMED)).toEqual({
      admitted: false,
      missing: ['condition:TEXT_SCALE'],
    });
    const otherDevice = all.map((s) => ({ ...s, device: 'dev-laptop' }));
    expect(
      (
        attendanceResearchVerdict(otherDevice, 'att', NAMED) as {
          missing: string[];
        }
      ).missing,
    ).toHaveLength(5);
    // screenshots / developer runs / failed sessions never count
    const weak = UX_ATTENDANCE_CONDITIONS.map((c) =>
      session(c, { kind: 'SCREENSHOT' }),
    );
    expect(attendanceResearchVerdict(weak, 'att', NAMED).admitted).toBe(false);
    const failed = UX_ATTENDANCE_CONDITIONS.map((c) =>
      session(c, { result: 'FAIL' }),
    );
    expect(attendanceResearchVerdict(failed, 'att', NAMED).admitted).toBe(
      false,
    );
  });

  it('BP-UX-ATTENDANCE-RESEARCH-001 FR-004: a 50-learner commit on the named phone over Slow 4G ships, otherwise the rows are withdrawn by receipt', () => {
    const m = {
      device: NAMED,
      network_profile: 'SLOW_4G',
      learners: 50,
      completed_end_to_end: true,
      artifact_digest: D('b'),
    };
    expect(attendanceRegisterVerdict(m, NAMED, ['ATT-1'])).toEqual({
      ship: true,
    });
    for (const bad of [
      { ...m, completed_end_to_end: false },
      { ...m, learners: 49 },
      { ...m, network_profile: 'WIFI' },
      { ...m, device: 'other' },
      { ...m, artifact_digest: 'x' },
    ]) {
      const v = attendanceRegisterVerdict(bad, NAMED, ['ATT-1', 'ATT-2']);
      expect(v.ship).toBe(false);
      if (!v.ship) {
        expect(v.receipt).toMatchObject({
          kind: 'NARROWING_RECEIPT',
          withdrawn_rows: ['ATT-1', 'ATT-2'],
          reason: 'REGISTER_COMMIT_NOT_PROVEN',
        });
      }
    }
    const none = attendanceRegisterVerdict(null, NAMED, ['ATT-1']);
    expect(none.ship === false && none.receipt.measurement_digest).toBeNull();
    expect(attendanceRegisterVerdict(m, null, ['ATT-1']).ship).toBe(false);
  });

  it('BP-UX-DESIGN-RELEASE-GATES-001 FR-005: a wireflow authorizes implementation but cannot close release acceptance', () => {
    const wire: UxEvidenceRecord = {
      journey_id: 'j',
      kind: 'WIREFLOW_REVIEW',
      artifact_digest: D('c'),
      device: null,
      locale: null,
      result: 'PASS',
      recorded_at: 'x',
      environment: 'staging',
    };
    expect(implementationAuthorized([wire], 'j')).toBe(true);
    expect(implementationAuthorized([{ ...wire, kind: 'MOCKUP' }], 'j')).toBe(
      false,
    );
    expect(implementationAuthorized([wire], 'other')).toBe(false);
    const v = releaseAcceptance(
      {
        journey_id: 'j',
        environment: 'staging',
        required_locales: ['en'],
        evidenced_facets: [],
      },
      [wire],
    );
    expect(v.admitted).toBe(false);
    expect((v as { missing: string[] }).missing).toEqual(
      expect.arrayContaining([
        'facet:locale',
        'facet:state',
        'facet:accessibility',
        'facet:recovery',
        'facet:representative_task',
        'deployed_synthetic',
      ]),
    );
  });

  it('BP-UX-DRAFT-FILE-001 FR-006: attached is only reachable through quarantine, scan and authorization; restart restores only the promised encrypted draft', () => {
    expect(canTransition('UPLOADING', 'ATTACHED')).toBe(false);
    expect(canTransition('QUARANTINED', 'ATTACHED')).toBe(false);
    expect(canTransition('SCANNED', 'ATTACHED')).toBe(false);
    expect(canTransition('AUTHORIZED', 'ATTACHED')).toBe(true);
    for (const s of UX_STORAGE_STATES) {
      if (s !== 'ATTACHED')
        expect(storageStateLabelKey(s)).not.toBe('files.state.attached');
    }
    expect(storageStateLabelKey('ATTACHED')).toBe('files.state.attached');
    expect(resumeOffered('tus')).toBe(false); // no proven protocol
    expect(resumeOffered(null)).toBe(false);
    const p = { principal_id: 'a', tenant_id: 't', school_id: 's' };
    // nothing is promised in V1, so even a well-formed encrypted draft is not restored
    expect(
      draftRestoreVerdict(
        V1,
        { journey_id: 'x', partition: p, encrypted: true },
        p,
      ),
    ).toEqual({ restore: false, reason: 'not_promised' });
  });

  it('BP-UX-DRAFT-FILE-001 FR-007: uploads are denied in the first profile and restore never crosses a partition', () => {
    expect(uploadsEnabled(V1)).toBe(false);
    expect(uploadsEnabled('ANY_OTHER')).toBe(false);
    expect(
      draftRestoreVerdict(
        'UNKNOWN_PROFILE',
        {
          journey_id: 'x',
          partition: { principal_id: 'a', tenant_id: 't', school_id: 's' },
          encrypted: false,
        },
        { principal_id: 'b', tenant_id: 't', school_id: 's' },
      ).restore,
    ).toBe(false);
  });

  it('BP-UX-EFFECT-CONFIRMATION-001 FR-008: a confirmation for another amount or subject does not commit; biometrics and labels grant nothing; the exact-literal check is exact', () => {
    const s: UxEffectSubject = {
      subject_id: 'inv-1',
      amount_minor: '10000',
      currency: 'NGN',
      effect_kind: 'PAYMENT.RECORD',
      resource_version: '3',
    };
    const digest = computeEffectDigest(s);
    expect(
      assertConfirmationFresh({
        confirmed_effect_digest: digest,
        current: s,
        authority_rechecked_in_transaction: true,
      }),
    ).toBe(digest);
    const variants: UxEffectSubject[] = [
      { ...s, amount_minor: '10001' },
      { ...s, subject_id: 'inv-2' },
      { ...s, currency: 'KES' },
      { ...s, effect_kind: 'INVOICE.VOID' },
      { ...s, resource_version: '4' },
    ];
    for (const current of variants) {
      let thrown: unknown;
      try {
        assertConfirmationFresh({
          confirmed_effect_digest: digest,
          current,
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
    }
    for (const missing of [undefined, null, '', 'LOCAL_BIOMETRIC', 'confirm']) {
      expect(() =>
        assertConfirmationFresh({
          confirmed_effect_digest: missing,
          current: s,
          authority_rechecked_in_transaction: true,
        }),
      ).toThrow(DomainException);
    }
    for (const src of [
      ...UX_NON_AUTHORITATIVE_CONFIRMATION_SOURCES,
      'anything',
    ]) {
      expect(confirmationSourceGrantsAuthority(src)).toBe(false);
    }
    expect(exactLiteralConfirmed('ADM-0042', 'ADM-0042')).toBe(true);
    expect(exactLiteralConfirmed('ADM-0042', 'adm-0042')).toBe(false);
    expect(exactLiteralConfirmed('ADM-0042', ' ADM-0042')).toBe(false);
    expect(exactLiteralConfirmed('', '')).toBe(false);
    expect(exactLiteralConfirmed('café', 'café')).toBe(true);
  });

  it('BP-UX-ERROR-RECOVERY-001 FR-009: validation errors carry path+code and never the entered value; pre-auth answers are neutral', () => {
    const raw = [
      {
        property: 'email',
        value: 'secret@x.org',
        target: { pw: 'p' },
        constraints: { isEmail: 'bad' },
      },
      { property: 'name', value: '', constraints: { isNotEmpty: 'x' } },
    ];
    expect(toUxFieldErrors(raw)).toEqual([
      { path: 'email', code: ErrorCode.VALIDATION_FIELD_INVALID },
      { path: 'name', code: ErrorCode.VALIDATION_FIELD_REQUIRED },
    ]);
    expect(JSON.stringify(withoutSubmittedValues(raw))).not.toMatch(
      /secret@x\.org|"pw"|"target"|"value"/,
    );
    // unknown account, known account and conflict are indistinguishable
    const a = neutralizePreAuthError(ErrorCode.STUDENT_NOT_FOUND, 404);
    const b = neutralizePreAuthError(ErrorCode.AUTH_MFA_REQUIRED, 401);
    const c = neutralizePreAuthError('CONFLICT', 409);
    expect(a).toEqual(b);
    expect(b).toEqual(c);
    expect(a?.next_action).toBe('CORRECT_FIELDS');
    expect(
      neutralizePreAuthCeremonyError(ErrorCode.AUTH_TOKEN_INVALID, 401),
    ).toEqual(
      neutralizePreAuthCeremonyError(ErrorCode.RESOURCE_ALREADY_EXISTS, 409),
    );
    expect(
      neutralizePreAuthCeremonyError(ErrorCode.AUTH_RATE_LIMITED, 429),
    ).toBeNull();
    for (const p of errorProjectionTable()) expect(p.next_action).toBeTruthy();
  });

  it('BP-UX-ERROR-RECOVERY-001 FR-010: an unknown provider outcome offers only check-status and every code maps to a user key', () => {
    const o = unknownProviderOutcome('ref-123');
    expect(o).toMatchObject({
      code: ErrorCode.UX_RECONCILE_REQUIRED,
      next_action: 'CHECK_STATUS',
      reference: 'ref-123',
      actions: ['CHECK_STATUS'],
    });
    expect(offersChargeAgain(o.actions)).toBe(false);
    for (const a of ['charge_again', 'RETRY_PAYMENT', 'pay_again', 'retry'])
      expect(offersChargeAgain([a])).toBe(true);
    expect(projectErrorCode(ErrorCode.UX_RECONCILE_REQUIRED).next_action).toBe(
      'CHECK_STATUS',
    );
    expect(projectErrorCode(ErrorCode.PAYMENT_GATEWAY_ERROR).next_action).toBe(
      'CHECK_STATUS',
    );
    const table = errorProjectionTable();
    expect(table.length).toBeGreaterThan(0);
    for (const p of table) {
      expect(p.user_key).toMatch(/^errors\./);
      expect(p.next_action).not.toBe('WAIT_AND_RETRY_PAYMENT');
    }
    expect(() => unknownProviderOutcome('')).toThrow(TypeError);
  });

  it('BP-UX-FORM-INPUT-001 FR-011: autofill is off for protected fields, contact tokens are distinct, required is textual and the field is named', () => {
    const f = (over: Partial<UxRenderedField>): UxRenderedField => ({
      name: 'n',
      kind: 'free_text',
      autocomplete: 'off',
      label: 'Label',
      required: false,
      ...over,
    });
    for (const kind of [
      'role',
      'consent',
      'payer_link',
      'guardian_link',
      'destructive_confirmation',
    ] as const) {
      expect(
        auditFormInputs([f({ name: kind, kind, autocomplete: undefined })]),
      ).toEqual([{ field: kind, rule: 'autofill_on_protected_field' }]);
      expect(
        auditFormInputs([f({ name: kind, kind, autocomplete: 'on' })]),
      ).toEqual([{ field: kind, rule: 'autofill_on_protected_field' }]);
      expect(auditFormInputs([f({ name: kind, kind })])).toEqual([]);
    }
    expect(
      auditFormInputs([
        f({
          name: 'g',
          kind: 'guardian_email',
          autocomplete: 'section-guardian email',
        }),
        f({
          name: 'p',
          kind: 'payer_email',
          autocomplete: 'section-payer email',
        }),
      ]),
    ).toEqual([]);
    expect(
      auditFormInputs([
        f({ name: 'g', kind: 'guardian_email', autocomplete: 'email' }),
      ]),
    ).toEqual([{ field: 'g', rule: 'shared_contact_token' }]);
    expect(
      auditFormInputs([f({ name: 'r', required: true, label: 'Name' })]),
    ).toEqual([{ field: 'r', rule: 'required_not_textual' }]);
    expect(
      auditFormInputs([
        f({
          name: 'r',
          required: true,
          label: 'Name',
          required_text: '(required)',
        }),
      ]),
    ).toEqual([]);
    expect(auditFormInputs([f({ name: 'x', label: '  ' })])).toEqual([
      { field: 'x', rule: 'missing_label' },
    ]);
    // backend DTO rejection names the field; the value is never echoed
    const rejected = toUxFieldErrors([
      {
        field: 'guardian',
        children: [
          {
            property: 'phone',
            value: '0801',
            constraints: { isPhoneNumber: 'x' },
          },
        ],
      },
    ]);
    expect(rejected).toEqual([
      { path: 'guardian.phone', code: ErrorCode.VALIDATION_FIELD_INVALID },
    ]);
    expect(JSON.stringify(rejected)).not.toContain('0801');
  });

  it('BP-UX-LOCALE-RENDERING-001 FR-012: a receipt needs human review, non-Inter fonts, direction, formats and complete recovery strings', () => {
    const ok: UxTranslationReceipt = {
      locale: 'am',
      reviewer_id: 'rev',
      reviewed_at: '2026-11-01',
      artifact_digest: D('e'),
      translation_method: 'HUMAN',
      reviewed_fonts: ['Noto Sans Ethiopic'],
      direction_verified: true,
      formats_verified: true,
      error_and_recovery_strings_complete: true,
    };
    expect(receiptDefects(ok, 'am')).toEqual([]);
    expect(receiptDefects(null, 'am')).toEqual(['receipt_missing']);
    expect(
      receiptDefects({ ...ok, translation_method: 'MACHINE' }, 'am'),
    ).toEqual(['machine_translation']);
    expect(receiptDefects({ ...ok, reviewed_fonts: ['Inter'] }, 'am')).toEqual([
      'inter_only_fonts',
    ]);
    expect(receiptDefects({ ...ok, reviewed_fonts: [] }, 'am')).toEqual([
      'inter_only_fonts',
    ]);
    expect(
      receiptDefects(
        {
          ...ok,
          direction_verified: false,
          formats_verified: false,
          error_and_recovery_strings_complete: false,
        },
        'am',
      ),
    ).toEqual([
      'direction_unverified',
      'formats_unverified',
      'recovery_strings_incomplete',
    ]);
    expect(receiptDefects(ok, 'ar')).toEqual(['receipt_locale_mismatch']);
    expect(directionOf('ar')).toBe('rtl');
    expect(directionOf('am')).toBe('ltr');
    expect(isolateIdentifier('INV-001')).toBe('⁨INV-001⁩');
  });

  it('BP-UX-LOCALE-RENDERING-001 FR-013: the first profile activates English only, even with a perfect receipt', () => {
    const perfect: UxTranslationReceipt = {
      locale: 'ar',
      reviewer_id: 'rev',
      reviewed_at: '2026-11-01',
      artifact_digest: D('e'),
      translation_method: 'HUMAN',
      reviewed_fonts: ['Noto Sans Arabic'],
      direction_verified: true,
      formats_verified: true,
      error_and_recovery_strings_complete: true,
    };
    expect(localeActivation(V1, 'en')).toEqual({ active: true });
    expect(localeActivation(V1, 'en-US')).toEqual({ active: true });
    expect(localeActivation(V1, 'ar', perfect)).toEqual({
      active: false,
      reason: 'not_in_profile',
    });
    expect(localeActivation(V1, 'am')).toEqual({
      active: false,
      reason: 'not_in_profile',
    });
    expect(localeActivation('NOPE', 'en')).toEqual({
      active: false,
      reason: 'unknown_profile',
    });
  });

  it('BP-UX-OUTCOME-OBSERVATION-001 FR-014: component tests and wrong-environment evidence never support a claim; every required signal does', () => {
    const rec = (
      kind: UxEvidenceRecord['kind'],
      over: Partial<UxEvidenceRecord> = {},
    ): UxEvidenceRecord => ({
      journey_id: 'j',
      kind,
      artifact_digest: D('f'),
      device: null,
      locale: 'en',
      result: 'PASS',
      recorded_at: 'x',
      environment: 'prod',
      ...over,
    });
    const claim = {
      journey_id: 'j',
      environment: 'prod',
      required_locales: ['en'],
      evidenced_facets: [
        'locale',
        'state',
        'accessibility',
        'recovery',
        'representative_task',
      ] as const,
      rollback_rehearsal_digest: D('9'),
      outcome_signals_approved: true,
    };
    const good = [
      rec('DEPLOYED_SYNTHETIC'),
      rec('OBSERVATION_WINDOW'),
      rec('USABILITY_SESSION'),
    ];
    expect(releaseAcceptance(claim, good)).toEqual({ admitted: true });
    expect(releaseAcceptance(claim, [rec('COMPONENT_TEST')])).toMatchObject({
      admitted: false,
    });
    expect(
      releaseAcceptance(
        claim,
        good.map((r) => ({ ...r, environment: 'staging' })),
      ),
    ).toEqual({
      admitted: false,
      missing: ['deployed_synthetic', 'observation_window', 'locale:en'],
    });
    expect(
      (
        releaseAcceptance(
          { ...claim, rollback_rehearsal_digest: null },
          good,
        ) as { missing: string[] }
      ).missing,
    ).toEqual(['rollback_rehearsal']);
    expect(
      (
        releaseAcceptance(
          { ...claim, outcome_signals_approved: false },
          good,
        ) as { missing: string[] }
      ).missing,
    ).toEqual(['outcome_signals']);
    expect(
      releaseAcceptance(
        claim,
        good.map((r) => ({ ...r, artifact_digest: 'bad' })),
      ).admitted,
    ).toBe(false);
    expect(
      releaseAcceptance(claim, [
        rec('DEPLOYED_SYNTHETIC', { result: 'FAIL' }),
        ...good.slice(1),
      ]).admitted,
    ).toBe(false);
  });

  it('BP-UX-PERFORMANCE-SEMANTICS-001 FR-015: focus follows row identity, pending is never success and a context change clears before paint', () => {
    expect(focusAfterVirtualization('row-7', ['row-6', 'row-7'])).toEqual({
      focus: 'row-7',
      preserved: true,
    });
    expect(focusAfterVirtualization('row-7', ['row-1', 'row-2'])).toEqual({
      focus: null,
      preserved: false,
    });
    expect(focusAfterVirtualization(null, [])).toEqual({
      focus: null,
      preserved: true,
    });
    expect(mutationStatusKey('pending')).not.toBe(
      mutationStatusKey('confirmed'),
    );
    expect(mutationStatusKey('pending')).toBe('status.saving');
    expect(mutationStatusKey('unknown')).toBe('status.check_status');
    expect(mutationStatusKey('failed')).toBe('status.not_saved');
    const a = { principal_id: 'p', tenant_id: 't', school_id: 'a' };
    expect(cachePartitionKey(a)).not.toBe(
      cachePartitionKey({ ...a, principal_id: 'q' }),
    );
    expect(cachePartitionKey(a)).not.toBe(
      cachePartitionKey({ ...a, tenant_id: 'u' }),
    );
    expect(cachePartitionKey(a)).not.toBe(
      cachePartitionKey({ ...a, school_id: 'b' }),
    );
    expect(mustClearBeforePaint(null, a)).toBe(true);
    expect(mustClearBeforePaint(a, { ...a })).toBe(false);
    expect(mustClearBeforePaint(a, { ...a, principal_id: 'q' })).toBe(true);
  });
});
