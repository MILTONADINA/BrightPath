/**
 * Feature 40 FR-001 / FR-002 / FR-015 / FR-017 (BP-UX-ACCESSIBILITY-001,
 * BP-UX-PERFORMANCE-SEMANTICS-001, BP-UX-RESPONSIVE-LAYOUT-001).
 *
 * Pure verdicts over a declared screen inventory produced by the portal
 * Playwright suite or the Flutter widget run: focus return, chart-only
 * meaning, gesture-only action, hover-only action, undersized targets and
 * hidden horizontal loss. A critical defect blocks the journey. Web and native
 * results are reported separately and never merged into one score.
 */

export type UxSurface = 'web' | 'native';
export const UX_MIN_TARGET: Readonly<Record<UxSurface, number>> = {
  web: 48,
  native: 48,
};
/** WCAG 2.2 SC 2.5.8 floor, allowed only as a recorded per-control exception. */
export const UX_WEB_EXCEPTION_FLOOR = 24;

export const UX_APPROVED_WIDTHS = [360, 768, 1280] as const;
export const UX_APPROVED_TEXT_SCALES = [1, 2] as const;

export const UX_DEFECT_CLASSES = [
  'focus_not_returned',
  'chart_only_meaning',
  'gesture_only_action',
  'hover_only_action',
  'undersized_target',
  'hidden_horizontal_loss',
  'missing_accessible_name',
] as const;
export type UxDefectClass = (typeof UX_DEFECT_CLASSES)[number];

export interface UxControl {
  id: string;
  /** Rendered size in CSS px (web) or dp (native). */
  width: number;
  height: number;
  accessible_name?: string;
  gesture_only?: boolean;
  hover_only?: boolean;
  /** Recorded exception id permitting the 24 px floor (web only). */
  target_exception_id?: string;
}

export interface UxDialogRun {
  id: string;
  opener_id: string;
  /** Element focused after the dialog closed. */
  focused_after_close: string | null;
}

export interface UxChart {
  id: string;
  has_text_equivalent: boolean;
}

export interface UxScreenRun {
  screen_id: string;
  surface: UxSurface;
  width: number;
  text_scale: number;
  controls: readonly UxControl[];
  dialogs?: readonly UxDialogRun[];
  charts?: readonly UxChart[];
  /** Pixels of data clipped without a scroll affordance + sticky id column. */
  hidden_horizontal_loss_px?: number;
}

export interface UxDefect {
  screen_id: string;
  surface: UxSurface;
  width: number;
  text_scale: number;
  target: string;
  defect: UxDefectClass;
  severity: 'critical' | 'serious';
}

function targetDefect(c: UxControl, surface: UxSurface): boolean {
  const min = Math.min(c.width, c.height);
  if (min >= UX_MIN_TARGET[surface]) return false;
  return !(
    surface === 'web' &&
    c.target_exception_id &&
    min >= UX_WEB_EXCEPTION_FLOOR
  );
}

export function auditScreen(run: UxScreenRun): UxDefect[] {
  const base = {
    screen_id: run.screen_id,
    surface: run.surface,
    width: run.width,
    text_scale: run.text_scale,
  };
  const out: UxDefect[] = [];
  for (const c of run.controls) {
    if (!c.accessible_name || c.accessible_name.trim() === '') {
      out.push({
        ...base,
        target: c.id,
        defect: 'missing_accessible_name',
        severity: 'critical',
      });
    }
    if (c.gesture_only)
      out.push({
        ...base,
        target: c.id,
        defect: 'gesture_only_action',
        severity: 'critical',
      });
    if (c.hover_only)
      out.push({
        ...base,
        target: c.id,
        defect: 'hover_only_action',
        severity: 'critical',
      });
    if (targetDefect(c, run.surface))
      out.push({
        ...base,
        target: c.id,
        defect: 'undersized_target',
        severity: 'serious',
      });
  }
  for (const d of run.dialogs ?? []) {
    if (d.focused_after_close !== d.opener_id) {
      out.push({
        ...base,
        target: d.id,
        defect: 'focus_not_returned',
        severity: 'critical',
      });
    }
  }
  for (const ch of run.charts ?? []) {
    if (!ch.has_text_equivalent)
      out.push({
        ...base,
        target: ch.id,
        defect: 'chart_only_meaning',
        severity: 'critical',
      });
  }
  if ((run.hidden_horizontal_loss_px ?? 0) > 0) {
    out.push({
      ...base,
      target: run.screen_id,
      defect: 'hidden_horizontal_loss',
      severity: 'critical',
    });
  }
  return out;
}

export interface UxJourneyVerdict {
  blocked: boolean;
  defects: UxDefect[];
  /** Approved width x text-scale cells with no run (web only). */
  missing_cells: string[];
}

/**
 * A journey is blocked by any critical or serious defect (SC-002: zero
 * critical and zero serious) or by a missing approved width/text-scale cell.
 */
export function journeyAccessibilityVerdict(
  runs: readonly UxScreenRun[],
): UxJourneyVerdict {
  const defects = runs.flatMap(auditScreen);
  const seen = new Set(
    runs
      .filter((r) => r.surface === 'web')
      .map((r) => `${r.width}@${r.text_scale}`),
  );
  const missing_cells = UX_APPROVED_WIDTHS.flatMap((w) =>
    UX_APPROVED_TEXT_SCALES.map((s) => `${w}@${s}`),
  ).filter((cell) => !seen.has(cell));
  return {
    blocked: defects.length > 0 || missing_cells.length > 0,
    defects,
    missing_cells,
  };
}

/** FR-002: web and native reported separately; never one merged verdict. */
export function reportBySurface(
  runs: readonly UxScreenRun[],
): Record<UxSurface, UxDefect[]> {
  return {
    web: runs.filter((r) => r.surface === 'web').flatMap(auditScreen),
    native: runs.filter((r) => r.surface === 'native').flatMap(auditScreen),
  };
}

// ------------------------------------------------- performance semantics

/** FR-015: virtualized rows keep a stable identity; focus follows the id. */
export function focusAfterVirtualization(
  focusedRowId: string | null,
  renderedRowIds: readonly string[],
): { focus: string | null; preserved: boolean } {
  if (focusedRowId === null) return { focus: null, preserved: true };
  const preserved = renderedRowIds.includes(focusedRowId);
  return { focus: preserved ? focusedRowId : null, preserved };
}

export type UxMutationPhase =
  'idle' | 'pending' | 'confirmed' | 'failed' | 'unknown';

/** Optimistic pending work is never presented as authoritative success. */
export function mutationStatusKey(phase: UxMutationPhase): string {
  switch (phase) {
    case 'pending':
      return 'status.saving';
    case 'confirmed':
      return 'status.saved';
    case 'failed':
      return 'status.not_saved';
    case 'unknown':
      return 'status.check_status';
    default:
      return 'status.idle';
  }
}

export interface UxViewContext {
  principal_id: string;
  tenant_id: string;
  school_id: string;
}

export function cachePartitionKey(ctx: UxViewContext): string {
  return `${ctx.principal_id}|${ctx.tenant_id}|${ctx.school_id}`;
}

/** Any principal/tenant/school change clears caches before first paint. */
export function mustClearBeforePaint(
  prev: UxViewContext | null,
  next: UxViewContext,
): boolean {
  return prev === null || cachePartitionKey(prev) !== cachePartitionKey(next);
}

/** FR-017: the PWA journey subset per profile (none in the first profile). */
export const UX_PWA_JOURNEYS: Readonly<Record<string, readonly string[]>> =
  Object.freeze({
    FIRST_SCHOOL_PORTAL_V1: Object.freeze([]),
  });
