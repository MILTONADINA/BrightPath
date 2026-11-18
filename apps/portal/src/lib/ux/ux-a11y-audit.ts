/**
 * Feature 40 FR-001 / FR-002 / FR-017: DOM detectors for the five seeded
 * defect classes the critical-journey suite must catch (focus lost,
 * chart-only meaning, gesture-only action, undersized target, hover-only
 * action), plus the journey verdict and the web/native report split.
 *
 * Pure: no React, no aliases, no network. The module runs in jsdom (Vitest),
 * in the browser (Playwright harness, via the Vite dev server) and its types
 * are imported node-side by the Playwright specs. A PASS here is release
 * evidence only together with the manual keyboard/screen-reader script; it
 * never approves a journey on its own (FR-005).
 */

/** UX_SPEC section 7: 48 x 48 CSS px on web, 48 dp on native. */
export const UX_MIN_TARGET_PX = 48;
/** WCAG 2.2 SC 2.5.8 floor; allowed only for a recorded per-control exception. */
export const UX_EXCEPTION_FLOOR_PX = 24;

export type UxDefectClass = 'FOCUS_LOST' | 'CHART_ONLY' | 'GESTURE_ONLY' | 'UNDERSIZED_TARGET' | 'HOVER_ONLY';
export const UX_DEFECT_CLASSES: readonly UxDefectClass[] = [
  'FOCUS_LOST',
  'CHART_ONLY',
  'GESTURE_ONLY',
  'UNDERSIZED_TARGET',
  'HOVER_ONLY',
];

export type UxSeverity = 'critical' | 'serious' | 'moderate' | 'minor';
/** Severity per class. Critical and serious both block (SC-002). */
export const UX_DEFECT_SEVERITY: Record<UxDefectClass, UxSeverity> = {
  FOCUS_LOST: 'critical',
  CHART_ONLY: 'serious',
  GESTURE_ONLY: 'critical',
  UNDERSIZED_TARGET: 'serious',
  HOVER_ONLY: 'critical',
};

export interface UxAuditFinding {
  defect: UxDefectClass | `AXE:${string}`;
  severity: UxSeverity;
  selector: string;
  detail: string;
}

export type UxSurface = 'web' | 'native';
export interface UxSurfaceReport {
  surface: UxSurface;
  journeyId: string;
  findings: UxAuditFinding[];
}

