/**
 * US-32.1 requisition form values. Compensation stays an exact decimal string
 * with an ISO 4217 code; it is never converted to a JSON number.
 */
import type { RequisitionContent, RequisitionListItem } from '@/lib/api/recruitment';

const DECIMAL = /^\d{1,12}(\.\d{1,4})?$/;
const CURRENCY = /^[A-Z]{3}$/;

export interface RequisitionFormValues {
  purpose: string;
  essential_criteria: string;
  location: string;
  terms_ref: string;
  compensation_min: string;
  compensation_max: string;
  currency: string;
  reviewer_ids: string;
  conflict_declarations: string;
  /** 'yes' when the author declares that nobody is conflicted. */
  no_conflicts: string;
  outreach_channels: string;
}

export const listOf = (text: string) => text.split(/[\n,]/).map((v) => v.trim()).filter(Boolean);

export function valuesFrom(row: RequisitionListItem | null): RequisitionFormValues {
  return {
    purpose: row?.purpose ?? '',
    essential_criteria: (row?.essential_criteria ?? []).join('\n'),
    location: row?.location ?? '',
    terms_ref: row?.terms_ref ?? '',
    compensation_min: row?.compensation_min ?? '',
    compensation_max: row?.compensation_max ?? '',
    currency: row?.currency ?? '',
    reviewer_ids: (row?.reviewer_ids ?? []).join(', '),
    conflict_declarations: (row?.conflict_declarations ?? []).join(', '),
    outreach_channels: (row?.outreach_channels ?? []).join(', '),
    no_conflicts:
      row && !(row.missing ?? []).includes('conflict_declarations') && row.conflict_declarations.length === 0
        ? 'yes'
        : '',
  };
}

/** Only filled parts are sent; an empty part stays missing on the checklist. */
export function contentFrom(values: RequisitionFormValues): RequisitionContent {
  const content: RequisitionContent = {};
  if (values.purpose.trim()) content.purpose = values.purpose.trim();
  if (listOf(values.essential_criteria).length) content.essential_criteria = listOf(values.essential_criteria);
  if (values.location.trim()) content.location = values.location.trim();
  if (values.terms_ref.trim()) content.terms_ref = values.terms_ref.trim();
  if (values.compensation_min.trim()) content.compensation_min = values.compensation_min.trim();
  if (values.compensation_max.trim()) content.compensation_max = values.compensation_max.trim();
  if (values.currency.trim()) content.currency = values.currency.trim().toUpperCase();
  if (listOf(values.reviewer_ids).length) content.reviewer_ids = listOf(values.reviewer_ids);
  if (listOf(values.conflict_declarations).length) content.conflict_declarations = listOf(values.conflict_declarations);
  else if (values.no_conflicts === 'yes') content.conflict_declarations = [];
  if (listOf(values.outreach_channels).length) content.outreach_channels = listOf(values.outreach_channels);
  return content;
}

export function validate(values: RequisitionFormValues): Partial<Record<keyof RequisitionFormValues, string>> {
  const errors: Partial<Record<keyof RequisitionFormValues, string>> = {};
  const min = values.compensation_min.trim();
  const max = values.compensation_max.trim();
  if (min && !DECIMAL.test(min)) errors.compensation_min = 'Enter an amount such as 1200.00';
  if (max && !DECIMAL.test(max)) errors.compensation_max = 'Enter an amount such as 1500.00';
  if ((min || max) && !CURRENCY.test(values.currency.trim().toUpperCase())) {
    errors.currency = 'Enter a three-letter ISO 4217 code, for example KES';
  }
  return errors;
}
