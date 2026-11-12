/**
 * Feature 65 / US-65.2: the policy inputs a draft needs before Publish is enabled. The
 * server is authoritative (it answers 422 with the failing inputs); this list only lets
 * the UI disable Publish and say what is missing.
 */
import type { LmsPolicyInputs, LmsSubmissionFormat } from "@/lib/api/lmsAssignmentModel";

export const LMS_POLICY_RULE_FIELDS = [
  { key: "accommodation_rule_ref", label: "Accommodation rule" },
  { key: "extension_rule_ref", label: "Extension rule" },
  { key: "lateness_rule_ref", label: "Lateness rule (the school's rule, or 'none')" },
  { key: "correction_rule_ref", label: "Correction rule" },
  { key: "appeal_rule_ref", label: "Appeal rule" },
] as const;

export type LmsPolicyRuleKey = (typeof LMS_POLICY_RULE_FIELDS)[number]["key"];

/** Release 1 admits text and link; files stay disabled (BP-FILE-* not in the profile). */
export const LMS_ENABLED_FORMATS: ReadonlyArray<{ value: LmsSubmissionFormat; label: string }> = [
  { value: "text_entry", label: "Text entry" },
  { value: "external_link", label: "External link" },
];

export interface LmsPolicyDraft extends LmsPolicyInputs {
  submission_format?: LmsSubmissionFormat;
}

const DECIMAL = /^\d{1,6}(\.\d{1,6})?$/;
const LOCAL_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** True when `value` is a decimal string greater than zero. */
export function isPositiveDecimal(value: string | undefined): boolean {
  if (!value || !DECIMAL.test(value)) return false;
  return /[1-9]/.test(value);
}

/** Decimal places of a decimal string, without converting it to a number. */
export function decimalPlaces(value: string): number {
  const dot = value.indexOf(".");
  return dot < 0 ? 0 : value.length - dot - 1;
}

export function missingPolicyInputs(policy: LmsPolicyDraft): string[] {
  const missing: string[] = [];
  if (!isPositiveDecimal(policy.max_score)) missing.push("Maximum score greater than zero");
  if (!policy.score_unit?.trim()) missing.push("Score unit");
  if (policy.score_precision === undefined || policy.score_precision < 0 || policy.score_precision > 3) {
    missing.push("Score precision (0 to 3 decimal places)");
  } else if (policy.max_score && DECIMAL.test(policy.max_score) && decimalPlaces(policy.max_score) > policy.score_precision) {
    missing.push("Maximum score has more decimal places than the precision allows");
  }
  if (!policy.due_local || !LOCAL_DATETIME.test(policy.due_local)) missing.push("Due date and time");
  if (!policy.submission_format) missing.push("Submission format");
  if (!policy.attempts_allowed || policy.attempts_allowed < 1 || policy.attempts_allowed > 20) {
    missing.push("Attempts allowed (1 to 20)");
  }
  for (const rule of LMS_POLICY_RULE_FIELDS) {
    if (!policy[rule.key]?.trim()) missing.push(rule.label);
  }
  return missing;
}

/** The publish body's policy fields: only filled inputs, decimals kept as strings. */
export function policyBody(policy: LmsPolicyDraft): LmsPolicyDraft {
  const out: LmsPolicyDraft = {};
  for (const [key, value] of Object.entries(policy) as Array<[keyof LmsPolicyDraft, unknown]>) {
    if (value === undefined || value === "") continue;
    (out as Record<string, unknown>)[key] = typeof value === "string" ? value.trim() : value;
  }
  return out;
}
