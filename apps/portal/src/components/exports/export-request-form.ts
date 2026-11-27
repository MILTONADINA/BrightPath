import type {
  CohortExportFormat,
  CohortExportPurpose,
  CohortExportRequestBody,
} from '@/lib/cohort-exports/types';

/**
 * Pure form rules for the US-52.2 export request dialog. Generate stays disabled until
 * every required field is valid: a purpose, a known school leaf, a signed-in requester
 * who confirmed they are the recipient, and a connection.
 */

export interface ExportRequestFormValues {
  purpose: CohortExportPurpose | '';
  format: CohortExportFormat;
  recipientConfirmed: boolean;
}

export interface ExportRequestFormContext {
  organizationId: string | null;
  requesterId: string | null;
  online: boolean;
}

export const INITIAL_EXPORT_REQUEST_FORM: ExportRequestFormValues = {
  purpose: '',
  format: 'csv',
  recipientConfirmed: false,
};

const LOCALE = /^[a-z]{2,3}(-[A-Z]{2})?$/;

/** Backend locale rule; English only in V1, so anything else falls back to "en". */
export function exportRequestLocale(candidate: string | null | undefined): string {
  return candidate && LOCALE.test(candidate) ? candidate : 'en';
}

export function isExportRequestValid(
  values: ExportRequestFormValues,
  ctx: ExportRequestFormContext,
): boolean {
  return (
    values.purpose !== '' &&
    values.format === 'csv' &&
    values.recipientConfirmed &&
    Boolean(ctx.organizationId) &&
    Boolean(ctx.requesterId) &&
    ctx.online
  );
}

/**
 * Build the POST /exports body. Only the requester is a recipient: the backend confirms
 * the requester at request time and no recipient directory is specified for exports.
 */
export function buildExportRequestBody(
  values: ExportRequestFormValues,
  ctx: ExportRequestFormContext,
  filters: Record<string, string>,
  locale: string,
  intentId: string,
): CohortExportRequestBody | null {
  if (!isExportRequestValid(values, ctx) || values.purpose === '') return null;
  return {
    purpose: values.purpose,
    organization_id: ctx.organizationId as string,
    filters: { ...filters },
    format: values.format,
    locale: exportRequestLocale(locale),
    recipient_ids: [ctx.requesterId as string],
    intent_id: intentId,
  };
}
