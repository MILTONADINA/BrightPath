import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  evaluateRegistrationPredicates,
  type RegistrationLoadRule,
  type RegistrationSnapshot,
} from '../academic/tertiary-registration.helper';
import { decidePrerequisites } from './university-prerequisite-evaluation.helper';
import type { RegistrationSources } from './university-registration-sources.helper';

type Leaf = { tenant_id: string; organization_id: string };

/** Live versions of the four things a registration validates against. */
export function liveVersions(
  sources: RegistrationSources,
  membership: number,
): RegistrationSnapshot['versions'] {
  return {
    catalogue: sources.catalogueLive,
    achievement: sources.achievementCount,
    timetable: sources.timetableCount,
    membership,
  };
}

/** One bound per declared load kind; a requested course with no unit for a declared kind leaves the bound undecided. */
export function loadRules(
  sources: RegistrationSources,
): RegistrationLoadRule[] {
  const limits = sources.loadLimits ?? {};
  return Object.entries(limits).map(([kind, limit]) => {
    const unitOf = (code: string): number | undefined =>
      sources.rules.get(code)?.loadUnits[kind];
    const requestedUnits = sources.requested.map((o) => unitOf(o.code));
    return {
      kind,
      limit: requestedUnits.some((u) => u === undefined) ? undefined : limit,
      requested: requestedUnits.reduce<number>((s, u) => s + (u ?? 0), 0),
      current: sources.held.reduce((s, o) => s + (unitOf(o.code) ?? 0), 0),
    };
  });
}

function collides(sources: RegistrationSources, offeringId: string): boolean {
  const mine = sources.slots.get(offeringId);
  if (!mine) return false;
  return [...sources.requested, ...sources.held].some((o) => {
    const other = sources.slots.get(o.offeringId);
    return (
      o.offeringId !== offeringId &&
      other !== undefined &&
      mine.start < other.end &&
      other.start < mine.end
    );
  });
}

/**
 * The predicate snapshot of one requested offering. Prerequisites come from the
 * explainable FR-006 decision over the course's latest immutable rule version;
 * co-requisites are met by a concurrent or already-passed course; the declared load
 * kinds and the published-slot collision follow the same rows the commit then writes.
 */
export async function snapshotOf(
  tx: Prisma.TransactionClient,
  leaf: Leaf,
  studentId: string,
  sources: RegistrationSources,
  offering: { offeringId: string; code: string },
  facts: {
    authorityOk: boolean;
    membershipOk: boolean;
    windowOpen: boolean;
    alreadyHeld: boolean;
    validated: RegistrationSnapshot['versions'];
  },
): Promise<RegistrationSnapshot> {
  const rule = sources.rules.get(offering.code);
  const decisions = rule
    ? await decidePrerequisites(
        tx,
        leaf,
        studentId,
        { prerequisites: rule.prerequisites, version: rule.version },
        // Decided on the live catalogue; a changed catalogue is the explicit version conflict.
        { client: sources.catalogueLive, live: sources.catalogueLive },
      )
    : [];
  const concurrent = new Set(
    [...sources.requested, ...sources.held].map((o) => o.code),
  );
  return {
    versions: facts.validated,
    authorityOk: facts.authorityOk,
    membershipOk: facts.membershipOk,
    windowOpen: facts.windowOpen,
    prerequisitesMet: decisions.every(
      (d) => d.outcome === 'met' || d.outcome === 'waived',
    ),
    corequisitesMet: (rule?.corequisites ?? []).every(
      (c) => concurrent.has(c) || sources.passedCodes.has(c),
    ),
    repeatAllowed: !facts.alreadyHeld,
    loads: loadRules(sources),
    // No accommodation claim is modelled: nothing is required, so nothing can be stale.
    accommodation: { required: false, valid: true },
    // A collision between published slots is never self-authorised.
    timetableCollision: {
      present: collides(sources, offering.offeringId),
      authorised: false,
    },
  };
}

/** The coded error for one refused offering: an explicit conflict for version/capacity, every failing predicate otherwise. */
export function registrationRefusal(
  reason: string,
  offeringId: string,
  snapshot: RegistrationSnapshot,
): Error {
  if (reason === 'version_changed') {
    return new ConflictException({
      code: 'REGISTRATION_VERSION_CHANGED',
      message:
        'The catalogue, achievement, timetable or membership version changed since validation',
      offering_id: offeringId,
    });
  }
  if (reason === 'capacity_full') {
    return new ConflictException({
      code: 'REGISTRATION_CAPACITY_FULL',
      message: 'A requested course has no free seat; nothing was reserved',
      offering_id: offeringId,
    });
  }
  return new UnprocessableEntityException({
    code: 'REGISTRATION_PREDICATE_REFUSED',
    message: 'A registration predicate refused before reservation',
    offering_id: offeringId,
    predicates: evaluateRegistrationPredicates(snapshot),
  });
}
