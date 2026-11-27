import {
  auditScreen,
  focusAfterVirtualization,
  journeyAccessibilityVerdict,
  mustClearBeforePaint,
  mutationStatusKey,
  reportBySurface,
  type UxScreenRun,
} from './ux-accessibility-audit.helper';
import {
  contrastFailures,
  findColourValues,
  parseHex,
} from './ux-theme-contract.helper';
import {
  emergencyTemplateVerdict,
  validateAddressLines,
  validateFamilyLabel,
  validateNameParts,
  validatePersonName,
} from './ux-plain-content.helper';
import {
  isPreAuthCeremonyPath,
  neutralizePreAuthError,
  toUxFieldErrors,
  withoutSubmittedValues,
} from './ux-error-recovery.helper';

describe('ux accessibility audit coverage gaps', () => {
  const run = (over: Partial<UxScreenRun> = {}): UxScreenRun => ({
    screen_id: 's1',
    surface: 'web',
    width: 360,
    text_scale: 1,
    controls: [],
    ...over,
  });

  it('reports hover-only controls, unreturned focus, text-less charts and horizontal loss', () => {
    const defects = auditScreen(
      run({
        controls: [
          {
            id: 'c1',
            width: 48,
            height: 48,
            accessible_name: 'ok',
            hover_only: true,
          },
          {
            id: 'c2',
            width: 48,
            height: 48,
            accessible_name: 'ok',
            gesture_only: true,
          },
        ],
        dialogs: [
          { id: 'd1', opener_id: 'o', focused_after_close: 'x' },
          { id: 'd2', opener_id: 'o', focused_after_close: 'o' },
        ],
        charts: [
          { id: 'ch1', has_text_equivalent: false },
          { id: 'ch2', has_text_equivalent: true },
        ],
        hidden_horizontal_loss_px: 4,
      }),
    );
    expect(defects.map((d) => [d.target, d.defect])).toEqual([
      ['c1', 'hover_only_action'],
      ['c2', 'gesture_only_action'],
      ['d1', 'focus_not_returned'],
      ['ch1', 'chart_only_meaning'],
      ['s1', 'hidden_horizontal_loss'],
    ]);
  });

  it('blocks a journey until every approved width and text-scale cell was run', () => {
    const none = journeyAccessibilityVerdict([]);
    expect(none.blocked).toBe(true);
    expect(none.missing_cells).toHaveLength(6);
    const runs = [360, 768, 1280].flatMap((width) =>
      [1, 2].map((text_scale) =>
        run({
          width,
          text_scale,
          controls: [{ id: 'c', width: 48, height: 48, accessible_name: 'n' }],
        }),
      ),
    );
    expect(journeyAccessibilityVerdict(runs)).toEqual({
      blocked: false,
      defects: [],
      missing_cells: [],
    });
  });

  it('reports web and native separately', () => {
    const bad = [{ id: 'c', width: 48, height: 48 }];
    const r = reportBySurface([
      run({ controls: bad }),
      run({ surface: 'native', controls: [] }),
    ]);
    expect(r.web).toHaveLength(1);
    expect(r.native).toEqual([]);
  });

  it('keeps focus only on a rendered row', () => {
    expect(focusAfterVirtualization(null, ['a'])).toEqual({
      focus: null,
      preserved: true,
    });
    expect(focusAfterVirtualization('a', ['a'])).toEqual({
      focus: 'a',
      preserved: true,
    });
    expect(focusAfterVirtualization('b', ['a'])).toEqual({
      focus: null,
      preserved: false,
    });
  });

  it('never shows pending work as saved', () => {
    expect(mutationStatusKey('pending')).toBe('status.saving');
    expect(mutationStatusKey('confirmed')).toBe('status.saved');
    expect(mutationStatusKey('failed')).toBe('status.not_saved');
    expect(mutationStatusKey('unknown')).toBe('status.check_status');
    expect(mutationStatusKey('idle')).toBe('status.idle');
  });

  it('clears caches on any principal, tenant or school change', () => {
    const ctx = { principal_id: 'p', tenant_id: 't', school_id: 's' };
    expect(mustClearBeforePaint(null, ctx)).toBe(true);
    expect(mustClearBeforePaint(ctx, { ...ctx })).toBe(false);
    expect(mustClearBeforePaint(ctx, { ...ctx, school_id: 's2' })).toBe(true);
  });
});

