/**
 * BPA-UX-ACCESSIBILITY D2 - policy-input and target-contract boundary
 * (non-activating).
 *
 * Feature 40 (features/feature-40-ux-accessibility.md, FR-001..FR-018): the
 * pure verdicts behind the thirteen UX control prerequisites. This module has
 * NO I/O (no Prisma, no Nest, no clock, no network). It enables no route,
 * navigation item, SDK operation or locale and grants no authority. The
 * verdicts live in focused helpers under ./ux/ and are re-exported here as the
 * single declared D2 entry point.
 */

export * from './ux/ux-accessibility-audit.helper';
export * from './ux/ux-draft-file.helper';
export * from './ux/ux-effect-confirmation.helper';
export * from './ux/ux-error-recovery.helper';
export * from './ux/ux-evidence-gate.helper';
export * from './ux/ux-form-input.helper';
export * from './ux/ux-locale-policy.helper';
export * from './ux/ux-plain-content.helper';
export * from './ux/ux-theme-contract.helper';
export {
  UX_NEXT_ACTIONS,
  errorProjectionTable,
  isRegisteredErrorCode,
  projectErrorCode,
  userKeyFor,
} from './errors/error-user-keys';
export type { UxErrorProjection, UxNextAction } from './errors/error-user-keys';

/** The thirteen control rows this feature binds (spec Requirements). */
export const UX_CONTROL_ROWS = [
  'BP-UX-ACCESSIBILITY-001',
  'BP-UX-ATTENDANCE-RESEARCH-001',
  'BP-UX-DESIGN-RELEASE-GATES-001',
  'BP-UX-DRAFT-FILE-001',
  'BP-UX-EFFECT-CONFIRMATION-001',
  'BP-UX-ERROR-RECOVERY-001',
  'BP-UX-FORM-INPUT-001',
  'BP-UX-LOCALE-RENDERING-001',
  'BP-UX-OUTCOME-OBSERVATION-001',
  'BP-UX-PERFORMANCE-SEMANTICS-001',
  'BP-UX-PLAIN-CONTENT-001',
  'BP-UX-RESPONSIVE-LAYOUT-001',
  'BP-UX-THEME-CONTRACT-001',
] as const;
