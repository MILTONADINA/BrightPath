import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  evaluateRegistrationPredicates,
  type RegistrationLoadRule,
  type RegistrationSnapshot,
} from '../academic/tertiary-registration.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { decidePrerequisites } from './university-prerequisite-evaluation.helper';
import {
  checkOfferingScope,
  registrationScopeError,
} from './university-registration-commit.helper';
import {
  loadRegistrationSources,
  loadSubmitRows,
  type RegistrationSources,
} from './university-registration-sources.helper';
import { membershipVersion } from './university-registration-transition.helper';
import {
  resolveRegistrationWindow,
  type RegistrationWindow,
} from './university-registration-period-window.helper';
import {
  resolveAccommodations,
  type RegistrationAccommodationClaim,
} from './university-registration-accommodation.helper';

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
    /** The resolved accommodation predicate; omitted means no claim, so none is required. */
    accommodation?: RegistrationSnapshot['accommodation'];
  },
): Promise<RegistrationSnapshot> {
  const rule = sources.rules.get(offering.code);
  const decisions = rule
    ? await decidePrerequisites(
        tx,
        leaf,
        studentId,
        {
          courseKey: rule.code,
          prerequisites: rule.prerequisites,
          version: rule.version,
        },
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
    // No claim: nothing is required, so nothing can be stale (FR-004).
    accommodation: facts.accommodation ?? { required: false, valid: true },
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

/** The learner term a registration is evaluated or submitted for. */
export interface RegistrationTerm {
  student_id: string;
  academic_year_id: string;
  semester: number;
  offering_ids: string[];
  accommodations?: RegistrationAccommodationClaim[];
}

/** One consistent read of every predicate source and the per-offering snapshots. */
export interface PreparedRegistration {
  leaf: Leaf;
  sources: RegistrationSources;
  membership: number;
  live: RegistrationSnapshot['versions'];
  window: RegistrationWindow;
  offerings: Array<{ id: string; max_enrollment: number | null }>;
  snapshots: Array<{ offeringId: string; snapshot: RegistrationSnapshot }>;
}

/**
 * FR-003 / FR-004 / BP-BLUEPRINT-0505-001: the single explicitly scoped snapshot
 * that both evaluate and submit decide from, read inside the caller's
 * transaction and creating nothing. Learner (tenant), offerings (tenant, term,
 * caller school scope, one leaf), then every source under the tenant AND leaf
 * school: policy and load kinds, rule versions, achievements, slots, held seats,
 * membership version, the effective period window and the accommodation claims.
 * `validated` is the version set the caller validated against; evaluate passes
 * none and the live versions are used.
 */
export async function prepareRegistration(
  tx: Prisma.TransactionClient,
  context: UniversityAuthorizationContext,
  term: RegistrationTerm,
  options: { now: Date; validated?: RegistrationSnapshot['versions'] },
): Promise<PreparedRegistration> {
  const tenantId = context.tenantId;
  const requested = [...term.offering_ids].sort();
  const { student, semester, offerings } = await loadSubmitRows(
    tx,
    tenantId,
    term,
    requested,
  );
  if (!student) {
    throw new NotFoundException({
      code: 'STUDENT_NOT_FOUND',
      message: 'Learner not found',
    });
  }
  const scope = checkOfferingScope(
    offerings,
    requested.length,
    context.organizationScope,
  );
  if (!scope.ok) throw registrationScopeError(scope.refusal);
  const leaf = { tenant_id: tenantId, organization_id: scope.organizationId };
  const sources = await loadRegistrationSources(
    tx,
    leaf,
    term.student_id,
    { academic_year_id: term.academic_year_id, semester: term.semester },
    offerings,
    options.now,
  );
  if (sources.loadLimits === null) {
    throw new UnprocessableEntityException({
      code: 'REGISTRATION_POLICY_UNCONFIGURED',
      message: 'No registration policy version is configured for this school',
    });
  }
  const membership = await membershipVersion(
    tx,
    tenantId,
    term.student_id,
    term.academic_year_id,
    term.semester,
  );
  const live = liveVersions(sources, membership);
  const window = await resolveRegistrationWindow(tx, {
    tenantId,
    organizationId: scope.organizationId,
    offeringIds: requested,
    semester,
    phase: 'registration',
    now: options.now,
  });
  const accommodations = await resolveAccommodations(tx, leaf, {
    studentId: term.student_id,
    offeringIds: requested,
    claims: term.accommodations,
    policy: {
      version: sources.policyVersion ?? null,
      authority: sources.accommodationAuthority ?? null,
    },
    now: options.now,
  });
  const authorityOk =
    student.organization_id === scope.organizationId &&
    scopeCoversOrganization(context.organizationScope, student.organization_id);
  const heldIds = new Set(sources.held.map((h) => h.offeringId));
  const snapshots: PreparedRegistration['snapshots'] = [];
  for (const offering of sources.requested) {
    snapshots.push({
      offeringId: offering.offeringId,
      snapshot: await snapshotOf(tx, leaf, term.student_id, sources, offering, {
        authorityOk,
        membershipOk: student.current_status === 'active',
        windowOpen: window.open,
        alreadyHeld: heldIds.has(offering.offeringId),
        validated: options.validated ?? live,
        accommodation: accommodations.get(offering.offeringId),
      }),
    });
  }
  return { leaf, sources, membership, live, window, offerings, snapshots };
}
