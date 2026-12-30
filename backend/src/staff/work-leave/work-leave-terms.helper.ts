import { WORK_LEAVE_CAPABILITIES as CAP } from '../../common/capabilities/work-and-leave.capabilities';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  checkEffectiveAfter,
  checkExpectedVersion,
  rangesOverlap,
} from '../../common/graph-work-and-leave-policy-helper';
import {
  assertSameDigest,
  auditRefusal,
  dateOnlyString,
  findSelfStaff,
  findStaffInScope,
  isUniqueViolation,
  notFound,
  pageSize,
  refuse,
  requestDigest,
  requireGrant,
  toDateOnly,
  type WorkLeaveActor,
  type WorkLeaveDeps,
} from './work-leave-access.helper';
import type {
  WorkLeaveChangeTermsDto,
  WorkLeaveNoticeAcknowledgementDto,
  WorkLeaveRecordRelationshipDto,
  WorkLeaveVersionPageQueryDto,
} from './dto/work-leave-terms.dto';

/**
 * FR-001 / FR-002 / US-43.1: employment relationships and effective-dated term
 * versions. Terms are never overwritten: every change appends version n+1 on a
 * compare-and-swap of the base version, names the authorizing actor, reason and
 * prior version, and binds notice/acceptance to that exact version. Recording a
 * relationship writes no grant, role or session: hiring or employment status
 * never creates system access (BP-GRANT-REVOKE-001 is a separate transition).
 */

export async function recordRelationship(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  staffId: string,
  body: WorkLeaveRecordRelationshipDto,
) {
  const scope = await requireGrant(deps, actor, CAP.RELATIONSHIP_RECORD);
  const staff = await findStaffInScope(
    deps.prisma,
    actor.tenantId,
    staffId,
    scope,
  );
  const digest = requestDigest({ staffId, ...body });
  const prior = await deps.prisma.employment_relationships.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: body.intent_id },
  });
  if (prior) {
    assertSameDigest(prior.request_digest, digest);
    return prior;
  }
  if (body.ends_on && body.ends_on < body.starts_on) {
    return refuse(
      deps,
      actor,
      'employment.relationship',
      ErrorCode.WORK_LEAVE_EFFECTIVE_OVERLAP,
    );
  }
  const existing = await deps.prisma.employment_relationships.findMany({
    where: {
      tenant_id: actor.tenantId,
      organization_id: staff.organization_id,
      staff_id: staff.id,
    },
    select: { starts_on: true, ends_on: true },
    take: 100,
  });
  const candidate = {
    starts_on: body.starts_on,
    ends_on: body.ends_on ?? null,
  };
  const overlaps = existing.some((r) =>
    rangesOverlap(
      {
        starts_on: dateOnlyString(r.starts_on),
        ends_on: r.ends_on ? dateOnlyString(r.ends_on) : null,
      },
      candidate,
    ),
  );
  if (overlaps) {
    return refuse(
      deps,
      actor,
      'employment.relationship',
      ErrorCode.WORK_LEAVE_EFFECTIVE_OVERLAP,
    );
  }
  return deps.prisma.$transaction(async (tx) => {
    const row = await tx.employment_relationships.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: staff.organization_id,
        staff_id: staff.id,
        contract_evidence_kind: body.contract_evidence_kind,
        contract_evidence_ref: body.contract_evidence_ref,
        starts_on: toDateOnly(body.starts_on),
        ends_on: body.ends_on ? toDateOnly(body.ends_on) : null,
        intent_id: body.intent_id,
        request_digest: digest,
        recorded_by: actor.actorUserId,
      },
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.actorUserId,
        action: 'CREATE',
        resourceType: 'employment.relationship.recorded',
        resourceId: row.id,
        schoolId: staff.organization_id,
      },
      { tx },
    );
    return row;
  });
}

