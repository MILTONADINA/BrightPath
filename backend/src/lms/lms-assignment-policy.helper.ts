import { Prisma } from '@prisma/client';
import {
  LMS_SUBMISSION_FORMATS,
  type LmsSubmissionFormat,
} from './lms-submission-format.constants';
import {
  classifyLocalInterval,
  localToInstant,
  tzCalendarVersion,
} from './lms-assignment-policy-tz.helper';

/** FR-003: the dormant D3-FILE ceilings are never widened (assignments, 50 MB). */
export const LMS_FILE_POLICY_MAX_BYTES = 50 * 1024 * 1024;
export const LMS_FILE_POLICY_MAX_FILES = 10;
export const LMS_TEXT_HARD_CEILING = 50_000;
export const LMS_FILE_CATEGORIES = [
  'pdf',
  'jpeg',
  'png',
  'webp',
  'gif',
  'doc',
  'docx',
  'xlsx',
  'pptx',
] as const;

export interface LmsFilePolicyInput {
  allowed_categories?: string[];
  max_files?: number;
  max_bytes?: number;
  accessibility_text_required?: boolean;
  transfer_mode?: string;
}

export interface LmsPolicyInput {
  max_score?: string;
  score_unit?: string;
  score_precision?: number;
  due_local?: string;
  component_ref?: string;
  component_weight?: string;
  submission_format?: string;
  text_max_chars?: number;
  attempts_allowed?: number;
  file_policy?: LmsFilePolicyInput;
  accommodation_rule_ref?: string;
  extension_rule_ref?: string;
  lateness_rule_ref?: string;
  correction_rule_ref?: string;
  appeal_rule_ref?: string;
}

export interface LmsPolicyContext {
  timezone: string;
  /** Profile switch: files stay dormant (false) in the first-school profile. */
  filesEnabled: boolean;
  /** The assessment-plan component the policy names, when one was supplied. */
  component: { unit: string; weight: Prisma.Decimal } | null;
}

export interface LmsFailingInput {
  input: string;
  reason: string;
}

export interface LmsResolvedPolicy {
  max_score: Prisma.Decimal;
  score_unit: string;
  score_precision: number;
  due_local: string;
  due_instant: Date;
  tz_name: string;
  tz_calendar_version: string;
  component_ref: string | null;
  component_weight: Prisma.Decimal | null;
  submission_format: LmsSubmissionFormat;
  text_max_chars: number | null;
  attempts_allowed: number;
  file_policy: LmsFilePolicyInput | null;
  accommodation_rule_ref: string;
  extension_rule_ref: string;
  lateness_rule_ref: string;
  correction_rule_ref: string;
  appeal_rule_ref: string;
}

const DECIMAL = /^\d{1,6}(\.\d{1,6})?$/;
const RULE_FIELDS = [
  'accommodation_rule_ref',
  'extension_rule_ref',
  'lateness_rule_ref',
  'correction_rule_ref',
  'appeal_rule_ref',
] as const;

/**
 * FR-002 / FR-003: every input the publication needs, checked with exact decimals (no
 * floating point) and returned as the full list of failing inputs, never just the first.
 * A valid input set also returns the resolved immutable policy values.
 */
export function evaluateLmsPolicyInputs(
  input: LmsPolicyInput,
  ctx: LmsPolicyContext,
): { failing: LmsFailingInput[]; resolved: LmsResolvedPolicy | null } {
  const failing: LmsFailingInput[] = [];
  const fail = (field: string, reason: string) =>
    failing.push({ input: field, reason });

  const precision = input.score_precision;
  if (precision === undefined) fail('score_precision', 'required');
  const maxScore = parseMaxScore(input.max_score, precision, fail);
  const unit = input.score_unit?.trim();
  if (!unit) fail('score_unit', 'required');
  else if (ctx.component && ctx.component.unit !== unit) {
    fail('score_unit', 'unit_mismatch_with_plan_component');
  }
  const componentWeight = checkComponent(input, ctx, fail);

  let dueInstant: Date | null = null;
  if (!input.due_local) fail('due_local', 'required');
  else {
    const interval = classifyLocalInterval(ctx.timezone, input.due_local);
    if (interval === 'ok')
      dueInstant = localToInstant(ctx.timezone, input.due_local);
    else
      fail(
        'due_local',
        interval === 'invalid' ? 'invalid' : `ambiguous_${interval}`,
      );
  }

  const format = checkFormat(input, ctx, fail);
  if (!input.attempts_allowed || input.attempts_allowed < 1) {
    fail('attempts_allowed', 'required');
  }
  for (const field of RULE_FIELDS) {
    if (!input[field]?.trim()) fail(field, 'required');
  }

  if (
    failing.length > 0 ||
    !maxScore ||
    !unit ||
    !dueInstant ||
    !format ||
    precision === undefined
  ) {
    return { failing, resolved: null };
  }
  return {
    failing,
    resolved: {
      max_score: maxScore,
      score_unit: unit,
      score_precision: precision,
      due_local: input.due_local as string,
      due_instant: dueInstant,
      tz_name: ctx.timezone,
      tz_calendar_version: tzCalendarVersion(),
      component_ref: input.component_ref ?? null,
      component_weight: componentWeight,
      submission_format: format,
      text_max_chars:
        format === 'text_entry' ? (input.text_max_chars ?? null) : null,
      attempts_allowed: input.attempts_allowed as number,
      file_policy:
        format === 'file_upload' ? (input.file_policy ?? null) : null,
      accommodation_rule_ref: (input.accommodation_rule_ref as string).trim(),
      extension_rule_ref: (input.extension_rule_ref as string).trim(),
      lateness_rule_ref: (input.lateness_rule_ref as string).trim(),
      correction_rule_ref: (input.correction_rule_ref as string).trim(),
      appeal_rule_ref: (input.appeal_rule_ref as string).trim(),
    },
  };
}

