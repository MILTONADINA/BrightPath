/**
 * Feature 40 portal UX contracts (FR-009, FR-010, FR-011, FR-015, FR-016,
 * FR-018). Presentation-only mirrors of the backend verdicts in
 * backend/src/common/ux/*. They never grant authority: the backend remains
 * authoritative for errors, confirmations and scope.
 */

/** FR-011: autocomplete tokens; protected kinds always render "off". */
export const UX_AUTOCOMPLETE = {
  role: 'off',
  consent: 'off',
  payer_link: 'off',
  guardian_link: 'off',
  destructive_confirmation: 'off',
  guardian_email: 'section-guardian email',
  payer_email: 'section-payer email',
  person_given_name: 'given-name',
  person_family_name: 'family-name',
  person_full_name: 'name',
  phone: 'tel',
  address_line: 'street-address',
  free_text: 'off',
} as const;
export type UxFieldKind = keyof typeof UX_AUTOCOMPLETE;

export function autoCompleteFor(kind: UxFieldKind): string {
  return UX_AUTOCOMPLETE[kind];
}

/** Text appended to required labels so meaning survives colour removal. */
export const UX_REQUIRED_SUFFIX = ' (required)';

export function requiredLabel(label: string, required: boolean): string {
  return required ? `${label}${UX_REQUIRED_SUFFIX}` : label;
}

/** FR-009/FR-010: the server envelope fields the portal reads. */
export interface UxErrorEnvelope {
  code: string;
  message?: string;
  user_key?: string;
  next_action?: string;
  fields?: ReadonlyArray<{ path: string; code: string }>;
  reference?: string;
}

export type UxErrorAction = 'CHECK_STATUS' | 'CORRECT_FIELDS' | 'REVIEW_AND_CONFIRM_AGAIN' | 'OTHER';

/**
 * The actions a recovery screen may offer. An unknown provider outcome offers
 * only CHECK_STATUS with the original reference; never charge-again.
 */
export function recoveryActions(e: UxErrorEnvelope): UxErrorAction[] {
  if (e.code === 'UX.OUTCOME.RECONCILE_REQUIRED' || e.next_action === 'CHECK_STATUS') return ['CHECK_STATUS'];
  if (e.code === 'UX.CONFIRMATION.STALE') return ['REVIEW_AND_CONFIRM_AGAIN'];
  if (e.next_action === 'CORRECT_FIELDS' || (e.fields?.length ?? 0) > 0) return ['CORRECT_FIELDS'];
  return ['OTHER'];
}

/**
 * Merge server field errors into form state WITHOUT touching entered values:
 * returns a new errors map; the values object is returned unchanged.
 */
export function applyFieldErrors<V extends Record<string, unknown>>(
  values: V,
  envelope: UxErrorEnvelope,
): { values: V; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  for (const f of envelope.fields ?? []) errors[f.path] = f.code;
  return { values, errors };
}

/** FR-016: blame-free copy check used by copy tests. */
const BLAME = [
  /\byou (failed|forgot|made (a|an) (error|mistake)|did not|didn't)\b/i,
  /\byou entered (an? )?(invalid|wrong|incorrect|bad)\b/i,
  /\b(invalid|illegal|bad) input\b/i,
  /\buser error\b/i,
];
export function isBlameFree(copy: string): boolean {
  return !BLAME.some((p) => p.test(copy));
}

/** FR-016 / FR-012: isolate a Latin identifier inside mixed-direction text. */
export function isolateIdentifier(id: string): string {
  return `⁨${id}⁩`;
}

/** FR-015: caches are partitioned by principal, tenant and school. */
export interface UxViewContext {
  principalId: string;
  tenantId: string;
  schoolId: string;
}
export function cachePartition(ctx: UxViewContext): string {
  return `${ctx.principalId}|${ctx.tenantId}|${ctx.schoolId}`;
}
export function mustClearBeforePaint(prev: UxViewContext | null, next: UxViewContext): boolean {
  return prev === null || cachePartition(prev) !== cachePartition(next);
}

export type UxMutationPhase = 'idle' | 'pending' | 'confirmed' | 'failed' | 'unknown';
/** Optimistic pending is never labelled as saved. */
export function mutationLabel(phase: UxMutationPhase): string {
  switch (phase) {
    case 'pending':
      return 'Saving…';
    case 'confirmed':
      return 'Saved';
    case 'failed':
      return 'Not saved. Your entries are still here.';
    case 'unknown':
      return 'We could not confirm this. Check status.';
    default:
      return '';
  }
}

/** FR-018: WCAG relative-luminance contrast. */
function lum(hex: string): number {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const ch = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const [r, g, b] = ch.map((s) => (s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrastRatio(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** FR-006/FR-007: only ATTACHED is labelled attached; uploads off in V1. */
export type UxStorageState = 'UPLOADING' | 'QUARANTINED' | 'SCANNED' | 'AUTHORIZED' | 'ATTACHED' | 'REJECTED';
export function storageStateLabel(state: UxStorageState): string {
  if (state === 'ATTACHED') return 'Attached';
  if (state === 'REJECTED') return 'Not accepted';
  if (state === 'UPLOADING') return 'Uploading…';
  return 'Checking file…';
}
export const UX_UPLOADS_ENABLED_IN_FIRST_PROFILE = false;
export const UX_PORTAL_DRAFT_CUSTODY_ENABLED = false;
