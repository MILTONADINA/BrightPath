import type { AssignmentCapability } from '@/lib/api/disciplinary/conduct-authority';
import { classifyConductError } from '../conduct-error';

export const CAPABILITY_LABEL: Record<AssignmentCapability, string> = {
  conduct_safety_authority: 'Safety authority',
  conduct_retention_operator: 'Retention operator',
};

export const COPY = {
  denied: 'You cannot open this page.',
  noSchool: 'Choose a school to continue.',
  loadFailed: 'Could not load. Try again.',
  retry: 'Retry',
  release: "This is not available in your school's release.",
  noMandate: 'No change can be made: you need a current nomination and a conduct policy in force.',
  mfa: 'Your nomination needs a recent second factor check before a change is accepted.',
  conflict: 'This record changed. Close this dialog and try again.',
  refused: 'You are not allowed to make this change.',
  saveFailed: 'Could not save. Try again.',
  more: 'Load more',
  stepUp: 'Confirm your sign-in with your second factor, then try again.',
} as const;

export function ceremonyErrorText(error: unknown): string {
  const info = classifyConductError(error);
  if (info.kind === 'disabled') return COPY.release;
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  if (status === 409) return COPY.conflict;
  return info.kind === 'denied' ? COPY.refused : COPY.saveFailed;
}

export function policyErrorText(error: unknown): string {
  const code = (error as { response?: { data?: { code?: string; error?: { code?: string } } } } | null)?.response
    ?.data;
  if ((code?.error?.code ?? code?.code) === 'SECURITY.STEP_UP.REQUIRED') return COPY.stepUp;
  return ceremonyErrorText(error);
}

export function formatDay(iso: string | null, none: string): string {
  if (!iso) return none;
  const value = new Date(iso);
  return Number.isNaN(value.getTime()) ? none : value.toLocaleDateString();
}
