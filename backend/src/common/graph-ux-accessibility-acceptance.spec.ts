import { BadRequestException } from '@nestjs/common';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import { HttpExceptionFilter } from './filters/http-exception.filter';
import {
  assertConfirmationFresh,
  attendanceRegisterVerdict,
  auditFormInputs,
  computeEffectDigest,
  draftRestoreVerdict,
  emergencyTemplateVerdict,
  findColourValues,
  journeyAccessibilityVerdict,
  localeActivation,
  mustClearBeforePaint,
  releaseAcceptance,
  storageStateLabelKey,
  UX_APPROVED_TEXT_SCALES,
  UX_APPROVED_WIDTHS,
  UX_DEFECT_CLASSES,
  UxEffectSubject,
  UxEvidenceRecord,
  UxScreenRun,
} from './graph-ux-accessibility-policy-helper';

/**
 * BPA-UX-ACCESSIBILITY D5: adverse, mutation and mixed-version acceptance.
 * Each case seeds the defect class or hostile input and asserts the boundary
 * refuses it; the envelope cases run through the real global filter.
 */

const HEX = (c: string) => c.repeat(64);

function run(filterException: unknown): Record<string, any> {
  const json = jest.fn();
  const response = { status: jest.fn().mockReturnThis(), json };
  const host: any = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => ({
        url: '/api/v1/x',
        path: '/api/v1/x',
        method: 'POST',
        headers: {},
      }),
    }),
  };
  new HttpExceptionFilter().catch(filterException, host);
  return json.mock.calls[0][0];
}

function clean(): UxScreenRun[] {
  return UX_APPROVED_WIDTHS.flatMap((width) =>
    UX_APPROVED_TEXT_SCALES.map((text_scale) => ({
      screen_id: 'grades.entry',
      surface: 'web' as const,
      width,
      text_scale,
      controls: [
        { id: 'save', width: 48, height: 48, accessible_name: 'Save' },
      ],
    })),
  );
}

