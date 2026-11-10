import { Prisma } from '@prisma/client';
import type { TertiaryPolicyKind } from './tertiary-policy.helper';

/**
 * Shape of each versioned policy body (FR-001). A body carries the VALUES an
 * institution approved; this module only checks their shape. It supplies no
 * default for any value: a missing field refuses the publish.
 */

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec =>
  v !== null && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown): v is string =>
  typeof v === 'string' && v.trim() !== '' && v.length <= 200;
const posInt = (v: unknown): v is number =>
  Number.isInteger(v) && (v as number) > 0;
const strList = (v: unknown): v is string[] =>
  Array.isArray(v) && v.length > 0 && v.every(str);
const oneOf = (v: unknown, allowed: readonly string[]): boolean =>
  typeof v === 'string' && allowed.includes(v);

export const WAITLIST_PRIORITY_RULES = [
  'rank_order',
  'application_order',
] as const;
export const WAITLIST_ON_EXPIRY = ['retain', 'withdraw'] as const;
export const AWARD_ROUNDING_MODES = ['half_up', 'floor', 'ceil'] as const;
export const AWARD_REPEAT_TREATMENTS = ['best', 'latest', 'average'] as const;
export const PROGRESSION_KINDS = [
  'STANDING',
  'PROBATION',
  'DISCONTINUATION',
] as const;

function decimalString(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{1,5}(\.\d{1,4})?$/.test(v)) return false;
  return new Prisma.Decimal(v).isFinite();
}

function awardBody(b: Rec): boolean {
  const bounds = b.boundaries;
  if (!Array.isArray(bounds) || bounds.length === 0) return false;
  let previous: Prisma.Decimal | null = null;
  for (const bound of bounds) {
    if (!isRec(bound) || !str(bound.class_code) || !decimalString(bound.min)) {
      return false;
    }
    const min = new Prisma.Decimal(bound.min);
    if (previous !== null && !min.greaterThan(previous)) return false;
    previous = min;
  }
  return (
    str(b.scale_version) &&
    str(b.rounding_version) &&
    oneOf(b.rounding_mode, AWARD_ROUNDING_MODES) &&
    Number.isInteger(b.decimals) &&
    (b.decimals as number) >= 0 &&
    (b.decimals as number) <= 4 &&
    oneOf(b.repeat_treatment, AWARD_REPEAT_TREATMENTS)
  );
}

function standingBody(b: Rec): boolean {
  const outcomes = b.outcomes;
  if (!isRec(outcomes)) return false;
  const kinds = Object.keys(outcomes);
  return (
    kinds.length > 0 &&
    kinds.every((k) => oneOf(k, PROGRESSION_KINDS) && strList(outcomes[k])) &&
    str(b.calculation_version) &&
    posInt(b.support_interval_days) &&
    posInt(b.appeal_window_days)
  );
}

function deferralBody(b: Rec): boolean {
  const c = b.consequences;
  return (
    isRec(c) &&
    str(c.academic) &&
    str(c.fee) &&
    str(c.access) &&
    str(c.return) &&
    posInt(b.max_interval_days) &&
    posInt(b.appeal_window_days)
  );
}

const CHECKS: Record<TertiaryPolicyKind, (b: Rec) => boolean> = {
  qualification: (b) => str(b.authority) && str(b.version_label),
  grading: (b) => str(b.authority) && str(b.version_label),
  fee: (b) => str(b.authority) && str(b.version_label),
  accommodation: (b) => str(b.authority) && str(b.version_label),
  examination: (b) => str(b.authority) && str(b.version_label),
  programme: (b) =>
    str(b.criteria_version) &&
    posInt(b.appeal_window_days) &&
    posInt(b.offer_validity_days) &&
    (b.prerequisites === undefined || strList(b.prerequisites)),
  waitlist: (b) =>
    oneOf(b.priority_rule, WAITLIST_PRIORITY_RULES) &&
    posInt(b.offer_expiry_minutes) &&
    oneOf(b.on_expiry, WAITLIST_ON_EXPIRY),
  standing: standingBody,
  deferral: deferralBody,
  admission_number_format: (b) =>
    typeof b.namespace === 'string' &&
    /^[A-Z0-9]{1,12}$/.test(b.namespace) &&
    typeof b.include_year === 'boolean' &&
    Number.isInteger(b.sequence_pad) &&
    (b.sequence_pad as number) >= 1 &&
    (b.sequence_pad as number) <= 9 &&
    oneOf(b.separator, ['/', '-']),
  clearance: (b) =>
    strList(b.kinds) && posInt(b.appeal_window_days) && str(b.minimum_impact),
  award: awardBody,
  alumni_invitation: (b) =>
    strList(b.purposes) &&
    strList(b.channels) &&
    strList(b.recipients) &&
    posInt(b.invitation_validity_days),
};

/** True when the body has the shape its kind requires. */
export function policyBodyValid(
  kind: TertiaryPolicyKind,
  body: unknown,
): boolean {
  return isRec(body) && CHECKS[kind](body);
}
