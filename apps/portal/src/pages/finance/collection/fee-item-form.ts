/**
 * FR-014 fee item form state. The checks mirror the declared DTO shapes for
 * UX only (amount `^\d+\.\d{2}$`, currency `^[A-Z]{3}$`, UUID scope ids, the
 * due rule's offset range); the server decides scope, overlap and versions.
 * There is no default school, period, cohort, currency or due rule.
 */
import { isUuid } from './collection-ids';
import { replacesFields } from './replacement-targets';
import { DUE_OFFSET_MAX, type FeePolicyDueRule } from './collection-fee-types';
import type { FeeItem, FeeItemCreateFields, FeeItemSupersedeFields } from './fee-item-types';

export interface FeeItemForm {
  name: string;
  category: string;
  amount: string;
  currency: string;
  due_rule: FeePolicyDueRule | '';
  due_offset: string;
  organization_id: string;
  academic_year_id: string;
  term_id: string;
  cohort_grade_level_id: string;
  /** "kind:id" of the fee this one replaces, or empty; create only. */
  replaces: string;
}

export type FeeItemErrors = Partial<Record<keyof FeeItemForm, string>>;

const AMOUNT = /^\d+\.\d{2}$/;
const CURRENCY = /^[A-Z]{3}$/;
const DIGITS = /^\d{1,3}$/;

export function initialFeeItemForm(item: FeeItem | null): FeeItemForm {
  return {
    name: item?.name ?? '',
    category: item?.category ?? '',
    amount: item?.amount ?? '',
    currency: item?.currency ?? '',
    due_rule: item?.due_rule ?? '',
    due_offset: item ? String(item.due_offset) : '',
    organization_id: item?.organization_id ?? '',
    academic_year_id: item?.academic_year_id ?? '',
    term_id: item?.term_id ?? '',
    cohort_grade_level_id: item?.cohort_grade_level_id ?? '',
    replaces: '',
  };
}

function textError(value: string, max: number, label: string): string | undefined {
  const trimmed = value.trim();
  if (trimmed.length === 0) return `Enter the ${label}.`;
  return trimmed.length > max ? `Use at most ${max} characters.` : undefined;
}

function dueOffsetError(rule: FeeItemForm['due_rule'], raw: string): string | undefined {
  if (rule === '') return undefined;
  const offset = DIGITS.test(raw.trim()) ? Number.parseInt(raw.trim(), 10) : 0;
  const max = DUE_OFFSET_MAX[rule];
  return offset >= 1 && offset <= max ? undefined : `Enter a whole number from 1 to ${max}.`;
}

/** Scope fields are checked only on create: a supersede keeps the current version's scope. */
export function validateFeeItemForm(form: FeeItemForm, options: { creating: boolean }): FeeItemErrors {
  const errors: FeeItemErrors = {};
  const name = textError(form.name, 255, 'fee name');
  if (name) errors.name = name;
  const category = textError(form.category, 50, 'category');
  if (category) errors.category = category;
  if (!AMOUNT.test(form.amount.trim())) errors.amount = 'Enter the amount with two decimals, for example 1500.00.';
  if (form.due_rule === '') errors.due_rule = 'Choose a due rule.';
  const offset = dueOffsetError(form.due_rule, form.due_offset);
  if (offset) errors.due_offset = offset;
  if (!options.creating) return errors;
  if (!CURRENCY.test(form.currency.trim())) errors.currency = 'Enter a three-letter currency code, for example KES.';
  if (!isUuid(form.organization_id)) errors.organization_id = 'Choose a school.';
  if (!isUuid(form.academic_year_id)) errors.academic_year_id = 'Choose an academic year.';
  if (form.term_id.trim() !== '' && !isUuid(form.term_id)) errors.term_id = 'Choose a term or the whole year.';
  if (!isUuid(form.cohort_grade_level_id)) errors.cohort_grade_level_id = 'Choose a grade level.';
  return errors;
}

/** validateFeeItemForm refuses an empty rule first; reaching here without one is a bug. */
function requireDueRule(rule: FeeItemForm['due_rule']): FeePolicyDueRule {
  if (rule === '') throw new Error('A fee item needs a due rule.');
  return rule;
}

function valueFields(form: FeeItemForm) {
  return {
    name: form.name.trim(),
    category: form.category.trim(),
    amount: form.amount.trim(),
    due_rule: requireDueRule(form.due_rule),
    due_offset: Number.parseInt(form.due_offset.trim(), 10),
  };
}

export function toCreateFields(form: FeeItemForm): FeeItemCreateFields {
  const term = form.term_id.trim();
  return {
    ...valueFields(form),
    currency: form.currency.trim(),
    organization_id: form.organization_id.trim(),
    academic_year_id: form.academic_year_id.trim(),
    ...(term ? { term_id: term } : {}),
    cohort_grade_level_id: form.cohort_grade_level_id.trim(),
    ...replacesFields(form.replaces),
  };
}

/** The fixed scope comes from the version being superseded, never from the form. */
export function toSupersedeFields(form: FeeItemForm, current: FeeItem): FeeItemSupersedeFields {
  return {
    ...valueFields(form),
    expected_version: current.version,
    currency: current.currency,
    organization_id: current.organization_id,
    cohort_grade_level_id: current.cohort_grade_level_id,
  };
}
