import { Prisma } from '@prisma/client';

type PolicyRow = Prisma.lms_assignment_policy_versionsGetPayload<object>;

/** The immutable policy version as the API returns it (decimals as strings). */
export interface LmsPolicyVersionView {
  id: string;
  assignment_id: string;
  version: number;
  kind: string;
  supersedes_version: number | null;
  reason: string | null;
  max_score: string;
  score_unit: string;
  score_precision: number;
  due_local: string;
  due_instant: string;
  tz_name: string;
  tz_calendar_version: string;
  component_ref: string | null;
  component_weight: string | null;
  submission_format: string;
  text_max_chars: number | null;
  attempts_allowed: number;
  file_policy: Prisma.JsonValue | null;
  accommodation_rule_ref: string;
  extension_rule_ref: string;
  lateness_rule_ref: string;
  correction_rule_ref: string;
  appeal_rule_ref: string;
  created_at: string;
}

export function mapPolicyVersion(row: PolicyRow): LmsPolicyVersionView {
  return {
    id: row.id,
    assignment_id: row.assignment_id,
    version: row.version,
    kind: row.kind,
    supersedes_version: row.supersedes_version ?? null,
    reason: row.reason ?? null,
    max_score: row.max_score.toString(),
    score_unit: row.score_unit,
    score_precision: row.score_precision,
    due_local: row.due_local.toISOString().slice(0, 16),
    due_instant: row.due_instant.toISOString(),
    tz_name: row.tz_name,
    tz_calendar_version: row.tz_calendar_version,
    component_ref: row.component_ref ?? null,
    component_weight: row.component_weight?.toString() ?? null,
    submission_format: row.submission_format,
    text_max_chars: row.text_max_chars ?? null,
    attempts_allowed: row.attempts_allowed,
    file_policy: row.file_policy ?? null,
    accommodation_rule_ref: row.accommodation_rule_ref,
    extension_rule_ref: row.extension_rule_ref,
    lateness_rule_ref: row.lateness_rule_ref,
    correction_rule_ref: row.correction_rule_ref,
    appeal_rule_ref: row.appeal_rule_ref,
    created_at: row.created_at.toISOString(),
  };
}
