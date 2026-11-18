import { Prisma } from '@prisma/client';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import type { LmsResolvedPolicy } from './lms-assignment-policy.helper';
import { LMS_OPERATION } from './lms-provenance-operations';

/** Digest binding an intent to the effect-defining request (INV-CONC-008). */
export function lmsRequestDigest(
  operation: string,
  assignmentId: string,
  body: object,
): string {
  const effect: Record<string, unknown> = { ...body };
  delete effect.intent_id;
  return idempotencyFingerprint('lms-assignment-model-v1', {
    operation,
    assignment_id: assignmentId,
    effect,
  });
}

export function policyVersionData(
  tenantId: string,
  assignmentId: string,
  userId: string,
  resolved: LmsResolvedPolicy,
  meta: {
    version: number;
    kind: 'publish' | 'extension' | 'correction';
    reason: string | null;
  },
): Prisma.lms_assignment_policy_versionsUncheckedCreateInput {
  return {
    tenant_id: tenantId,
    assignment_id: assignmentId,
    version: meta.version,
    operation_id: LMS_OPERATION.assignmentPolicyWrite,
    kind: meta.kind,
    supersedes_version: meta.version > 1 ? meta.version - 1 : null,
    reason: meta.reason,
    max_score: resolved.max_score,
    score_unit: resolved.score_unit,
    score_precision: resolved.score_precision,
    due_local: new Date(`${resolved.due_local}:00.000Z`),
    tz_name: resolved.tz_name,
    tz_calendar_version: resolved.tz_calendar_version,
    due_instant: resolved.due_instant,
    component_ref: resolved.component_ref,
    component_weight: resolved.component_weight,
    submission_format: resolved.submission_format,
    text_max_chars: resolved.text_max_chars,
    attempts_allowed: resolved.attempts_allowed,
    file_policy:
      resolved.file_policy === null
        ? Prisma.DbNull
        : (resolved.file_policy as Prisma.InputJsonValue),
    accommodation_rule_ref: resolved.accommodation_rule_ref,
    extension_rule_ref: resolved.extension_rule_ref,
    lateness_rule_ref: resolved.lateness_rule_ref,
    correction_rule_ref: resolved.correction_rule_ref,
    appeal_rule_ref: resolved.appeal_rule_ref,
    created_by: userId,
  };
}
