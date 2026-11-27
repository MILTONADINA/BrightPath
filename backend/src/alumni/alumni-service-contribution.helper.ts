import { ErrorCode } from '../common/errors/error-codes';
import {
  contributionIndeterminateAgeSeconds,
  serviceAcceptVerdict,
  serviceCompletionVerdict,
  serviceScheduleVerdict,
} from '../common/graph-alumni-onboarding-events-contribution-policy-helper';
import {
  type AlumniOecActor,
  type AlumniOecDeps,
  domainError,
  enforce,
  notFound,
  replayOrConflict,
} from './alumni-onboarding-events-contribution.helper';

/**
 * Feature 48 FR-007 / US-48.4: an engagement (mentorship or guest-service)
 * offer from feature 44 is accepted by a conflict-checked actor, scheduled by
 * a separate scheduler and counted complete only with independent evidence.
 * A missed or unproved session is retained and stays SCHEDULED (incomplete).
 *
 * Family states are feature 44's: OFFERED -> SCHEDULED -> COMPLETED_EVIDENCED.
 * Acceptance is its own fact (alumni_service_acceptances) while the family
 * stays OFFERED, so "accepted" is distinguishable without a new family state.
 */

async function loadEngagement(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  familyId: string,
) {
  const family = await deps.prisma.alumni_contribution_families.findFirst({
    where: {
      tenant_id: actor.tenantId,
      leaf_organization_id: actor.organizationId,
      id: familyId,
      family: 'engagement',
    },
    select: { id: true, alumni_id: true, state: true },
  });
  if (!family) throw notFound();
  return family;
}

/** O-16-2: the offering alumnus's own bound principal is a conflicted actor. */
async function actorIsOfferingAlumnus(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  alumniId: string,
) {
  const alumnus = await deps.prisma.alumni.findFirst({
    where: { tenant_id: actor.tenantId, id: alumniId },
    select: { student_id: true },
  });
  if (!alumnus) return false;
  const binding = await deps.prisma.alumni_identity_bindings.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      student_id: alumnus.student_id,
      principal_id: actor.userId,
    },
    select: { id: true },
  });
  return !!binding;
}

export async function acceptServiceOffer(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  familyId: string,
  body: { intent_id: string },
) {
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  const prior = await deps.prisma.alumni_service_acceptances.findFirst({
    where: { ...scope, intent_id: body.intent_id },
  });
  const replay = replayOrConflict(
    prior,
    (row) =>
      row.contribution_family_id === familyId &&
      row.accepted_by === actor.userId,
  );
  if (replay) return { id: replay.id, state: 'ACCEPTED' };
  const family = await loadEngagement(deps, actor, familyId);
  const existing = await deps.prisma.alumni_service_acceptances.findFirst({
    where: { ...scope, contribution_family_id: familyId },
  });
  await enforce(
    deps,
    actor,
    'contribution.accept',
    serviceAcceptVerdict({
      actorCapabilities: actor.capabilities,
      actorIsOfferingAlumnus: await actorIsOfferingAlumnus(
        deps,
        actor,
        family.alumni_id,
      ),
      familyState: family.state,
      // Feature 44 offers carry no version yet; acceptance is CAS on state.
      offerVersion: 1,
      expectedOfferVersion: 1,
      alreadyAccepted: !!existing,
    }),
  );
  return deps.prisma.$transaction(async (tx) => {
    const row = await tx.alumni_service_acceptances.create({
      data: {
        ...scope,
        contribution_family_id: familyId,
        offer_version: 1,
        accepted_by: actor.userId,
        intent_id: body.intent_id,
      },
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'CREATE',
        resourceType: 'alumni.contribution.accepted',
        resourceId: row.id,
        schoolId: actor.organizationId,
      },
      { tx },
    );
    return { id: row.id, state: 'ACCEPTED' };
  });
}