type Fail = (field: string, reason: string) => void;

function parseMaxScore(
  raw: string | undefined,
  precision: number | undefined,
  fail: Fail,
): Prisma.Decimal | null {
  if (raw === undefined) return (fail('max_score', 'required'), null);
  if (!DECIMAL.test(raw)) return (fail('max_score', 'not_a_decimal'), null);
  const value = new Prisma.Decimal(raw);
  if (!value.gt(0)) return (fail('max_score', 'not_positive'), null);
  if (precision !== undefined && value.decimalPlaces() > precision) {
    return (fail('max_score', 'precision_exceeded'), null);
  }
  return value;
}

function checkComponent(
  input: LmsPolicyInput,
  ctx: LmsPolicyContext,
  fail: Fail,
): Prisma.Decimal | null {
  if (input.component_weight !== undefined && !input.component_ref) {
    fail('component_ref', 'required_with_weight');
    return null;
  }
  if (!input.component_ref) return null;
  if (!ctx.component) {
    fail('component_ref', 'not_found_in_plan');
    return null;
  }
  if (input.component_weight === undefined) return ctx.component.weight;
  if (
    !DECIMAL.test(input.component_weight) ||
    !new Prisma.Decimal(input.component_weight).eq(ctx.component.weight)
  ) {
    fail('component_weight', 'not_approved_by_plan');
    return null;
  }
  return ctx.component.weight;
}

function checkFormat(
  input: LmsPolicyInput,
  ctx: LmsPolicyContext,
  fail: Fail,
): LmsSubmissionFormat | null {
  const format = input.submission_format as LmsSubmissionFormat | undefined;
  if (!format) return (fail('submission_format', 'required'), null);
  if (!LMS_SUBMISSION_FORMATS.includes(format)) {
    return (fail('submission_format', 'unknown_format'), null);
  }
  if (format !== 'text_entry' && input.text_max_chars !== undefined) {
    fail('text_max_chars', 'wrong_for_format');
  }
  if (format !== 'file_upload' && input.file_policy !== undefined) {
    fail('file_policy', 'wrong_for_format');
  }
  if (format === 'online_quiz') {
    fail('submission_format', 'quiz_reference_unavailable');
    return null;
  }
  if (format === 'file_upload') {
    if (!ctx.filesEnabled) {
      fail('submission_format', 'file_format_disabled');
      return null;
    }
    checkFilePolicy(input.file_policy, fail);
  }
  if (
    format === 'text_entry' &&
    input.text_max_chars !== undefined &&
    (input.text_max_chars < 1 || input.text_max_chars > LMS_TEXT_HARD_CEILING)
  ) {
    fail('text_max_chars', 'out_of_bounds');
  }
  return format;
}

function checkFilePolicy(policy: LmsFilePolicyInput | undefined, fail: Fail) {
  if (!policy) return fail('file_policy', 'required');
  const categories = policy.allowed_categories ?? [];
  if (
    categories.length === 0 ||
    categories.some(
      (c) => !(LMS_FILE_CATEGORIES as readonly string[]).includes(c),
    )
  ) {
    fail('file_policy.allowed_categories', 'unapproved_category');
  }
  if (
    !policy.max_files ||
    policy.max_files < 1 ||
    policy.max_files > LMS_FILE_POLICY_MAX_FILES
  ) {
    fail('file_policy.max_files', 'out_of_bounds');
  }
  if (
    !policy.max_bytes ||
    policy.max_bytes < 1 ||
    policy.max_bytes > LMS_FILE_POLICY_MAX_BYTES
  ) {
    fail('file_policy.max_bytes', 'exceeds_dormant_ceiling');
  }
  if (policy.accessibility_text_required === undefined) {
    fail('file_policy.accessibility_text_required', 'required');
  }
  if (policy.transfer_mode !== 'reserved_upload') {
    fail('file_policy.transfer_mode', 'unapproved_mode');
  }
}
