/**
 * Labels for DECIDED standing codes only (FR-023). These name the code an authorized
 * actor recorded; nothing here maps a GPA to a code, and there are no honour labels
 * (BR-08: recognition labels come only from award decisions + issuer disclosure policy).
 */
import type { StandingCode, StandingDecision } from '@/lib/api/academic-decisions';

export const STANDING_CODE_LABELS: Record<StandingCode, string> = {
  good_standing: 'Good standing',
  reduced_load: 'Reduced load',
  probation: 'Probation',
  support_action: 'Support action',
  discontinuation: 'Discontinuation',
};

export function standingCodeLabel(code: string): string {
  return (STANDING_CODE_LABELS as Record<string, string>)[code] ?? code;
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

/** `<input type="datetime-local">` value to an ISO-8601 instant; null when blank/invalid. */
export function localInputToIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export type AppealWindow = 'open' | 'closed';

export function appealWindow(decision: Pick<StandingDecision, 'appeal_deadline'>, now = new Date()): AppealWindow {
  return new Date(decision.appeal_deadline).getTime() >= now.getTime() ? 'open' : 'closed';
}
