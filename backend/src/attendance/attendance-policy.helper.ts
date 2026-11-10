import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { Prisma } from '@prisma/client';
import {
  AttendancePolicyConfigurationDto,
} from './dto/attendance-policy.dto';

export const POLICY_SELECT = {
  id: true,
  version_no: true,
  status: true,
  configuration: true,
  published_by: true,
  published_at: true,
  created_at: true,
  draft_intent_id: true,
  publish_intent_id: true,
} as const;

export interface PolicyRow {
  id: string;
  version_no: number;
  status: string;
  configuration: Prisma.JsonValue | null;
  published_by: string | null;
  published_at: Date | null;
  created_at: Date;
  draft_intent_id: string | null;
  publish_intent_id: string | null;
}

export interface AttendancePolicyView {
  id: string;
  version_no: number;
  status: string;
  configuration: Prisma.JsonValue | null;
  published_by: string | null;
  published_at: string | null;
  created_at: string;
}

export function toPolicyView(row: PolicyRow): AttendancePolicyView {
  return {
    id: row.id,
    version_no: row.version_no,
    status: row.status,
    configuration: row.configuration,
    published_by: row.published_by,
    published_at: row.published_at?.toISOString() ?? null,
    created_at: row.created_at.toISOString(),
  };
}

/** The school's configuration in its stored shape, or null when none was supplied. */
export function policyConfigurationPlain(
  config: AttendancePolicyConfigurationDto | undefined,
): Prisma.InputJsonObject | null {
  if (!config) return null;
  return {
    sessions: config.sessions.map((s) => ({ id: s.id })),
    statuses: [...config.statuses],
    ...(config.correction_window_days !== undefined
      ? { correction_window_days: config.correction_window_days }
      : {}),
  };
}

/**
 * The stored form of a configuration: the same keys in the same shape every time,
 * so an intent replay compares like with like (jsonb reorders keys on storage).
 */
export function policyConfigurationJson(
  config: AttendancePolicyConfigurationDto | undefined,
): Prisma.InputJsonObject | typeof Prisma.DbNull {
  return policyConfigurationPlain(config) ?? Prisma.DbNull;
}

/** Map a publish refusal from attendance_policy_publish to its coded error. */
export function policyPublishRefusal(error: unknown): DomainException | null {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('attendance.policy_not_configured')) {
    return new DomainException(
      ErrorCode.ATTENDANCE_POLICY_NOT_CONFIGURED,
      'A policy needs at least one session and one enabled status before it can be published',
    );
  }
  if (message.includes('attendance.policy_not_draft')) {
    return new DomainException(
      ErrorCode.ATTENDANCE_POLICY_NOT_DRAFT,
      'Only a draft attendance policy can be published',
    );
  }
  if (message.includes('attendance.policy_not_found')) {
    return new DomainException(
      ErrorCode.ATTENDANCE_POLICY_NOT_FOUND,
      'Attendance policy version not found',
    );
  }
  if (
    message.includes('attendance.policy_status_invalid') ||
    message.includes('attendance.policy_session_invalid') ||
    message.includes('attendance.policy_session_duplicate') ||
    message.includes('attendance.policy_correction_window_invalid')
  ) {
    return new DomainException(
      ErrorCode.ATTENDANCE_POLICY_INVALID,
      'The attendance policy configuration is invalid',
    );
  }
  return null;
}
