import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { ConductGateError, type ConductGateCode } from './conduct-errors';
import { runConductGate } from './conduct-intake.helper';
import {
  assertRestorativeVoluntary,
  assertRightsGovern,
  type ProtectedRight,
} from './conduct-rights.policy';

/**
 * FR-017 (BP-BLUEPRINT-0746-001) / US-60.7: maps the recorded state of a case
 * into the rights policy and refuses a hearing finalization or a sanction when
 * a protected right is in play and the action relies on local custom or skips
 * the right. The facts come only from records the conduct workflow already
 * holds:
 * - disability accommodation is in play when a hearing receipt records an
 *   accommodation as required; it is skipped when none is recorded provided;
 * - safe advocacy is in play when a hearing receipt names an advocate; it is
 *   skipped when the advocate is not recorded present;
 * - safeguarding escalation is in play when intake triage escalated an
 *   allegation of the incident (emergency_escalation); it is skipped when no
 *   protective measure of the current safety authority is recorded for it;
 * - an action relies on local custom when no current conduct policy version
 *   (in force, with a named jurisdiction) governs the learner's school.
 * Every read carries the tenant and the learner's school (ADR-006).
 */
type RightsPrisma = Pick<
  PrismaService,
  | 'behavior_incidents'
  | 'students'
  | 'conduct_policy_versions'
  | 'conduct_hearing_receipts'
  | 'conduct_allegations'
  | 'conduct_protective_measures'
>;

export interface ConductRightsFacts {
  competentPolicyInForce: boolean;
  accommodationRequired: boolean;
  accommodationProvided: boolean;
  advocateNamed: boolean;
  advocatePresent: boolean;
  safeguardingEscalated: boolean;
  safeguardingResponded: boolean;
}

interface RightInPlay {
  right: ProtectedRight;
  skipped: boolean;
}

/** The protected rights the facts put in play, and whether each was skipped. */
export function rightsInPlay(facts: ConductRightsFacts): RightInPlay[] {
  const rights: RightInPlay[] = [];
  if (facts.accommodationRequired) {
    rights.push({
      right: 'disability_accommodation',
      skipped: !facts.accommodationProvided,
    });
  }
  if (facts.advocateNamed) {
    rights.push({ right: 'safe_advocacy', skipped: !facts.advocatePresent });
  }
  if (facts.safeguardingEscalated) {
    rights.push({
      right: 'safeguarding_escalation',
      skipped: !facts.safeguardingResponded,
    });
  }
  return rights;
}

/** Run the rights policy for every right in play (throws ConductGateError). */
export function assertRightsFactsGovern(facts: ConductRightsFacts): void {
  for (const { right, skipped } of rightsInPlay(facts)) {
    assertRightsGovern({
      protectedRight: right,
      invokedLocalCustom: !facts.competentPolicyInForce || skipped,
    });
  }
}

/** True when a protected right in play is bypassed (FR-012 rights conflict). */
export function hasProtectedRightsConflict(facts: ConductRightsFacts): boolean {
  try {
    assertRightsFactsGovern(facts);
    return false;
  } catch (error) {
    if (error instanceof ConductGateError) return true;
    throw error;
  }
}

const RESTORATIVE = /restorative/i;

/**
 * FR-017: restorative participation is voluntary. A sanction or a hearing
 * outcome is imposed, so a restorative process recorded as one is required
 * participation and is refused (RESTORATIVE_COERCED).
 *
 * OPEN QUESTION (FR-017, 60 Q5 / LB-07-SCHOOL-FACTS): neither the spec nor
 * BLUEPRINT.md names where a learner's restorative offer, choice or decline is
 * recorded, and whether a school offers restorative practice at all has no
 * default. Until both are decided no restorative outcome is accepted on any
 * path (deny by default), so no learner can have declined one through
 * BrightPath; the retaliation check therefore runs with no recorded decline.
 */
export function assertNoImposedRestorative(
  outcomes: readonly (string | null | undefined)[],
): void {
  const restorative = outcomes.some(
    (value) => typeof value === 'string' && RESTORATIVE.test(value),
  );
  assertRestorativeVoluntary({
    participation: restorative ? 'required' : 'voluntary',
    restorativeOptionAvailable: false,
    declinedPreviously: false,
    retaliatedAfterDecline: false,
  });
}

