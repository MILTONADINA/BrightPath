/**
 * Form state and request building for one fee-policy draft, kept apart from
 * the editor component (portal file cap) and derived only from the declared
 * DTOs: CreateFeePolicyDto, UpdateFeePolicyDto and the editable draft fields.
 *
 * Nothing here invents a field. A create carries `name` and `academic_year_id`
 * plus the draft columns the operator set; an edit carries only the fields
 * UpdateFeePolicyDto accepts (no year, school or tenant) and the editor's
 * `expected_revision` compare-and-set. `cohort_grade_level_id` and
 * `cohort_all_grades` are mutually exclusive, and `due_rule` travels with its
 * `due_offset`, exactly as the server asserts.
 */
import type {
  FeePolicyCreateInput,
  FeePolicyDueRule,
  FeePolicyUpdateInput,
  FeePolicyVersion,
} from './collection-types';
import { DUE_OFFSET_MAX } from './collection-types';
import { isUuid } from './collection-ids';
import { isCurrencyCode } from './collection-money';

export type CohortChoice = 'all_grades' | 'grade_level';

export interface FeeDraftForm {
  name: string;
  organization_id: string;
  academic_year_id: string;
  cohort: CohortChoice;
  cohort_grade_level_id: string;
  currency: string;
  due_rule: FeePolicyDueRule | '';
  due_offset: string;
  discount_precedence: string;
  fee_structure_ids: string[];
  fee_item_ids: string[];
}

export type FeeDraftField = keyof FeeDraftForm;

const DIGITS = /^\d{1,3}$/;

/** Comma-separated list -> trimmed non-empty entries. Order is meaningful. */
export function splitList(raw: string): string[] {
  return raw
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

export function initialFeeDraftForm(draft: FeePolicyVersion | null): FeeDraftForm {
  return {
    name: draft?.name ?? '',
    organization_id: draft?.organization_id ?? '',
    academic_year_id: draft?.academic_year_id ?? '',
    cohort:
      draft && !draft.cohort_all_grades && draft.cohort_grade_level_id
        ? 'grade_level'
        : 'all_grades',
    cohort_grade_level_id: draft?.cohort_grade_level_id ?? '',
    currency: draft?.currency ?? '',
    due_rule: draft?.due_rule ?? '',
    due_offset:
      draft?.due_offset === null || draft?.due_offset === undefined
        ? ''
        : String(draft.due_offset),
    discount_precedence: draft?.discount_precedence.join(', ') ?? '',
    fee_structure_ids: draft?.fee_structure_ids ?? [],
    fee_item_ids: draft?.fee_item_ids ?? [],
  };
}

function structureError(entries: string[], items: number): string | null {
  if (entries.length === 0 && items === 0) return 'List at least one fee structure.';
  if (entries.length > 100) return 'Choose at most 100 fee structures.';
  return entries.every(isUuid) ? null : 'Choose available fee structures.';
}

function pathError(raw: string): string | null {
  const entries = splitList(raw);
  if (entries.length === 0) return 'List the discount order.';
  const lowered = entries.map((entry) => entry.toLowerCase());
  if (new Set(lowered).size !== lowered.length) {
    return 'List each discount once, separated by commas.';
  }
  return null;
}

function dueOffsetError(rule: FeePolicyDueRule | '', raw: string): string | null {
  if (rule === '' && raw.trim() === '') return null;
  if (rule === '' || raw.trim() === '') {
    return 'Set both a due rule and its offset.';
  }
  if (!DIGITS.test(raw.trim())) {
    return 'Enter the due offset as a whole number.';
  }
  const offset = Number.parseInt(raw.trim(), 10);
  const max = DUE_OFFSET_MAX[rule];
  return offset >= 1 && offset <= max
    ? null
    : `Due offset must be between 1 and ${max}.`;
}

/**
 * Client-side UX checks only; the server is authoritative (400 ambiguous
 * shape, 409 stale revision, 422 not publishable).
 */
export function validateFeeDraftForm(
  form: FeeDraftForm,
  { creating }: { creating: boolean },
): Partial<Record<FeeDraftField, string>> {
  const errors: Partial<Record<FeeDraftField, string>> = {};
  if (!form.name.trim()) errors.name = 'Fee name is required.';
  if (creating) {
    if (!form.academic_year_id.trim()) {
      errors.academic_year_id = 'Academic year is required.';
    } else if (!isUuid(form.academic_year_id)) {
      errors.academic_year_id = 'Choose an available academic year.';
    }
  }
  if (form.cohort === 'grade_level') {
    if (!form.cohort_grade_level_id.trim()) {
      errors.cohort_grade_level_id = 'Grade level is required.';
    } else if (!isUuid(form.cohort_grade_level_id)) {
      errors.cohort_grade_level_id = 'Choose an available grade level.';
    }
  }
  if (!form.currency.trim()) {
    errors.currency = 'Currency code (3 letters) is required.';
  } else if (!isCurrencyCode(form.currency.trim())) {
    errors.currency = 'Enter a 3-letter currency code in capitals.';
  }
  const dueOffset = dueOffsetError(form.due_rule, form.due_offset);
  if (dueOffset) errors.due_offset = dueOffset;
  const discount = pathError(form.discount_precedence);
  if (discount) errors.discount_precedence = discount;
  const structures = structureError(form.fee_structure_ids, form.fee_item_ids.length);
  if (structures) errors.fee_structure_ids = structures;
  return errors;
}

function draftFields(form: FeeDraftForm) {
  const rule = form.due_rule;
  return {
    ...(form.cohort === 'all_grades'
      ? { cohort_all_grades: true }
      : { cohort_grade_level_id: form.cohort_grade_level_id.trim() }),
    currency: form.currency.trim(),
    ...(rule === ''
      ? {}
      : {
          due_rule: rule,
          due_offset: Number.parseInt(form.due_offset.trim(), 10),
        }),
    discount_precedence: splitList(form.discount_precedence),
    fee_structure_ids: form.fee_structure_ids,
    ...(form.fee_item_ids.length ? { fee_item_ids: form.fee_item_ids } : {}),
  };
}

/** CreateFeePolicyDto body: scope is set here and never edited afterwards. */
export function toCreateInput(form: FeeDraftForm): FeePolicyCreateInput {
  return {
    name: form.name.trim(),
    academic_year_id: form.academic_year_id.trim(),
    ...(form.organization_id ? { organization_id: form.organization_id } : {}),
    ...draftFields(form),
  };
}

/**
 * UpdateFeePolicyDto body: no year, school or tenant field is sent.
 *
 * An edit states both cohort fields and both due-rule fields, because the
 * server merges the patch over the stored row: an `undefined` field is kept,
 * so switching cohort or clearing the due rule must send the other side
 * explicitly (`false` / `null`) or the merged draft would hold both.
 */
export function toUpdateInput(
  form: FeeDraftForm,
  hadItems = false,
): FeePolicyUpdateInput {
  return {
    name: form.name.trim(),
    ...draftFields(form),
    // The last item removed is said, or the server keeps the stored list.
    ...(hadItems ? { fee_item_ids: form.fee_item_ids } : {}),
    cohort_all_grades: form.cohort === 'all_grades',
    cohort_grade_level_id:
      form.cohort === 'grade_level' ? form.cohort_grade_level_id.trim() : null,
    due_rule: form.due_rule === '' ? null : form.due_rule,
    due_offset:
      form.due_rule === '' ? null : Number.parseInt(form.due_offset.trim(), 10),
  };
}
