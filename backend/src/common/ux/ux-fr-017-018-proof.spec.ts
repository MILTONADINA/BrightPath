import {
  auditScreen,
  journeyAccessibilityVerdict,
  UX_APPROVED_TEXT_SCALES,
  UX_APPROVED_WIDTHS,
  UX_PWA_JOURNEYS,
  UxScreenRun,
} from './ux-accessibility-audit.helper';
import {
  contrastFailures,
  contrastRatio,
  findColourValues,
  uncoveredScripts,
} from './ux-theme-contract.helper';
import {
  statusColourViolations,
  stripStatusColours,
} from './ux-status-semantics.helper';

const okControl = {
  id: 'save',
  width: 48,
  height: 48,
  accessible_name: 'Save',
};

function cleanRuns(): UxScreenRun[] {
  return UX_APPROVED_WIDTHS.flatMap((width) =>
    UX_APPROVED_TEXT_SCALES.map((text_scale) => ({
      screen_id: 'roster',
      surface: 'web' as const,
      width,
      text_scale,
      controls: [okControl],
    })),
  );
}

describe('BP-UX-RESPONSIVE-LAYOUT-001 FR-017: responsive layout', () => {
  it('BP-UX-RESPONSIVE-LAYOUT-001 FR-017: a full clean width x text-scale matrix passes; a missing cell blocks', () => {
    const clean = journeyAccessibilityVerdict(cleanRuns());
    expect(clean).toEqual({ blocked: false, defects: [], missing_cells: [] });
    const missing = journeyAccessibilityVerdict(cleanRuns().slice(1));
    expect(missing.blocked).toBe(true);
    expect(missing.missing_cells).toEqual(['360@1']);
  });

  it('BP-UX-RESPONSIVE-LAYOUT-001 FR-017: hidden horizontal loss, hover-only actions and undersized targets are defects', () => {
    const run: UxScreenRun = {
      screen_id: 'roster',
      surface: 'web',
      width: 360,
      text_scale: 2,
      hidden_horizontal_loss_px: 40,
      controls: [
        { ...okControl, id: 'menu', hover_only: true },
        { ...okControl, id: 'tiny', width: 30, height: 30 },
        okControl,
      ],
    };
    const defects = auditScreen(run).map((d) => `${d.target}:${d.defect}`);
    expect(defects).toEqual(
      expect.arrayContaining([
        'menu:hover_only_action',
        'tiny:undersized_target',
        'roster:hidden_horizontal_loss',
      ]),
    );
    expect(defects).toHaveLength(3);
    const runs = cleanRuns();
    runs[3] = run;
    expect(journeyAccessibilityVerdict(runs).blocked).toBe(true);
  });

  it('BP-UX-RESPONSIVE-LAYOUT-001 FR-017: web 24px floor needs a recorded exception; native never; PWA exposes no journey in the first profile', () => {
    const small = { ...okControl, width: 24, height: 24 };
    const base = { screen_id: 's', width: 360, text_scale: 1 };
    expect(
      auditScreen({ ...base, surface: 'web', controls: [small] }),
    ).toHaveLength(1);
    expect(
      auditScreen({
        ...base,
        surface: 'web',
        controls: [{ ...small, target_exception_id: 'EX-1' }],
      }),
    ).toEqual([]);
    expect(
      auditScreen({
        ...base,
        surface: 'native',
        controls: [{ ...small, target_exception_id: 'EX-1' }],
      }),
    ).toHaveLength(1);
    expect(UX_PWA_JOURNEYS.FIRST_SCHOOL_PORTAL_V1).toEqual([]);
  });
});

describe('BP-UX-THEME-CONTRACT-001 FR-018: theme contract', () => {
  it('BP-UX-THEME-CONTRACT-001 FR-018: a mockup hex that fails contrast is rejected; a readable semantic token passes', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    const failures = contrastFailures([
      {
        token: 'status.warning',
        foreground: '#FBBC04',
        background: '#FFFFFF',
        kind: 'text',
      },
      {
        token: 'focus.ring',
        foreground: '#BBBBBB',
        background: '#FFFFFF',
        kind: 'non_text',
      },
      {
        token: 'text.primary',
        foreground: '#0A0A0A',
        background: '#FFFFFF',
        kind: 'text',
      },
    ]);
    expect(failures.map((f) => f.token)).toEqual([
      'status.warning',
      'focus.ring',
    ]);
    expect(failures[0]).toMatchObject({ required: 4.5 });
    expect(failures[1]).toMatchObject({ required: 3 });
  });

  it('BP-UX-THEME-CONTRACT-001 FR-018: font stacks must cover Latin, Arabic and Ethiopic or the gap is reported', () => {
    const coverage = {
      'Noto Sans': ['Latin'],
      'Noto Sans Arabic': ['Arabic'],
    } as const;
    expect(
      uncoveredScripts(['Noto Sans', 'Noto Sans Arabic'], coverage),
    ).toEqual(['Ethiopic']);
    expect(uncoveredScripts(['Noto Sans'], coverage)).toEqual([
      'Arabic',
      'Ethiopic',
    ]);
  });

  it('BP-UX-THEME-CONTRACT-001 FR-018: the API carries semantic status values, never colours', () => {
    expect(
      findColourValues({
        status: 'PAID',
        items: [{ state: 'rgb(1,2,3)' }, { status_color: 'x' }],
      }),
    ).toEqual(['items[0].state', 'items[1].status_color']);
    expect(
      findColourValues({ status: 'PAID', items: [{ state: 'OVERDUE' }] }),
    ).toEqual([]);
    const payload = { status: 'PAID', status_color: '#00FF00' };
    expect(statusColourViolations(payload).length).toBeGreaterThan(0);
    const stripped = stripStatusColours(payload);
    expect(JSON.stringify(stripped)).not.toContain('#00FF00');
    expect(JSON.stringify(stripped)).toContain('PAID');
  });
});