export async function changeTerms(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  staffId: string,
  body: WorkLeaveChangeTermsDto,
) {
  const scope = await requireGrant(deps, actor, CAP.TERMS_CHANGE);
  const staff = await findStaffInScope(
    deps.prisma,
    actor.tenantId,
    staffId,
    scope,
  );
  const digest = requestDigest({ staffId, ...body });
  const prior = await deps.prisma.employment_term_versions.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: body.intent_id },
  });
  if (prior) {
    assertSameDigest(prior.request_digest, digest);
    return projectTerms(prior);
  }
  if (
    !body.schedule_ref &&
    !body.location_ref &&
    !body.compensation_ref &&
    !body.benefits_ref
  ) {
    return refuse(
      deps,
      actor,
      'employment.terms',
      ErrorCode.WORK_LEAVE_DECISION_INVALID,
    );
  }
  const employment = await deps.prisma.employment_relationships.findFirst({
    where: {
      id: body.employment_id,
      tenant_id: actor.tenantId,
      organization_id: staff.organization_id,
      staff_id: staff.id,
    },
    select: { id: true, starts_on: true, ends_on: true },
  });
  if (!employment) throw notFound();
  const latest = await deps.prisma.employment_term_versions.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: staff.organization_id,
      employment_id: employment.id,
    },
    orderBy: { version: 'desc' },
    select: { id: true, version: true, effective_from: true },
  });
  const current = latest?.version ?? 0;
  if (!checkExpectedVersion(current, body.expected_version).ok) {
    await auditRefusal(
      deps,
      actor,
      'employment.terms',
      ErrorCode.WORK_LEAVE_VERSION_STALE,
    );
    throw new DomainException(
      ErrorCode.WORK_LEAVE_VERSION_STALE,
      'Terms changed since this edit was based',
      {
        current_version: current,
        expected_version: body.expected_version,
      },
    );
  }
  const inRange =
    body.effective_from >= dateOnlyString(employment.starts_on) &&
    (!employment.ends_on ||
      body.effective_from <= dateOnlyString(employment.ends_on));
  const after = checkEffectiveAfter(
    latest ? dateOnlyString(latest.effective_from) : null,
    body.effective_from,
  );
  if (!inRange || !after.ok) {
    // Signal `conflicting effective terms` (opaque: operation + code only).
    return refuse(
      deps,
      actor,
      'employment.terms.conflicting_effective_terms',
      ErrorCode.WORK_LEAVE_EFFECTIVE_OVERLAP,
    );
  }
  if (body.corrects_version_id) {
    const target = await deps.prisma.employment_term_versions.findFirst({
      where: {
        id: body.corrects_version_id,
        tenant_id: actor.tenantId,
        employment_id: employment.id,
      },
      select: { id: true },
    });
    if (!target) throw notFound();
  }
  try {
    const row = await deps.prisma.$transaction(async (tx) => {
      const created = await tx.employment_term_versions.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: staff.organization_id,
          employment_id: employment.id,
          staff_id: staff.id,
          version: current + 1,
          effective_from: toDateOnly(body.effective_from),
          schedule_ref: body.schedule_ref ?? null,
          location_ref: body.location_ref ?? null,
          compensation_ref: body.compensation_ref ?? null,
          benefits_ref: body.benefits_ref ?? null,
          reason: body.reason,
          prior_version_id: latest?.id ?? null,
          corrects_version_id: body.corrects_version_id ?? null,
          notice_requirement: body.notice_requirement,
          authorized_by: actor.actorUserId,
          intent_id: body.intent_id,
          request_digest: digest,
        },
      });
      await deps.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorUserId,
          action: 'CREATE',
          resourceType: 'employment.terms.versioned',
          resourceId: created.id,
          schoolId: staff.organization_id,
        },
        { tx },
      );
      return created;
    });
    return projectTerms(row);
  } catch (error) {
    // A concurrent writer took version n+1 first: the loser is stale.
    if (isUniqueViolation(error)) {
      await auditRefusal(
        deps,
        actor,
        'employment.terms',
        ErrorCode.WORK_LEAVE_VERSION_STALE,
      );
      throw new DomainException(
        ErrorCode.WORK_LEAVE_VERSION_STALE,
        'Terms changed since this edit was based',
        {
          expected_version: body.expected_version,
        },
      );
    }
    throw error;
  }
}

export function projectTerms(row: {
  id: string;
  version: number;
  prior_version_id: string | null;
  corrects_version_id: string | null;
  notice_requirement: string;
  effective_from: Date;
}) {
  return {
    id: row.id,
    version: row.version,
    effective_from: dateOnlyString(row.effective_from),
    prior_version_id: row.prior_version_id,
    corrects_version_id: row.corrects_version_id,
    notice_requirement: row.notice_requirement,
  };
}

/** Prior versions stay readable history (keyset by version, <= 100). */
export async function listTerms(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  staffId: string,
  query: WorkLeaveVersionPageQueryDto,
) {
  const scope = await requireGrant(deps, actor, CAP.TERMS_READ);
  const staff = await findStaffInScope(
    deps.prisma,
    actor.tenantId,
    staffId,
    scope,
  );
  const rows = await deps.prisma.employment_term_versions.findMany({
    where: {
      tenant_id: actor.tenantId,
      organization_id: staff.organization_id,
      staff_id: staff.id,
      ...(query.before_version
        ? { version: { lt: query.before_version } }
        : {}),
    },
    orderBy: { version: 'desc' },
    take: pageSize(query.limit),
  });
  return { items: rows.map(projectTerms) };
}

/** FR-001: the employee (self) or a TERMS_NOTICE holder binds notice to a version. */
export async function acknowledgeNotice(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  staffId: string,
  version: number,
  body: WorkLeaveNoticeAcknowledgementDto,
) {
  const self = await findSelfStaff(deps.prisma, actor).catch(() => null);
  const staff =
    self && self.id === staffId
      ? self
      : await findStaffInScope(
          deps.prisma,
          actor.tenantId,
          staffId,
          await requireGrant(deps, actor, CAP.TERMS_NOTICE),
        );
  const term = await deps.prisma.employment_term_versions.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: staff.organization_id,
      staff_id: staff.id,
      version,
    },
    select: { id: true, notice_requirement: true },
  });
  if (!term) throw notFound();
  const expected =
    term.notice_requirement === 'ACCEPTANCE' ? 'ACCEPTED' : 'ACKNOWLEDGED';
  if (term.notice_requirement === 'NONE' || body.kind !== expected) {
    return refuse(
      deps,
      actor,
      'employment.notice',
      ErrorCode.WORK_LEAVE_DECISION_INVALID,
    );
  }
  const existing = await deps.prisma.employment_term_notices.findFirst({
    where: {
      tenant_id: actor.tenantId,
      term_version_id: term.id,
      kind: body.kind,
    },
  });
  if (existing) return existing;
  return deps.prisma.$transaction(async (tx) => {
    const row = await tx.employment_term_notices.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: staff.organization_id,
        term_version_id: term.id,
        staff_id: staff.id,
        kind: body.kind,
        recorded_by: actor.actorUserId,
        intent_id: body.intent_id,
      },
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.actorUserId,
        action: 'CREATE',
        resourceType: 'employment.notice.acknowledged',
        resourceId: row.id,
        schoolId: staff.organization_id,
      },
      { tx },
    );
    return row;
  });
}
