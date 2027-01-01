import { UnprocessableEntityException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { evaluateRegistrationPredicates } from '../academic/tertiary-registration.helper';
import type { WiredTransitionKind } from './university-registration-transition-write.helper';
import {
  loadRegistrationSources,
  type RegistrationSources,
} from './university-registration-sources.helper';
import {
  liveVersions,
  registrationRefusal,
  snapshotOf,
} from './university-registration-snapshot.helper';
import {
  OFFERING_UNIVERSITY_COURSE,
  offeringCourse,
} from '../common/offering-course.helper';

/**
 * FR-009..FR-014 / US-88.6 / BP-BLUEPRINT-0508-001: every transition
 * revalidates capacity, load, prerequisite and timetable consequences under the
 * effective-dated window. Capacity, stale base and window are decided by the
 * pure transition rules; this helper re-evaluates, inside the same Serializable
 * transaction and before any write, the predicates of the offering the learner
 * would hold once the transition applies:
 *
 *   add            -> offering_id
 *   swap / correct -> target_offering_id, counted with the source seat released
 *   drop / withdraw -> no offering is gained: no prerequisite or timetable check,
 *                      but authority is checked and the load is recomputed
 *
 * It only calls the read-only exports of the sources and snapshot helpers and
 * refuses with their typed per-predicate refusal. Every query carries the
 * tenant AND the school (organization) predicate.
 */

type Leaf = { tenant_id: string; organization_id: string };

/** Load per declared load kind, before and after the transition applies. */
export interface TransitionLoadConsequence {
  kind: string;
  /** The policy bound for this kind; null when the policy declares none. */
  limit: number | null;
  before: number;
  after: number;
  /** False when a course involved has no declared unit for this kind. */
  decided: boolean;
}

export interface TransitionChecksResult {
  /** The offering held after the transition, or null for drop and withdraw. */
  heldOfferingId: string | null;
  /** The registration policy bound read for the load; null when no policy is configured. */
  loadPolicyConfigured: boolean;
  load: TransitionLoadConsequence[];
}

const HOLDING_KINDS: readonly WiredTransitionKind[] = [
  'add',
  'swap',
  'correct',
];

/** The offering the learner would newly hold after the transition. */
export function offeringGainedBy(
  kind: WiredTransitionKind,
  offeringId: string,
  targetOfferingId: string | null,
): string | null {
  if (kind === 'add') return offeringId;
  if (kind === 'swap' || kind === 'correct') return targetOfferingId;
  return null;
}

/** The held seat the transition releases (null for add). */
export function offeringReleasedBy(
  kind: WiredTransitionKind,
  offeringId: string,
): string | null {
  return kind === 'add' ? null : offeringId;
}

/**
 * Sources as they stand after the released seat is let go: a swap or correct
 * counts load, co-requisites and slot collisions without the seat it gives up.
 */
export function withSeatReleased(
  sources: RegistrationSources,
  releasedOfferingId: string | null,
): RegistrationSources {
  if (!releasedOfferingId) return sources;
  return {
    ...sources,
    held: sources.held.filter((h) => h.offeringId !== releasedOfferingId),
  };
}

/** Load before and after, per declared kind (pure). */
export function loadConsequenceOf(
  sources: RegistrationSources,
  released: string | null,
  gained: string | null,
  gainedCode: string | null,
): TransitionLoadConsequence[] {
  const limits = sources.loadLimits ?? {};
  const codeOf = new Map(sources.held.map((h) => [h.offeringId, h.code]));
  return Object.entries(limits).map(([kind, limit]) => {
    let decided = true;
    const unit = (code: string | undefined): number => {
      const value = code ? sources.rules.get(code)?.loadUnits[kind] : undefined;
      if (value === undefined) {
        decided = false;
        return 0;
      }
      return value;
    };
    const before = sources.held.reduce((s, h) => s + unit(h.code), 0);
    const releasedUnits =
      released && codeOf.has(released) ? unit(codeOf.get(released)) : 0;
    const gainedUnits =
      gained && gainedCode && !codeOf.has(gained) ? unit(gainedCode) : 0;
    return {
      kind,
      limit: Number.isFinite(limit) ? limit : null,
      before,
      after: before - releasedUnits + gainedUnits,
      decided,
    };
  });
}

function policyUnconfigured(): UnprocessableEntityException {
  return new UnprocessableEntityException({
    code: 'REGISTRATION_POLICY_UNCONFIGURED',
    message: 'No registration policy version is configured for this school',
  });
}

/**
 * Revalidates the consequences of one transition and refuses before any write.
 * Returns the load consequence the caller reports and audits.
 */
export async function revalidateTransitionConsequences(
  tx: Prisma.TransactionClient,
  input: {
    tenantId: string;
    organizationId: string;
    kind: WiredTransitionKind;
    studentId: string;
    academicYearId: string;
    semester: number;
    offeringId: string;
    targetOfferingId: string | null;
    /** The window decision already made (plain or late override). */
    windowOpen: boolean;
    membershipVersion: number;
    now: Date;
  },
): Promise<TransitionChecksResult> {
  const leaf: Leaf = {
    tenant_id: input.tenantId,
    organization_id: input.organizationId,
  };
  const term = {
    academic_year_id: input.academicYearId,
    semester: input.semester,
  };
  const gained = offeringGainedBy(
    input.kind,
    input.offeringId,
    input.targetOfferingId,
  );
  const released = offeringReleasedBy(input.kind, input.offeringId);
  const holding = HOLDING_KINDS.includes(input.kind);

  const [student, gainedRows] = await Promise.all([
    tx.students.findFirst({
      where: {
        id: input.studentId,
        tenant_id: input.tenantId,
        organization_id: input.organizationId,
        deleted_at: null,
      },
      select: { current_status: true },
    }),
    gained
      ? tx.course_offerings.findMany({
          where: { ...leaf, ...term, id: gained, is_active: true },
          take: 1,
          select: {
            id: true,
            courses: { select: { course_code: true } },
            university_courses: OFFERING_UNIVERSITY_COURSE,
          },
        })
      : Promise.resolve([]),
  ]);
  const sources = await loadRegistrationSources(
    tx,
    leaf,
    input.studentId,
    term,
    gainedRows.map((o) => ({ ...o, courses: offeringCourse(o) })),
    input.now,
  );
  if (holding && sources.loadLimits === null) throw policyUnconfigured();

  const after = withSeatReleased(sources, released);
  const target = after.requested.find((r) => r.offeringId === gained);
  const subject = target ?? {
    offeringId: input.offeringId,
    code:
      sources.held.find((h) => h.offeringId === input.offeringId)?.code ?? '',
  };
  const snapshot = await snapshotOf(
    tx,
    leaf,
    input.studentId,
    holding
      ? after
      : // Nothing is gained: no prerequisite, co-requisite, slot or load bound applies.
        {
          ...after,
          requested: [],
          rules: new Map(),
          slots: new Map(),
          loadLimits: null,
        },
    subject,
    {
      authorityOk: student !== null,
      // Drop and withdraw only give a seat up: an ended membership never traps a seat.
      membershipOk: !holding || student?.current_status === 'active',
      windowOpen: input.windowOpen,
      alreadyHeld: holding && after.held.some((h) => h.offeringId === gained),
      validated: liveVersions(sources, input.membershipVersion),
    },
  );
  if (holding && !target) {
    // The gained offering left the school or term since the state was read.
    throw registrationRefusal('membership', subject.offeringId, {
      ...snapshot,
      membershipOk: false,
    });
  }
  const failing = evaluateRegistrationPredicates(snapshot);
  if (failing.length > 0) {
    throw registrationRefusal(failing[0], subject.offeringId, snapshot);
  }
  return {
    heldOfferingId: gained,
    loadPolicyConfigured: sources.loadLimits !== null,
    load: loadConsequenceOf(sources, released, gained, target?.code ?? null),
  };
}