const DOMAIN_CODES: Partial<Record<ConductGateCode, ErrorCode>> = {
  LOCAL_CUSTOM_BYPASS: ErrorCode.CONDUCT_LOCAL_CUSTOM_BYPASS,
  RESTORATIVE_COERCED: ErrorCode.CONDUCT_RESTORATIVE_COERCED,
  RETALIATION: ErrorCode.CONDUCT_RETALIATION,
};

/**
 * Run a rights check and map its coded refusal to a DomainException (422).
 * The message is the policy's fixed sentence; no learner identifier is carried.
 * Any other gate code keeps the shared 422 conduct-gate shape.
 */
export function runRightsGate<T>(gate: () => T): T {
  try {
    return gate();
  } catch (error) {
    const code =
      error instanceof ConductGateError ? DOMAIN_CODES[error.code] : undefined;
    if (code && error instanceof ConductGateError) {
      throw new DomainException(code, error.message, { gate: error.code });
    }
    return runConductGate(() => {
      throw error;
    });
  }
}

const RECEIPT_FACT_LIMIT = 100;

/** Load the rights facts of one case, predicated on tenant and school. */
export async function loadConductRightsFacts(
  prisma: RightsPrisma,
  tenantId: string,
  incidentId: string,
  hearingId: string | null,
  now: Date = new Date(),
): Promise<ConductRightsFacts> {
  const incident = await prisma.behavior_incidents.findFirst({
    where: { id: incidentId, tenant_id: tenantId, deleted_at: null },
    select: { student_id: true },
  });
  const student = incident
    ? await prisma.students.findFirst({
        where: { id: incident.student_id, tenant_id: tenantId },
        select: { organization_id: true },
      })
    : null;
  const schoolId = student?.organization_id;
  if (!schoolId) throw new NotFoundException('Incident not found');

  const policy = await prisma.conduct_policy_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: schoolId,
      effective_from: { lte: now },
      OR: [{ effective_until: null }, { effective_until: { gt: now } }],
    },
    orderBy: { effective_from: 'desc' },
    select: { jurisdiction: true },
  });
  // Kinds x roles is a closed set (<= 20 distinct rows), so this read is bounded.
  const receipts = hearingId
    ? await prisma.conduct_hearing_receipts.findMany({
        where: {
          tenant_id: tenantId,
          hearing_id: hearingId,
          disciplinary_hearings: {
            tenant_id: tenantId,
            behavior_incidents: { students: { organization_id: schoolId } },
          },
        },
        distinct: ['receipt_kind', 'party_role'],
        select: { receipt_kind: true, party_role: true },
        orderBy: [{ receipt_kind: 'asc' }, { party_role: 'asc' }],
        take: RECEIPT_FACT_LIMIT,
      })
    : [];
  const escalated = await prisma.conduct_allegations.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: schoolId,
      behavior_incident_id: incidentId,
      triage_status: 'emergency_escalation',
    },
    select: { id: true },
  });
  const responded = escalated
    ? await prisma.conduct_protective_measures.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: schoolId,
          behavior_incident_id: incidentId,
        },
        select: { id: true },
      })
    : null;

  const has = (kind: string, role?: string) =>
    receipts.some(
      (row) =>
        row.receipt_kind === kind &&
        (role === undefined || row.party_role === role),
    );
  return {
    competentPolicyInForce:
      typeof policy?.jurisdiction === 'string' &&
      policy.jurisdiction.trim() !== '',
    accommodationRequired: has('accommodation_required'),
    accommodationProvided: has('accommodation_provided'),
    advocateNamed: receipts.some((row) => row.party_role === 'advocate'),
    advocatePresent: has('participant_present', 'advocate'),
    safeguardingEscalated: escalated !== null,
    safeguardingResponded: responded !== null,
  };
}

/**
 * FR-017: refuse a hearing finalization or a sanction whose case has a
 * protected right in play that local custom bypasses or the action skips, and
 * any imposed restorative outcome. Throws before any write.
 */
export async function assertConductRightsGovern(
  prisma: RightsPrisma,
  tenantId: string,
  action: {
    incidentId: string;
    hearingId: string | null;
    outcomes: readonly (string | null | undefined)[];
  },
  now: Date = new Date(),
): Promise<void> {
  runRightsGate(() => assertNoImposedRestorative(action.outcomes));
  const facts = await loadConductRightsFacts(
    prisma,
    tenantId,
    action.incidentId,
    action.hearingId,
    now,
  );
  runRightsGate(() => assertRightsFactsGovern(facts));
}
