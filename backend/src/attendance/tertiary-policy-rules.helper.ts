import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  TertiaryEligibilityRule,
  TertiaryEngagementModel,
  TertiaryNoticeAudience,
  TertiaryNoticeChannel,
  TertiaryNoticePolicy,
} from '../common/graph-tertiary-attendance-decisions-policy-helper';
import { TERTIARY_NOTICE_CHANNELS } from '../common/graph-tertiary-attendance-decisions-policy-helper';
import type { TertiaryActor } from './tertiary-attendance-decisions.helper';

/**
 * Approved, effective-dated institution policy rules (feature 86). A rule
 * exists only when an institution policy supplies it; this code never supplies
 * a threshold, grace, cohort size or wording. A rule whose stored shape does
 * not parse is treated as ABSENT (fail closed), never repaired with a default.
 * ELIGIBILITY and ENGAGEMENT_MODEL rules are written by the two-person
 * lifecycle (tertiary-rule-lifecycle); the other kinds have no route.
 */
export const TERTIARY_RULE_KINDS = [
  'ELIGIBILITY',
  'NOTICE',
  'EXCUSE',
  'EXCEPTION',
  'ENGAGEMENT_MODEL',
] as const;
export type TertiaryRuleKind = (typeof TERTIARY_RULE_KINDS)[number];

export interface ApprovedRuleRow {
  id: string;
  version_no: number;
  rule: Prisma.JsonValue;
}

/** How an excused mark counts: as attended, as absent, or left out entirely. */
export const EXCUSED_TREATMENTS = ['ATTENDED', 'ABSENT', 'LEFT_OUT'] as const;

type RuleReader = Pick<PrismaService, 'tertiary_attendance_policy_rules'>;

/** The approved rule `ruleId` of `kind` in the actor's leaf, effective at `now`. */
export async function loadApprovedRule(
  prisma: RuleReader,
  actor: Pick<TertiaryActor, 'tenantId' | 'organizationId'>,
  kind: TertiaryRuleKind,
  ruleId: string,
  now: Date,
): Promise<ApprovedRuleRow | null> {
  return prisma.tertiary_attendance_policy_rules.findFirst({
    where: {
      id: ruleId,
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      kind,
      status: 'APPROVED',
      approved_by: { not: null },
      AND: [
        { OR: [{ effective_from: null }, { effective_from: { lte: now } }] },
        { OR: [{ effective_to: null }, { effective_to: { gt: now } }] },
      ],
    },
    select: { id: true, version_no: true, rule: true },
  });
}

function asObject(value: Prisma.JsonValue): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value
    : null;
}

function stringList(value: unknown): string[] | null {
  return Array.isArray(value) && value.every((v) => typeof v === 'string')
    ? value
    : null;
}

export function parseEligibilityRule(
  row: ApprovedRuleRow | null,
): TertiaryEligibilityRule | null {
  const rule = row ? asObject(row.rule) : null;
  if (!row || !rule || typeof rule.requires_attendance !== 'boolean')
    return null;
  const attended = stringList(rule.attended_statuses);
  if (!attended) return null;
  const excused = EXCUSED_TREATMENTS.find((t) => t === rule.excused_treatment);
  // A stored treatment nobody can read makes the rule unreadable, never dropped.
  if (rule.excused_treatment !== undefined && !excused) return null;
  return {
    ruleVersionId: row.id,
    requiresAttendance: rule.requires_attendance,
    attendedStatuses: attended,
    ...(excused ? { excusedTreatment: excused } : {}),
  };
}

export function parseNoticePolicy(
  row: ApprovedRuleRow | null,
): TertiaryNoticePolicy | null {
  const rule = row ? asObject(row.rule) : null;
  if (!row || !rule) return null;
  const audiences = stringList(rule.audiences);
  const channels = stringList(rule.channels);
  const authenticated = stringList(rule.authenticated_channels);
  const wordingKeys = stringList(rule.wording_keys);
  const locales = stringList(rule.locales);
  if (!audiences || !channels || !authenticated || !wordingKeys || !locales) {
    return null;
  }
  const isChannel = (c: string): c is TertiaryNoticeChannel =>
    (TERTIARY_NOTICE_CHANNELS as readonly string[]).includes(c);
  const isAudience = (a: string): a is TertiaryNoticeAudience =>
    a === 'LEARNER' || a === 'GUARDIAN';
  if (!channels.every(isChannel) || !authenticated.every(isChannel))
    return null;
  if (!audiences.every(isAudience)) return null;
  return {
    policyVersionId: row.id,
    audiences,
    channels,
    authenticatedChannels: authenticated,
    wordingKeys,
    locales,
  };
}

export interface TertiaryExcuseRule {
  ruleVersionId: string;
  reasonCategories: string[];
  denominatorEffects: string[];
  minimumEvidenceRequired: boolean;
}

export function parseExcuseRule(
  row: ApprovedRuleRow | null,
): TertiaryExcuseRule | null {
  const rule = row ? asObject(row.rule) : null;
  if (!row || !rule) return null;
  const categories = stringList(rule.reason_categories);
  const effects = stringList(rule.denominator_effects);
  if (!categories || !effects) return null;
  if (typeof rule.minimum_evidence_required !== 'boolean') return null;
  return {
    ruleVersionId: row.id,
    reasonCategories: categories,
    denominatorEffects: effects,
    minimumEvidenceRequired: rule.minimum_evidence_required,
  };
}

export function parseEngagementModel(
  row: ApprovedRuleRow | null,
): TertiaryEngagementModel | null {
  const rule = row ? asObject(row.rule) : null;
  if (!row || !rule) return null;
  const { purpose, minimum_cohort, purpose_withdrawn, bias_evidence_valid } =
    rule;
  if (
    typeof purpose !== 'string' ||
    typeof minimum_cohort !== 'number' ||
    !Number.isInteger(minimum_cohort) ||
    minimum_cohort < 1 ||
    typeof purpose_withdrawn !== 'boolean' ||
    typeof bias_evidence_valid !== 'boolean'
  ) {
    return null;
  }
  return {
    modelVersion: `${row.id}:${row.version_no}`,
    purpose,
    approved: true,
    purposeWithdrawn: purpose_withdrawn,
    minimumCohort: minimum_cohort,
    biasEvidenceValid: bias_evidence_valid,
  };
}

export interface TertiaryExceptionPolicy {
  policyVersionId: string;
  minimumEvidenceItems: number;
  maxValidityDays: number;
}

/** EXCEPTION policy: the institution's minimum evidence and maximum validity. */
export function parseExceptionPolicy(
  row: ApprovedRuleRow | null,
): TertiaryExceptionPolicy | null {
  const rule = row ? asObject(row.rule) : null;
  if (!row || !rule) return null;
  const { minimum_evidence_items, max_validity_days } = rule;
  const positiveInt = (v: unknown): v is number =>
    typeof v === 'number' && Number.isInteger(v) && v >= 1;
  if (!positiveInt(minimum_evidence_items) || !positiveInt(max_validity_days)) {
    return null;
  }
  return {
    policyVersionId: row.id,
    minimumEvidenceItems: minimum_evidence_items,
    maxValidityDays: max_validity_days,
  };
}