export async function scheduleServiceOffer(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  familyId: string,
  body: { intent_id: string; scheduled_at: string },
) {
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  const prior = await deps.prisma.alumni_service_schedules.findFirst({
    where: { ...scope, intent_id: body.intent_id },
  });
  const replay = replayOrConflict(
    prior,
    (row) =>
      row.contribution_family_id === familyId &&
      row.scheduled_at.toISOString() ===
        new Date(body.scheduled_at).toISOString(),
  );
  if (replay) return { id: replay.id, state: 'SCHEDULED' };
  const family = await loadEngagement(deps, actor, familyId);
  const acceptance = await deps.prisma.alumni_service_acceptances.findFirst({
    where: { ...scope, contribution_family_id: familyId },
  });
  await enforce(
    deps,
    actor,
    'contribution.schedule',
    serviceScheduleVerdict({
      actorCapabilities: actor.capabilities,
      hasAcceptance: !!acceptance,
      familyState: family.state,
    }),
  );
  return deps.prisma.$transaction(async (tx) => {
    const moved = await tx.alumni_contribution_families.updateMany({
      where: {
        tenant_id: actor.tenantId,
        leaf_organization_id: actor.organizationId,
        id: familyId,
        state: 'OFFERED',
      },
      data: { state: 'SCHEDULED', updated_at: new Date() },
    });
    if (moved.count !== 1) throw domainError(ErrorCode.ALUMNI_VERSION_STALE);
    const row = await tx.alumni_service_schedules.create({
      data: {
        ...scope,
        contribution_family_id: familyId,
        acceptance_id: acceptance!.id,
        scheduled_at: new Date(body.scheduled_at),
        scheduled_by: actor.userId,
        intent_id: body.intent_id,
      },
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'CREATE',
        resourceType: 'alumni.contribution.scheduled',
        resourceId: row.id,
        schoolId: actor.organizationId,
      },
      { tx },
    );
    return { id: row.id, state: 'SCHEDULED' };
  });
}

export async function completeServiceOffer(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  familyId: string,
  body: {
    intent_id: string;
    evidence_ref: string;
    outcome: 'PERFORMED' | 'MISSED' | 'UNPROVED';
  },
  now: Date = new Date(),
) {
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  const prior = await deps.prisma.alumni_service_completion_evidence.findFirst({
    where: { ...scope, intent_id: body.intent_id },
  });
  const replay = replayOrConflict(
    prior,
    (row) =>
      row.contribution_family_id === familyId &&
      row.evidence_ref === body.evidence_ref &&
      row.outcome === body.outcome,
  );
  if (replay)
    return {
      id: replay.id,
      state:
        replay.outcome === 'PERFORMED' ? 'COMPLETED_EVIDENCED' : 'SCHEDULED',
      indeterminate_age_seconds: null,
    };
  const family = await loadEngagement(deps, actor, familyId);
  const schedule = await deps.prisma.alumni_service_schedules.findFirst({
    where: { ...scope, contribution_family_id: familyId },
  });
  const verdict = serviceCompletionVerdict({
    actorCapabilities: actor.capabilities,
    actorIsOfferingAlumnus: await actorIsOfferingAlumnus(
      deps,
      actor,
      family.alumni_id,
    ),
    familyState: schedule ? family.state : 'OFFERED',
    outcome: body.outcome,
    evidenceRef: body.evidence_ref,
  });
  await enforce(deps, actor, 'contribution.complete', verdict);
  const nextState = verdict.ok ? verdict.value.nextState : 'SCHEDULED';
  return deps.prisma.$transaction(async (tx) => {
    const row = await tx.alumni_service_completion_evidence.create({
      data: {
        ...scope,
        contribution_family_id: familyId,
        schedule_id: schedule!.id,
        evidence_ref: body.evidence_ref,
        outcome: body.outcome,
        verified_by: actor.userId,
        intent_id: body.intent_id,
      },
    });
    if (nextState === 'COMPLETED_EVIDENCED') {
      const moved = await tx.alumni_contribution_families.updateMany({
        where: {
          tenant_id: actor.tenantId,
          leaf_organization_id: actor.organizationId,
          id: familyId,
          state: 'SCHEDULED',
        },
        data: { state: 'COMPLETED_EVIDENCED', updated_at: now },
      });
      if (moved.count !== 1) throw domainError(ErrorCode.ALUMNI_VERSION_STALE);
    }
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'CREATE',
        resourceType: 'alumni.contribution.evidenced',
        resourceId: row.id,
        schoolId: actor.organizationId,
        changes: { outcome: body.outcome },
      },
      { tx },
    );
    return {
      id: row.id,
      state: nextState,
      // Signal contribution_indeterminate_age for an incomplete service.
      indeterminate_age_seconds: contributionIndeterminateAgeSeconds(
        nextState,
        schedule!.scheduled_at,
        now,
      ),
    };
  });
}