const INTERACTIVE = [
  'a[href]', 'button', 'input:not([type="hidden"])', 'select', 'textarea', 'summary',
  '[role="button"]', '[role="link"]', '[role="checkbox"]', '[role="radio"]', '[role="switch"]',
  '[role="tab"]', '[role="menuitem"]', '[role="option"]', '[role="combobox"]',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/** Native inputs that MUI/Radix skin through a visible parent control. */
function isSkinnedNativeInput(el: Element): boolean {
  if (el.tagName !== 'INPUT') return false;
  const type = (el.getAttribute('type') ?? '').toLowerCase();
  return type === 'checkbox' || type === 'radio' || type === 'range' || type === 'file';
}

/** A short, stable description of an element for findings (no field values). */
export function describeElement(el: Element): string {
  const id = el.id ? `#${el.id}` : '';
  const testId = el.getAttribute('data-testid');
  const name = el.getAttribute('aria-label') ?? (el.textContent ?? '').trim().slice(0, 40);
  return `${el.tagName.toLowerCase()}${id}${testId ? `[data-testid="${testId}"]` : ''}${name ? ` "${name}"` : ''}`;
}

function finding(defect: UxDefectClass, el: Element | null, detail: string): UxAuditFinding {
  return {
    defect,
    severity: UX_DEFECT_SEVERITY[defect],
    selector: el ? describeElement(el) : '(none)',
    detail,
  };
}

function isDisplayed(el: Element): boolean {
  const view = el.ownerDocument.defaultView;
  if (!view) return false;
  for (let n: Element | null = el; n; n = n.parentElement) {
    const s = view.getComputedStyle(n);
    if (s.display === 'none') return false;
    if (n.getAttribute('aria-hidden') === 'true' || n.hasAttribute('hidden')) return false;
  }
  return true;
}

/**
 * True when the element is rendered but invisible (opacity 0 or visibility
 * hidden on itself or an ancestor). A skinned native input inherits the
 * visibility of its parent control.
 */
export function isVisuallyHidden(el: Element): boolean {
  const view = el.ownerDocument.defaultView;
  if (!view) return false;
  const start = isSkinnedNativeInput(el) ? el.parentElement : el;
  for (let n: Element | null = start; n; n = n.parentElement) {
    const s = view.getComputedStyle(n);
    if (s.visibility === 'hidden' || s.opacity === '0') return true;
  }
  return false;
}

function interactiveElements(root: ParentNode): Element[] {
  return Array.from(root.querySelectorAll(INTERACTIVE)).filter(isDisplayed);
}

/** Interactive elements below 48 x 48 px, except recorded exceptions >= 24 px. */
export function findUndersizedTargets(root: ParentNode): UxAuditFinding[] {
  const out: UxAuditFinding[] = [];
  for (const el of interactiveElements(root)) {
    if (isSkinnedNativeInput(el) || isVisuallyHidden(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    const exception = (el.getAttribute('data-ux-target-exception') ?? '').trim();
    const floor = exception ? UX_EXCEPTION_FLOOR_PX : UX_MIN_TARGET_PX;
    if (r.width < floor || r.height < floor) {
      out.push(
        finding(
          'UNDERSIZED_TARGET',
          el,
          `${Math.round(r.width)}x${Math.round(r.height)} px is below ${floor}x${floor} px${exception ? ' (recorded exception floor)' : ''}`,
        ),
      );
    }
  }
  return out;
}

/** Interactive elements that are rendered yet invisible: revealed only on hover. */
export function findHoverOnlyActions(root: ParentNode): UxAuditFinding[] {
  return interactiveElements(root)
    .filter((el) => isVisuallyHidden(el) && !el.hasAttribute('disabled'))
    .map((el) => finding('HOVER_ONLY', el, 'action is invisible until the pointer hovers over it'));
}

/** Count interactive descendants a sighted user can see right now. */
export function countVisibleInteractive(root: ParentNode): number {
  return interactiveElements(root).filter((el) => {
    if (isVisuallyHidden(el)) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }).length;
}

function hasText(el: Element | null): boolean {
  return Boolean(el && (el.textContent ?? '').trim().length > 0);
}

/**
 * Charts (declared `data-ux-chart`, Recharts wrappers, canvases or
 * role="img" SVGs that are not icons) must carry a table or text
 * equivalent: inside the same figure/container, or through aria-describedby.
 * An aria-label naming the chart is not an equivalent of its data.
 */
export function findChartOnlyMeaning(root: ParentNode): UxAuditFinding[] {
  const doc = (root as Node).ownerDocument ?? (root as Document);
  const charts = Array.from(
    root.querySelectorAll('[data-ux-chart], .recharts-wrapper, canvas, svg[role="img"]'),
  ).filter((el) => {
    if (el.classList.contains('MuiSvgIcon-root')) return false;
    const outer = el.parentElement?.closest('[data-ux-chart], .recharts-wrapper');
    return !outer;
  });
  const out: UxAuditFinding[] = [];
  for (const chart of charts) {
    const container = chart.closest('figure, [data-ux-chart-container]');
    const inContainer =
      container !== null &&
      (container.querySelector('table') !== null || hasText(container.querySelector('[data-ux-chart-equivalent]')));
    const describedBy = (chart.getAttribute('aria-describedby') ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .some((id) => hasText(doc.getElementById(id)));
    if (!inContainer && !describedBy) {
      out.push(finding('CHART_ONLY', chart, 'chart has no table or text equivalent'));
    }
  }
  return out;
}

/**
 * Gesture actions (declared `data-ux-gesture`, or `draggable="true"`) must
 * name a visible, operable alternative control by id in
 * `data-ux-gesture-alternative`.
 */
export function findGestureOnlyActions(root: ParentNode): UxAuditFinding[] {
  const doc = (root as Node).ownerDocument ?? (root as Document);
  const out: UxAuditFinding[] = [];
  for (const el of Array.from(root.querySelectorAll('[data-ux-gesture], [draggable="true"]'))) {
    const altId = (el.getAttribute('data-ux-gesture-alternative') ?? '').trim();
    const alt = altId ? doc.getElementById(altId) : null;
    const operable = alt !== null && alt.matches(INTERACTIVE) && isDisplayed(alt) && !isVisuallyHidden(alt);
    if (!operable) {
      out.push(
        finding(
          'GESTURE_ONLY',
          el,
          `${el.getAttribute('data-ux-gesture') ?? 'drag'} has no visible button or link alternative`,
        ),
      );
    }
  }
  return out;
}

/** FOCUS_LOST unless focus is back on the control that opened the dialog. */
export function focusReturnFinding(expected: Element | null, active: Element | null): UxAuditFinding | null {
  if (expected !== null && active === expected) return null;
  const where = active && active.tagName !== 'BODY' ? describeElement(active) : 'the page body';
  return finding('FOCUS_LOST', expected, `focus did not return to the trigger; it is on ${where}`);
}

/** The static checks (focus return is a driven check, see focusReturnFinding). */
export function auditDom(root: ParentNode, journeyId: string): UxSurfaceReport {
  return {
    surface: 'web',
    journeyId,
    findings: [
      ...findUndersizedTargets(root),
      ...findHoverOnlyActions(root),
      ...findChartOnlyMeaning(root),
      ...findGestureOnlyActions(root),
    ],
  };
}

interface AxeViolationLike {
  id: string;
  impact?: string | null;
  help?: string;
  nodes: ReadonlyArray<{ target: ReadonlyArray<unknown> }>;
}

/** Map axe-core violations into findings (unknown impact counts as serious). */
export function axeFindings(violations: ReadonlyArray<AxeViolationLike>): UxAuditFinding[] {
  const known: UxSeverity[] = ['critical', 'serious', 'moderate', 'minor'];
  return violations.flatMap((v) =>
    v.nodes.map((n) => ({
      defect: `AXE:${v.id}` as const,
      severity: known.includes(v.impact as UxSeverity) ? (v.impact as UxSeverity) : 'serious',
      selector: n.target.map(String).join(' '),
      detail: v.help ?? v.id,
    })),
  );
}

export type UxJourneyStatus = 'PASS' | 'BLOCKED';
export interface UxJourneyVerdict {
  surface: UxSurface;
  journeyId: string;
  status: UxJourneyStatus;
  blocking: UxAuditFinding[];
}

/** A critical or serious finding blocks the journey (FR-001, SC-002). */
export function journeyVerdict(report: UxSurfaceReport): UxJourneyVerdict {
  const blocking = report.findings.filter((f) => f.severity === 'critical' || f.severity === 'serious');
  return {
    surface: report.surface,
    journeyId: report.journeyId,
    status: blocking.length > 0 ? 'BLOCKED' : 'PASS',
    blocking,
  };
}

export type UxSurfaceSummary = UxJourneyStatus | 'NOT_RUN';
/**
 * FR-002: web and native results are reported separately. A web PASS never
 * stands in for native; a surface with no report is NOT_RUN, never PASS.
 */
export function surfaceSummaries(reports: ReadonlyArray<UxSurfaceReport>): Record<UxSurface, UxSurfaceSummary> {
  const summarize = (surface: UxSurface): UxSurfaceSummary => {
    const mine = reports.filter((r) => r.surface === surface);
    if (mine.length === 0) return 'NOT_RUN';
    return mine.some((r) => journeyVerdict(r).status === 'BLOCKED') ? 'BLOCKED' : 'PASS';
  };
  return { web: summarize('web'), native: summarize('native') };
}