describe('ux theme contract coverage gaps', () => {
  it('parses short and long hex and rejects other colour forms', () => {
    expect(parseHex('#fff')).toEqual([255, 255, 255]);
    expect(parseHex('#102030')).toEqual([16, 32, 48]);
    expect(() => parseHex('red')).toThrow(TypeError);
  });
  it('reports pairs below the text or non-text contrast minimum', () => {
    const f = contrastFailures([
      {
        token: 'ok',
        foreground: '#000000',
        background: '#ffffff',
        kind: 'text',
      },
      {
        token: 'weak-text',
        foreground: '#777777',
        background: '#888888',
        kind: 'text',
      },
      {
        token: 'weak-icon',
        foreground: '#777777',
        background: '#888888',
        kind: 'non_text',
      },
    ]);
    expect(f.map((x) => [x.token, x.required])).toEqual([
      ['weak-text', 4.5],
      ['weak-icon', 3],
    ]);
  });
  it('finds colour keys and colour-shaped values in payloads within the walk bound', () => {
    expect(
      findColourValues({
        status: 'ok',
        status_color: 'x',
        nested: [{ bg: 1 }, '#fff'],
      }),
    ).toEqual(['status_color', 'nested[0].bg', 'nested[1]']);
    let deep: unknown = '#fff';
    for (let i = 0; i < 12; i++) deep = { a: deep };
    expect(findColourValues(deep)).toEqual([]);
  });
});

describe('ux plain content coverage gaps', () => {
  it('validates person names', () => {
    expect(validatePersonName(5 as never)).toEqual({
      ok: false,
      reason: 'not_text',
    });
    expect(validatePersonName('   ')).toEqual({ ok: false, reason: 'empty' });
    expect(validatePersonName('a\u0007b')).toEqual({
      ok: false,
      reason: 'control_character',
    });
    expect(validatePersonName('Wanjiru')).toEqual({ ok: true });
  });
  it('validates name parts', () => {
    expect(validateNameParts({ given_name: ' ', family_name: null })).toEqual({
      ok: false,
      reason: 'empty',
    });
    expect(validateNameParts({ given_name: 'a\u0001' })).toEqual({
      ok: false,
      reason: 'control_character',
    });
    expect(validateNameParts({ family_name: 'Okoro' })).toEqual({ ok: true });
  });
  it('validates address lines', () => {
    expect(validateAddressLines([])).toEqual({ ok: false, reason: 'empty' });
    expect(validateAddressLines(Array(7).fill('x'))).toEqual({
      ok: false,
      reason: 'too_many_lines',
    });
    expect(validateAddressLines([' '])).toEqual({
      ok: false,
      reason: 'empty_line',
    });
    expect(validateAddressLines(['x'.repeat(121)])).toEqual({
      ok: false,
      reason: 'line_too_long',
    });
    expect(validateAddressLines(['a\u0000'])).toEqual({
      ok: false,
      reason: 'control_character',
    });
    expect(validateAddressLines(['12 Moi Ave'])).toEqual({ ok: true });
  });
  it('validates family labels', () => {
    expect(validateFamilyLabel('')).toEqual({ ok: false, reason: 'empty' });
    expect(validateFamilyLabel('x'.repeat(41))).toEqual({
      ok: false,
      reason: 'too_long',
    });
    expect(validateFamilyLabel('a\u0000')).toEqual({
      ok: false,
      reason: 'control_character',
    });
    expect(validateFamilyLabel('Aunt')).toEqual({ ok: true });
  });
  it('refuses emergency templates that invent safety facts or blame the reader', () => {
    expect(emergencyTemplateVerdict('Your child is safe.', [])).toEqual({
      ok: false,
      reason: 'unsupported_safety_fact',
    });
    expect(emergencyTemplateVerdict('Pickup at {place}', [])).toEqual({
      ok: false,
      reason: 'unknown_fact:place',
    });
    expect(emergencyTemplateVerdict('You forgot the form', [])).toEqual({
      ok: false,
      reason: 'blame',
    });
    expect(emergencyTemplateVerdict('Pickup at {place}', ['place'])).toEqual({
      ok: true,
    });
  });
});

describe('ux error recovery coverage gaps', () => {
  it('skips entries without a field name and bounds the output to 100', () => {
    expect(
      toUxFieldErrors([{ constraints: { isString: 'x' } }, { field: '' }]),
    ).toEqual([]);
    const many = Array.from({ length: 150 }, (_, i) => ({
      field: `f${i}`,
      constraints: { isString: 'x' },
    }));
    expect(toUxFieldErrors(many)).toHaveLength(100);
  });
  it('drops non-object entries and submitted values from the legacy field list', () => {
    expect(
      withoutSubmittedValues([
        'plain',
        42,
        null,
        { property: 'p', value: 'secret', target: {}, constraints: { a: 'm' } },
      ]),
    ).toEqual(['plain', { field: 'p', constraints: { a: 'm' } }]);
    expect(withoutSubmittedValues('nope')).toEqual([]);
  });
  it('neutralises auth statuses even for codes outside the existence-revealing set', () => {
    expect(neutralizePreAuthError('SOMETHING_ELSE', 403)).toMatchObject({
      code: 'BAD_REQUEST',
    });
    expect(neutralizePreAuthError('SOMETHING_ELSE', 429)).toBeNull();
  });
  it('rejects non-string paths and trims trailing slashes', () => {
    expect(isPreAuthCeremonyPath(5 as never)).toBe(false);
    expect(isPreAuthCeremonyPath('/api/v1/auth/web-session/login///')).toBe(
      true,
    );
    expect(isPreAuthCeremonyPath('/api/v1/auth/other')).toBe(false);
  });
});
