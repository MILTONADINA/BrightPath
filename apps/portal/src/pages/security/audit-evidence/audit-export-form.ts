/**
 * Pure form model for the feature 78 export wizard (FR-001, FR-005): every
 * field the backend SecurityAuditCreateExportDto requires, per-step
 * completeness, the spec disclosure sentence, and the request body.
 */
import type { AuditExportPurpose, AuditExportRequest } from '@/lib/api/auditEvidence';
import { AUDIT_EVIDENCE_COPY } from './audit-evidence-copy';

export interface AuditExportForm {
  purpose: AuditExportPurpose | '';
  purpose_reference: string;
  tenant_id: string;
  organization_id: string;
  window_start: string;
  window_end: string;
  recipient: string;
  destination: string;
  acknowledged: boolean;
}

export const EMPTY_EXPORT_FORM: AuditExportForm = {
  purpose: '',
  purpose_reference: '',
  tenant_id: '',
  organization_id: '',
  window_start: '',
  window_end: '',
  recipient: '',
  destination: '',
  acknowledged: false,
};

export const EXPORT_STEP_COUNT = AUDIT_EVIDENCE_COPY.exports.steps.length;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_TEXT = 200;

function text(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= MAX_TEXT;
}

function optionalUuid(value: string): boolean {
  return value.trim() === '' || UUID.test(value.trim());
}

function instant(value: string): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function windowIsValid(form: AuditExportForm): boolean {
  const start = instant(form.window_start);
  const end = instant(form.window_end);
  return !!start && !!end && end.getTime() > start.getTime();
}

/** Whether the given step's inputs allow moving forward. */
export function exportStepComplete(step: number, form: AuditExportForm, operator: boolean): boolean {
  switch (step) {
    case 0:
      return form.purpose !== '' && text(form.purpose_reference);
    case 1:
      return (
        windowIsValid(form) &&
        optionalUuid(form.organization_id) &&
        (operator ? UUID.test(form.tenant_id.trim()) : true) &&
        text(form.recipient) &&
        text(form.destination)
      );
    case 2:
      return true;
    case 3:
      return form.acknowledged;
    default:
      return allExportStepsComplete(form, operator);
  }
}

function allExportStepsComplete(form: AuditExportForm, operator: boolean): boolean {
  return [0, 1, 2, 3].every((step) => exportStepComplete(step, form, operator));
}

export function formatAuditDate(value: string): string {
  const date = instant(value);
  return date ? date.toLocaleString('en', { dateStyle: 'long', timeStyle: 'short' }) : value;
}

/** The exact spec sentence for this form's scope and window. */
export function disclosureWarning(form: AuditExportForm): string {
  const E = AUDIT_EVIDENCE_COPY.exports;
  const school = form.organization_id.trim();
  const scope = school ? E.scopeSchool(school) : E.scopeTenant;
  return E.warning(scope, formatAuditDate(form.window_start), formatAuditDate(form.window_end));
}

/** Stable digest of the semantic inputs, so a retry reuses its intent id. */
export function exportPayloadKey(form: AuditExportForm): string {
  const { acknowledged: _ack, ...semantic } = form;
  return JSON.stringify(semantic);
}

export function toExportRequest(
  form: AuditExportForm,
  intentId: string,
  operator: boolean,
): AuditExportRequest {
  if (form.purpose === '' || !form.acknowledged) {
    throw new Error('export form incomplete');
  }
  const start = instant(form.window_start);
  const end = instant(form.window_end);
  if (!start || !end) throw new Error('export window incomplete');
  const school = form.organization_id.trim();
  return {
    intent_id: intentId,
    purpose: form.purpose,
    purpose_reference: form.purpose_reference.trim(),
    ...(school ? { organization_id: school } : {}),
    ...(operator ? { tenant_id: form.tenant_id.trim() } : {}),
    window_start: start.toISOString(),
    window_end: end.toISOString(),
    recipient: form.recipient.trim(),
    destination: form.destination.trim(),
    irreversible_disclosure_acknowledged: true,
  };
}
