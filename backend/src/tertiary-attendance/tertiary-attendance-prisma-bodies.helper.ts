import type { Prisma } from '@prisma/client';
import type { RemarkApproval } from './tertiary-attendance-capture-time.helper';
import {
  ATTENDANCE_UNITS,
  type AttendancePolicyVersion,
  type UnitRule,
} from './tertiary-attendance-unit-policy.helper';

/**
 * Shape readers for institution-published policy bodies (answer A1). No value,
 * default or vocabulary is supplied here: a malformed body reads as "no policy".
 */
function record(value: Prisma.JsonValue | undefined): Prisma.JsonObject | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value
    : null;
}

function texts(value: Prisma.JsonValue | undefined): string[] | null {
  if (!Array.isArray(value)) return null;
  const result = value.filter((v): v is string => typeof v === 'string');
  return result.length === value.length ? result : null;
}

export function unitPolicy(
  policyId: string,
  version: number,
  body: Prisma.JsonValue,
): AttendancePolicyVersion | null {
  const rules = record(record(body)?.rules);
  if (!rules) return null;
  const parsed: Record<string, UnitRule> = {};
  for (const [key, value] of Object.entries(rules)) {
    const rule = record(value);
    const unit = ATTENDANCE_UNITS.find((u) => u === rule?.unit);
    const sessionKinds = texts(rule?.sessionKinds);
    if (!unit || !sessionKinds || typeof rule?.threshold !== 'number')
      return null;
    parsed[key] = { unit, sessionKinds, threshold: rule.threshold };
  }
  return { policyId, version, approved: true, rules: parsed };
}

export function remarkApprovalBody(
  body: Prisma.JsonValue,
): RemarkApproval | null {
  const value = record(body);
  const purposes = texts(value?.purposes);
  const audiences = texts(value?.audiences);
  const days = record(value?.retentionDays);
  if (!purposes || !audiences || !days) return null;
  const retentionDays: Record<string, number> = {};
  for (const [purpose, n] of Object.entries(days)) {
    if (typeof n !== 'number' || !Number.isSafeInteger(n) || n <= 0)
      return null;
    retentionDays[purpose] = n;
  }
  return { purposes, audiences, retentionDays };
}

export function qrLifetimeSeconds(body: Prisma.JsonValue): number | null {
  const seconds = record(body)?.challengeTtlSeconds;
  return typeof seconds === 'number' &&
    Number.isSafeInteger(seconds) &&
    seconds > 0
    ? seconds
    : null;
}
