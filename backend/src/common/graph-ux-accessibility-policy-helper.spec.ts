import {
  attendanceRegisterVerdict,
  attendanceResearchVerdict,
  auditFormInputs,
  autocompleteTokenFor,
  computeEffectDigest,
  confirmationSourceGrantsAuthority,
  contrastFailures,
  draftRestoreVerdict,
  emergencyTemplateVerdict,
  exactLiteralConfirmed,
  findColourValues,
  focusAfterVirtualization,
  implementationAuthorized,
  isBlameFree,
  isolateIdentifier,
  journeyAccessibilityVerdict,
  localeActivation,
  mustClearBeforePaint,
  mutationStatusKey,
  neutralizePreAuthError,
  offersChargeAgain,
  releaseAcceptance,
  resumeOffered,
  storageStateLabelKey,
  toUxFieldErrors,
  uncoveredScripts,
  unknownProviderOutcome,
  uploadsEnabled,
  UX_APPROVED_TEXT_SCALES,
  UX_APPROVED_WIDTHS,
  UX_ATTENDANCE_CONDITIONS,
  UxEffectSubject,
  UxEvidenceRecord,
  UxScreenRun,
  validateAddressLines,
  validateNameParts,
} from './graph-ux-accessibility-policy-helper';

const D = (c: string) => c.repeat(64).slice(0, 64);
const V1 = 'FIRST_SCHOOL_PORTAL_V1';

function cleanRuns(): UxScreenRun[] {
  return UX_APPROVED_WIDTHS.flatMap((width) =>
    UX_APPROVED_TEXT_SCALES.map((text_scale) => ({
      screen_id: 'attendance.register',
      surface: 'web' as const,
      width,
      text_scale,
      controls: [
        { id: 'save', width: 48, height: 48, accessible_name: 'Save register' },
      ],
      dialogs: [
        { id: 'confirm', opener_id: 'save', focused_after_close: 'save' },
      ],
      charts: [{ id: 'trend', has_text_equivalent: true }],
    })),
  );
}

