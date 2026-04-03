/**
 * Tour definition types for the in-app onboarding tour system.
 */

export interface TourStep {
  /** CSS selector for the target element. Omit for a centered "welcome" step. */
  target?: string;
  /** Step title displayed in the popover header. */
  title: string;
  /** Step description / instructional text. */
  description: string;
  /** Preferred popover placement relative to target. Defaults to "bottom". */
  placement?: "top" | "bottom" | "left" | "right";
}

export interface TourDefinition {
  /** Unique identifier for the tour (e.g. "dashboard", "attendance"). */
  id: string;
  /** Route pathname prefix that triggers this tour (e.g. "/portal/dashboard"). */
  route: string;
  /** Ordered steps for the tour. */
  steps: TourStep[];
}