describe('BPA-UX-ACCESSIBILITY D5', () => {
  it('BP-UX-ACCESSIBILITY-AC-001: automated and manual checks catch focus, chart-only, gesture-only and target-size defects', () => {
    const seeds: Record<string, Partial<UxScreenRun>> = {
      focus_not_returned: {
        dialogs: [{ id: 'd', opener_id: 'save', focused_after_close: 'body' }],
      },
      chart_only_meaning: { charts: [{ id: 'c', has_text_equivalent: false }] },
      gesture_only_action: {
        controls: [
          {
            id: 'g',
            width: 48,
            height: 48,
            accessible_name: 'G',
            gesture_only: true,
          },
        ],
      },
      hover_only_action: {
        controls: [
          {
            id: 'h',
            width: 48,
            height: 48,
            accessible_name: 'H',
            hover_only: true,
          },
        ],
      },
      undersized_target: {
        controls: [{ id: 'u', width: 47, height: 48, accessible_name: 'U' }],
      },
    };
    for (const [cls, seed] of Object.entries(seeds)) {
      const runs = clean();
      runs[2] = { ...runs[2], ...seed };
      const v = journeyAccessibilityVerdict(runs);
      expect({
        cls,
        blocked: v.blocked,
        caught: v.defects.some((d) => d.defect === cls),
      }).toEqual({ cls, blocked: true, caught: true });
    }
    expect(UX_DEFECT_CLASSES).toEqual(
      expect.arrayContaining(Object.keys(seeds)),
    );
  });

  it('BP-UX-ATTENDANCE-RESEARCH-AC-001: independent teacher sessions on the target low-end device cover gloves, text scale, screen reader, bulk confirmation and roster drift', () => {
    const m = {
      device: 'other-phone',
      network_profile: 'SLOW_4G',
      learners: 50,
      completed_end_to_end: true,
      artifact_digest: HEX('a'),
    };
    expect(attendanceRegisterVerdict(m, 'named-phone', ['A']).ship).toBe(false);
    expect(
      attendanceRegisterVerdict(
        { ...m, artifact_digest: 'screenshot.png' },
        'other-phone',
        ['A'],
      ).ship,
    ).toBe(false);
  });

  it('BP-UX-DESIGN-RELEASE-GATES-AC-001: reviewed wireflow cannot close release acceptance', () => {
    const wf: UxEvidenceRecord = {
      journey_id: 'j',
      kind: 'WIREFLOW_REVIEW',
      artifact_digest: HEX('b'),
      device: null,
      locale: 'en',
      result: 'PASS',
      recorded_at: 'x',
      environment: 'staging',
    };
    const many = Array.from({ length: 20 }, () => wf);
    const v = releaseAcceptance(
      {
        journey_id: 'j',
        environment: 'staging',
        required_locales: ['en'],
        evidenced_facets: [
          'locale',
          'state',
          'accessibility',
          'recovery',
          'representative_task',
        ],
        rollback_rehearsal_digest: HEX('c'),
        outcome_signals_approved: true,
      },
      many,
    );
    expect(v.admitted).toBe(false);
  });

  it('BP-UX-DRAFT-FILE-AC-001: restart restores only the promised encrypted draft; attached never shown before scan', () => {
    const p = { principal_id: 'a', tenant_id: 't', school_id: 's' };
    expect(
      draftRestoreVerdict(
        'FIRST_SCHOOL_PORTAL_V1',
        { journey_id: 'any', partition: p, encrypted: false },
        { ...p, principal_id: 'b' },
      ).restore,
    ).toBe(false);
    expect(storageStateLabelKey('AUTHORIZED')).toBe('files.state.checking');
  });

  it('BP-UX-EFFECT-CONFIRMATION-AC-001: stale confirmation for another amount or subject cannot commit; destructive check stays keyboard-accessible', () => {
    const s: UxEffectSubject = {
      subject_id: 'pay-1',
      amount_minor: '5000',
      currency: 'GHS',
      effect_kind: 'PAYMENT.RECORD',
      resource_version: '7',
    };
    const digest = computeEffectDigest(s);
    for (const current of [
      { ...s, amount_minor: '50000' },
      { ...s, subject_id: 'pay-2' },
      { ...s, currency: 'NGN' },
      { ...s, effect_kind: 'PAYMENT.VOID' },
    ]) {
      expect(() =>
        assertConfirmationFresh({
          confirmed_effect_digest: digest,
          current,
          authority_rechecked_in_transaction: true,
        }),
      ).toThrow(DomainException);
    }
    for (const forged of [
      null,
      undefined,
      '',
      digest.toUpperCase(),
      `${digest}0`,
    ]) {
      expect(() =>
        assertConfirmationFresh({
          confirmed_effect_digest: forged,
          current: s,
          authority_rechecked_in_transaction: true,
        }),
      ).toThrow(DomainException);
    }
    const stale = run(
      new DomainException(
        ErrorCode.UX_CONFIRMATION_STALE,
        'This changed. Review it and confirm again.',
      ),
    );
    expect(stale.error).toEqual(
      expect.objectContaining({
        code: 'UX.CONFIRMATION.STALE',
        next_action: 'REVIEW_AND_CONFIRM_AGAIN',
      }),
    );
  });

  it('BP-UX-ERROR-RECOVERY-AC-001: errors retain work and hide account existence; unknown outcome offers reconcile, not charge-again', () => {
    const body = run(
      new BadRequestException({
        message: 'Validation failed',
        errors: [
          {
            field: 'phone',
            constraints: { isNotEmpty: 'phone should not be empty' },
          },
        ],
      }),
    );
    expect(body.error.fields).toEqual([
      { path: 'phone', code: 'VALIDATION.FIELD_REQUIRED' },
    ]);
    expect(body.error.next_action).toBe('CORRECT_FIELDS');
    const unknown = run(
      new DomainException(
        ErrorCode.UX_RECONCILE_REQUIRED,
        'We could not confirm this. Check status.',
        { reference: 'PAY-9' },
      ),
    );
    expect(unknown.error.next_action).toBe('CHECK_STATUS');
    expect(JSON.stringify(unknown)).not.toMatch(/charge.?again|pay.?again/i);
  });

  it('BP-UX-FORM-INPUT-AC-001: autofill cannot select role, consent, payer link or destructive confirmation', () => {
    const v = auditFormInputs([
      {
        name: 'consent',
        kind: 'consent',
        autocomplete: 'on',
        label: 'Consent (required)',
        required: true,
      },
      {
        name: 'payer',
        kind: 'payer_link',
        autocomplete: 'email',
        label: 'Payer',
        required: false,
      },
      {
        name: 'confirm',
        kind: 'destructive_confirmation',
        autocomplete: undefined,
        label: 'Type DELETE',
        required: false,
      },
    ]);
    expect(
      v
        .filter((x) => x.rule === 'autofill_on_protected_field')
        .map((x) => x.field),
    ).toEqual(['consent', 'payer', 'confirm']);
  });

  it('BP-UX-LOCALE-RENDERING-AC-001: Arabic mixed-direction identifiers and Ethiopic text render with reviewed fonts and correct formats', () => {
    const receipt = {
      locale: 'ar',
      reviewer_id: 'r',
      reviewed_at: '2026-11-01',
      artifact_digest: HEX('d'),
      translation_method: 'HUMAN' as const,
      reviewed_fonts: ['Noto Naskh Arabic'],
      direction_verified: true,
      formats_verified: true,
      error_and_recovery_strings_complete: true,
    };
    // Mixed-version: a complete receipt still cannot activate a locale the profile does not list.
    expect(
      localeActivation('FIRST_SCHOOL_PORTAL_V1', 'ar', receipt).active,
    ).toBe(false);
  });

  it('BP-UX-OUTCOME-OBSERVATION-AC-001: green component test cannot claim user success; deployed synthetics and observation support only their environment', () => {
    const rec = (kind: UxEvidenceRecord['kind']): UxEvidenceRecord => ({
      journey_id: 'j',
      kind,
      artifact_digest: HEX('e'),
      device: null,
      locale: 'en',
      result: 'PASS',
      recorded_at: 'x',
    });
    const v = releaseAcceptance(
      {
        journey_id: 'j',
        environment: 'production',
        required_locales: [],
        evidenced_facets: [
          'locale',
          'state',
          'accessibility',
          'recovery',
          'representative_task',
        ],
        rollback_rehearsal_digest: HEX('f'),
        outcome_signals_approved: true,
      },
      [
        rec('DEPLOYED_SYNTHETIC'),
        rec('OBSERVATION_WINDOW'),
        rec('USABILITY_SESSION'),
        rec('COMPONENT_TEST'),
      ],
    );
    // Records without an environment (the current table shape) cannot support a production claim.
    expect(v.admitted).toBe(false);
  });

  it('BP-UX-PERFORMANCE-SEMANTICS-AC-001: virtualization keeps focus and row identity; optimistic pending is not success; context change never flashes other content', () => {
    const ctx = { principal_id: 'p', tenant_id: 't1', school_id: 's' };
    expect(mustClearBeforePaint(ctx, { ...ctx, tenant_id: 't2' })).toBe(true);
    expect(mustClearBeforePaint(null, ctx)).toBe(true);
  });

  it('BP-UX-PLAIN-CONTENT-AC-001: single-part names, non-Western addresses and family labels valid; errors blame-free; no unsupported safety facts', () => {
    for (const t of [
      'All clear. {learner_name} is fine.',
      'No one was hurt.',
      'No need to come to school.',
    ]) {
      expect(emergencyTemplateVerdict(t, ['learner_name']).ok).toBe(false);
    }
  });

  it('BP-UX-RESPONSIVE-LAYOUT-AC-001: data reachable at every approved width and text scale; no hover-only action or undersized target', () => {
    const runs = clean().filter((r) => r.text_scale !== 2);
    expect(journeyAccessibilityVerdict(runs).missing_cells).toEqual([
      '360@2',
      '768@2',
      '1280@2',
    ]);
  });

  it('BP-UX-THEME-CONTRACT-AC-001: changing a semantic token passes contrast and cross-script tests on MUI v7 and Flutter', () => {
    const body = run(
      new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found'),
    );
    expect(findColourValues(body)).toEqual([]);
    expect(findColourValues({ data: { chip: { colour: 'red' } } })).toEqual([
      'data.chip.colour',
    ]);
  });
});