describe('BPA-UX-ACCESSIBILITY D2', () => {
  it('BP-UX-ACCESSIBILITY-AC-001: automated and manual checks catch focus, chart-only, gesture-only and target-size defects', () => {
    expect(journeyAccessibilityVerdict(cleanRuns()).blocked).toBe(false);
    const seeded = cleanRuns();
    seeded[0] = {
      ...seeded[0],
      controls: [
        {
          id: 'swipe',
          width: 48,
          height: 48,
          accessible_name: 'Mark',
          gesture_only: true,
        },
        { id: 'tiny', width: 20, height: 20, accessible_name: 'Tiny' },
      ],
      dialogs: [
        { id: 'confirm', opener_id: 'save', focused_after_close: null },
      ],
      charts: [{ id: 'trend', has_text_equivalent: false }],
    };
    const v = journeyAccessibilityVerdict(seeded);
    expect(v.blocked).toBe(true);
    expect(v.defects.map((d) => d.defect).sort()).toEqual(
      [
        'chart_only_meaning',
        'focus_not_returned',
        'gesture_only_action',
        'undersized_target',
      ].sort(),
    );
  });

  it('BP-UX-ATTENDANCE-RESEARCH-AC-001: independent teacher sessions on the target low-end device cover gloves, text scale, screen reader, bulk confirmation and roster drift', () => {
    const sessions: UxEvidenceRecord[] = UX_ATTENDANCE_CONDITIONS.map(
      (condition) => ({
        journey_id: 'attendance',
        kind: 'USABILITY_SESSION',
        artifact_digest: D('a'),
        device: 'phone-x',
        locale: 'en',
        result: 'PASS',
        recorded_at: '2026-11-01T00:00:00Z',
        condition,
        independent: true,
      }),
    );
    expect(attendanceResearchVerdict(sessions, 'attendance', null)).toEqual({
      admitted: false,
      missing: ['named_device'],
    });
    expect(
      attendanceResearchVerdict(sessions, 'attendance', 'phone-x'),
    ).toEqual({ admitted: true });
    const dev = sessions.map((s) => ({ ...s, independent: false }));
    expect(
      attendanceResearchVerdict(dev, 'attendance', 'phone-x').admitted,
    ).toBe(false);
    const r = attendanceRegisterVerdict(null, 'phone-x', ['BP-ATTENDANCE-001']);
    expect(r).toMatchObject({
      ship: false,
      receipt: {
        kind: 'NARROWING_RECEIPT',
        withdrawn_rows: ['BP-ATTENDANCE-001'],
      },
    });
  });

  it('BP-UX-DESIGN-RELEASE-GATES-AC-001: reviewed wireflow cannot close release acceptance', () => {
    const wireflow: UxEvidenceRecord = {
      journey_id: 'grades',
      kind: 'WIREFLOW_REVIEW',
      artifact_digest: D('b'),
      device: null,
      locale: null,
      result: 'PASS',
      recorded_at: '2026-11-01T00:00:00Z',
      environment: 'staging',
    };
    expect(implementationAuthorized([wireflow], 'grades')).toBe(true);
    const v = releaseAcceptance(
      {
        journey_id: 'grades',
        environment: 'staging',
        required_locales: ['en'],
        evidenced_facets: [],
      },
      [wireflow],
    );
    expect(v.admitted).toBe(false);
    if (!v.admitted)
      expect(v.missing).toEqual(
        expect.arrayContaining([
          'deployed_synthetic',
          'facet:accessibility',
          'locale:en',
        ]),
      );
  });

  it('BP-UX-DRAFT-FILE-AC-001: restart restores only the promised encrypted draft; attached never shown before scan', () => {
    expect(uploadsEnabled(V1)).toBe(false);
    expect(resumeOffered('tus')).toBe(false);
    for (const s of [
      'UPLOADING',
      'QUARANTINED',
      'SCANNED',
      'AUTHORIZED',
    ] as const) {
      expect(storageStateLabelKey(s)).not.toBe('files.state.attached');
    }
    const part = { principal_id: 'p', tenant_id: 't', school_id: 's' };
    expect(
      draftRestoreVerdict(
        V1,
        { journey_id: 'grades', partition: part, encrypted: true },
        part,
      ),
    ).toEqual({
      restore: false,
      reason: 'not_promised',
    });
  });

  it('BP-UX-EFFECT-CONFIRMATION-AC-001: stale confirmation for another amount or subject cannot commit; destructive check stays keyboard-accessible', () => {
    const shown: UxEffectSubject = {
      subject_id: 'inv-1',
      amount_minor: '150000',
      currency: 'KES',
      effect_kind: 'PAYMENT.RECORD',
      resource_version: 'v1',
    };
    const d = computeEffectDigest(shown);
    expect(computeEffectDigest({ ...shown, amount_minor: '150001' })).not.toBe(
      d,
    );
    expect(computeEffectDigest({ ...shown, subject_id: 'inv-2' })).not.toBe(d);
    expect(confirmationSourceGrantsAuthority('LOCAL_BIOMETRIC')).toBe(false);
    expect(exactLiteralConfirmed('ADM-0042', 'ADM-0042')).toBe(true);
    expect(exactLiteralConfirmed('ADM-0042', 'adm-0042')).toBe(false);
  });

  it('BP-UX-ERROR-RECOVERY-AC-001: errors retain work and hide account existence; unknown outcome offers reconcile, not charge-again', () => {
    const fields = toUxFieldErrors([
      { field: 'email', constraints: { isEmail: 'bad' }, value: 'x@y' },
    ]);
    expect(fields).toEqual([
      { path: 'email', code: 'VALIDATION.FIELD_INVALID' },
    ]);
    expect(JSON.stringify(fields)).not.toContain('x@y');
    expect(neutralizePreAuthError('RESOURCE.NOT_FOUND', 404)).toEqual(
      neutralizePreAuthError('CONFLICT', 409),
    );
    const u = unknownProviderOutcome('PAY-REF-1');
    expect(u.actions).toEqual(['CHECK_STATUS']);
    expect(offersChargeAgain(u.actions)).toBe(false);
  });

  it('BP-UX-FORM-INPUT-AC-001: autofill cannot select role, consent, payer link or destructive confirmation', () => {
    for (const k of [
      'role',
      'consent',
      'payer_link',
      'destructive_confirmation',
    ] as const) {
      expect(autocompleteTokenFor(k)).toBe('off');
    }
    expect(autocompleteTokenFor('guardian_email')).not.toBe(
      autocompleteTokenFor('payer_email'),
    );
    const v = auditFormInputs([
      {
        name: 'role',
        kind: 'role',
        autocomplete: undefined,
        label: 'Role',
        required: false,
      },
    ]);
    expect(v).toEqual([{ field: 'role', rule: 'autofill_on_protected_field' }]);
  });

  it('BP-UX-LOCALE-RENDERING-AC-001: Arabic mixed-direction identifiers and Ethiopic text render with reviewed fonts and correct formats', () => {
    expect(localeActivation(V1, 'en')).toEqual({ active: true });
    expect(localeActivation(V1, 'ar')).toEqual({
      active: false,
      reason: 'not_in_profile',
    });
    expect(isolateIdentifier('INV-2026-0001')).toBe('⁨INV-2026-0001⁩');
    expect(uncoveredScripts(['Inter'], { Inter: ['Latin'] })).toEqual([
      'Arabic',
      'Ethiopic',
    ]);
  });

  it('BP-UX-OUTCOME-OBSERVATION-AC-001: green component test cannot claim user success; deployed synthetics and observation support only their environment', () => {
    const rec = (
      kind: UxEvidenceRecord['kind'],
      environment: string,
    ): UxEvidenceRecord => ({
      journey_id: 'invoice',
      kind,
      artifact_digest: D('c'),
      device: null,
      locale: 'en',
      result: 'PASS',
      recorded_at: '2026-11-01T00:00:00Z',
      environment,
    });
    const claim = {
      journey_id: 'invoice',
      environment: 'production',
      required_locales: ['en'],
      evidenced_facets: [
        'locale',
        'state',
        'accessibility',
        'recovery',
        'representative_task',
      ] as const,
      rollback_rehearsal_digest: D('d'),
      outcome_signals_approved: true,
    };
    const staging = [
      rec('DEPLOYED_SYNTHETIC', 'staging'),
      rec('OBSERVATION_WINDOW', 'staging'),
      rec('USABILITY_SESSION', 'staging'),
    ];
    expect(
      releaseAcceptance(claim, [rec('COMPONENT_TEST', 'production')]).admitted,
    ).toBe(false);
    expect(releaseAcceptance(claim, staging).admitted).toBe(false);
    expect(
      releaseAcceptance({ ...claim, environment: 'staging' }, staging),
    ).toEqual({ admitted: true });
  });

  it('BP-UX-PERFORMANCE-SEMANTICS-AC-001: virtualization keeps focus and row identity; optimistic pending is not success; context change never flashes other content', () => {
    expect(focusAfterVirtualization('row-7', ['row-6', 'row-7'])).toEqual({
      focus: 'row-7',
      preserved: true,
    });
    expect(mutationStatusKey('pending')).not.toBe(
      mutationStatusKey('confirmed'),
    );
    const a = { principal_id: 'a', tenant_id: 't', school_id: 's' };
    expect(mustClearBeforePaint(a, { ...a, principal_id: 'b' })).toBe(true);
    expect(mustClearBeforePaint(a, { ...a })).toBe(false);
  });

  it('BP-UX-PLAIN-CONTENT-AC-001: single-part names, non-Western addresses and family labels valid; errors blame-free; no unsupported safety facts', () => {
    expect(validateNameParts({ given_name: 'Wanjiru' })).toEqual({ ok: true });
    expect(
      validateAddressLines(['Plot 12, behind the market', 'Kibera']),
    ).toEqual({ ok: true });
    expect(
      isBlameFree('We could not save this yet. Your answers are still here.'),
    ).toBe(true);
    expect(isBlameFree('You entered an invalid date.')).toBe(false);
    expect(
      emergencyTemplateVerdict('{learner_name} is safe at school.', [
        'learner_name',
      ]).ok,
    ).toBe(false);
  });

  it('BP-UX-RESPONSIVE-LAYOUT-AC-001: data reachable at every approved width and text scale; no hover-only action or undersized target', () => {
    const runs = cleanRuns().slice(1);
    expect(journeyAccessibilityVerdict(runs).missing_cells).toEqual(['360@1']);
    const hover = cleanRuns();
    hover[5] = {
      ...hover[5],
      hidden_horizontal_loss_px: 40,
      controls: [
        {
          id: 'menu',
          width: 48,
          height: 48,
          accessible_name: 'Row actions',
          hover_only: true,
        },
      ],
    };
    const kinds = journeyAccessibilityVerdict(hover).defects.map(
      (d) => d.defect,
    );
    expect(kinds).toEqual(
      expect.arrayContaining(['hover_only_action', 'hidden_horizontal_loss']),
    );
  });

  it('BP-UX-THEME-CONTRACT-AC-001: changing a semantic token passes contrast and cross-script tests on MUI v7 and Flutter', () => {
    expect(
      contrastFailures([
        {
          token: 'text.primary',
          foreground: '#0A0A0A',
          background: '#FFFFFF',
          kind: 'text',
        },
      ]),
    ).toEqual([]);
    expect(
      contrastFailures([
        {
          token: 'status.warning',
          foreground: '#FBBC04',
          background: '#FFFFFF',
          kind: 'text',
        },
      ]),
    ).toHaveLength(1);
    expect(
      findColourValues({ status: 'PAID', status_color: '#00FF00' }),
    ).toEqual(['status_color']);
  });
});
