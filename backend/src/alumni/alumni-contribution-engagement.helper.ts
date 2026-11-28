import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import {
  refusalAudit,
  verifyRelationship,
} from '../common/graph-alumni-contribution-model-policy-helper';
import { canTransition } from './alumni-contribution-model-rules.helper';
import { requireAlumniScope } from './alumni-organization-scope.helper';
import type { ContributionModelPorts } from './alumni-contribution-model.helper';
import {
  acceptInKindOffer,
  UNCONFIGURED_ACCEPTANCE_PORTS,
  type AcceptancePorts,
} from './alumni-contribution-acceptance.helper';
import { completeInKindCustody } from './alumni-contribution-custody.helper';
import { AcceptContributionDto } from './dto/alumni-contribution-model.dto';
import { CompleteInKindDto } from './dto/alumni-contribution-custody.dto';
import {
  AlumniContributionEngagementCompleteDto,
  AlumniContributionEngagementScheduleDto,
  type AlumniContributionAcceptRequestDto,
  type AlumniContributionCompleteRequestDto,
} from './dto/alumni-contribution-engagement.dto';
import {
  transitionRequestDigest,
  writeEngagementCompletion,
  writeEngagementSchedule,
} from './alumni-contribution-engagement-write.helper';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL - engagement lifecycle (FR-001, FR-003,
 * FR-007, US-44.1) and family dispatch for accept/complete.
 *
 * Engagement: OFFERED -> SCHEDULED (offer acceptance) -> COMPLETED_EVIDENCED.
 * Every transition re-binds tenant, leaf school and the CURRENT relationship
 * version, re-verifies the mentorship/guest-service aggregate through a port
 * owned by another feature, and writes nothing on refusal. Refusals are
 * audited by code only. The offer instant is never used as the accepted or
 * completed time: each transition records its own instant from the server
 * clock in the school calendar.
 */

/** Provisional named write throttle (API Requirements; 20 per minute). */
export const ALUMNI_CONTRIBUTION_WRITE_THROTTLE = {
  long: { limit: 20, ttl: 60_000 },
};

export interface EngagementAggregateFacts {
  alumnus_id: string;
  kind: 'MENTORSHIP' | 'GUEST_SERVICE';
  status: 'verified' | 'withdrawn';
}

export interface EngagementPorts extends Pick<
  ContributionModelPorts,
  'relationshipFacts' | 'schoolCalendar'
> {
  /** Mentorship / guest-service aggregate owned by another feature; null = unverified. */
  engagementAggregate(
    tenantId: string,
    organizationId: string,
    aggregateId: string,
  ): Promise<EngagementAggregateFacts | null>;
}

/** Deny by default: no aggregate, relationship or calendar provider in this build. */
export const UNCONFIGURED_ENGAGEMENT_PORTS: EngagementPorts = {
  engagementAggregate: () => Promise.resolve(null),
  relationshipFacts: () => Promise.resolve(null),
  schoolCalendar: () => Promise.resolve(null),
};

export interface ContributionRouteContext {
  tenantId: string;
  actorUserId: string | null;
  scope: ActorOrganizationScope | undefined;
}

export interface DispatchDeps {
  prisma: PrismaService;
  audit: AuditService;
  engagementPorts?: EngagementPorts;
  acceptancePorts?: AcceptancePorts;
}

/** Same identity resolution as RolesGuard: `sub` (JWT) or the `userId` alias. */
export function contributionRouteContext(
  req: RoleScopedRequest,
): ContributionRouteContext {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    actorUserId: req.user?.sub ?? req.user?.userId ?? null,
    scope: req.organizationScope,
  };
}

async function refuse(
  deps: DispatchDeps,
  ctx: ContributionRouteContext,
  operation: string,
  code: string,
): Promise<void> {
  const fact = refusalAudit(operation, code);
  await deps.audit.logAwait(
    {
      tenantId: ctx.tenantId,
      userId: ctx.actorUserId,
      action: 'UPDATE',
      resourceType: `alumni_contribution_refusal:${fact.code}`,
    },
    { failClosed: true },
  );
}

/** Tenant + leaf scoped load; out of scope or unscoped (legacy) answers 404. */
export async function loadContributionForTransition(
  prisma: PrismaService,
  ctx: ContributionRouteContext,
  familyId: string,
) {
  const scope = requireAlumniScope(ctx.scope);
  const row = await prisma.alumni_contribution_families.findFirst({
    where: {
      id: familyId,
      tenant_id: ctx.tenantId,
      ...(scope.tenantWide
        ? {}
        : { leaf_organization_id: { in: scope.organizationIds } }),
    },
    select: {
      id: true,
      family: true,
      state: true,
      alumni_id: true,
      leaf_organization_id: true,
      engagement_aggregate_id: true,
      scheduled_at: true,
      completion_evidence_ref: true,
    },
  });
  if (!row || !row.leaf_organization_id) {
    throw new NotFoundException('Contribution not found');
  }
  return { ...row, leaf_organization_id: row.leaf_organization_id };
}

type LoadedContribution = Awaited<
  ReturnType<typeof loadContributionForTransition>
>;

const IN_KIND_ONLY_ACCEPT = [] as const;
const ENGAGEMENT_ONLY_ACCEPT = ['scheduled_at'] as const;
const IN_KIND_ONLY_COMPLETE = [
  'evidence_reference',
  'custody_outcome',
] as const;
// relationship_version_id is common to both families: every transition
// re-checks the current relationship version (FR-003).
const ENGAGEMENT_ONLY_COMPLETE = ['completion_evidence_ref'] as const;

async function assertFamilyShape(
  deps: DispatchDeps,
  ctx: ContributionRouteContext,
  operation: string,
  body: object,
  foreignKeys: readonly string[],
): Promise<void> {
  const present = foreignKeys.filter(
    (key) => (body as Record<string, unknown>)[key] !== undefined,
  );
  if (present.length > 0) {
    await refuse(deps, ctx, operation, 'contribution_family_invalid');
    throw new UnprocessableEntityException({
      code: 'contribution_family_invalid',
    });
  }
}

/** Re-validates the body against the exact family DTO (whitelist, no unknown keys). */
export async function validateFamilyBody<T extends object>(
  cls: new () => T,
  body: object,
): Promise<T> {
  const defined = Object.fromEntries(
    Object.entries(body).filter(([, value]) => value !== undefined),
  );
  const instance = plainToInstance(cls, defined);
  const errors = await validate(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  if (errors.length > 0) {
    throw new BadRequestException({
      message: 'Validation failed',
      errors: errors.map((error) => ({
        field: error.property,
        constraints: error.constraints ?? {},
      })),
    });
  }
  return instance;
}

export async function dispatchAccept(
  deps: DispatchDeps,
  ctx: ContributionRouteContext,
  familyId: string,
  body: AlumniContributionAcceptRequestDto,
) {
  const record = await loadContributionForTransition(
    deps.prisma,
    ctx,
    familyId,
  );
  if (record.family === 'in_kind') {
    await assertFamilyShape(
      deps,
      ctx,
      'contribution.accept',
      body,
      ENGAGEMENT_ONLY_ACCEPT,
    );
    const dto = await validateFamilyBody(AcceptContributionDto, body);
    return acceptInKindOffer(
      {
        prisma: deps.prisma,
        audit: deps.audit,
        ports: deps.acceptancePorts ?? UNCONFIGURED_ACCEPTANCE_PORTS,
      },
      ctx,
      familyId,
      dto,
    );
  }
  if (record.family === 'engagement') {
    await assertFamilyShape(
      deps,
      ctx,
      'contribution.accept',
      body,
      IN_KIND_ONLY_ACCEPT,
    );
    const dto = await validateFamilyBody(
      AlumniContributionEngagementScheduleDto,
      body,
    );
    return scheduleEngagement(deps, ctx, record, dto);
  }
  // Finance and LEGACY_UNVERIFIED records have no accept transition.
  await refuse(deps, ctx, 'contribution.accept', 'contribution_family_invalid');
  throw new UnprocessableEntityException({
    code: 'contribution_family_invalid',
  });
}

export async function dispatchComplete(
  deps: DispatchDeps,
  ctx: ContributionRouteContext,
  familyId: string,
  body: AlumniContributionCompleteRequestDto,
) {
  const record = await loadContributionForTransition(
    deps.prisma,
    ctx,
    familyId,
  );
  if (record.family === 'in_kind') {
    await assertFamilyShape(
      deps,
      ctx,
      'contribution.complete',
      body,
      ENGAGEMENT_ONLY_COMPLETE,
    );
    const dto = await validateFamilyBody(CompleteInKindDto, body);
    return completeInKindCustody(
      { prisma: deps.prisma, audit: deps.audit, ports: deps.engagementPorts },
      ctx,
      familyId,
      dto,
    );
  }
  if (record.family === 'engagement') {
    await assertFamilyShape(
      deps,
      ctx,
      'contribution.complete',
      body,
      IN_KIND_ONLY_COMPLETE,
    );
    const dto = await validateFamilyBody(
      AlumniContributionEngagementCompleteDto,
      body,
    );
    return completeEngagement(deps, ctx, record, dto);
  }
  await refuse(
    deps,
    ctx,
    'contribution.complete',
    'contribution_family_invalid',
  );
  throw new UnprocessableEntityException({
    code: 'contribution_family_invalid',
  });
}

/**
 * Replay: the same intent on the same record returns the original transition
 * when the effect-defining content matches; different content is a 409.
 */
async function replayTransition(
  deps: DispatchDeps,
  ctx: ContributionRouteContext,
  record: LoadedContribution,
  intentId: string,
  toState: string,
  digest: string,
): Promise<{ version_no: number } | null> {
  const prior = await deps.prisma.alumni_contribution_transitions.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: record.leaf_organization_id,
      contribution_family_id: record.id,
      intent_id: intentId,
    },
    select: { to_state: true, request_digest: true, version_no: true },
  });
  if (!prior) return null;
  if (prior.to_state !== toState || prior.request_digest !== digest) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
  }
  return { version_no: prior.version_no };
}

/** FR-003 binding shared by both engagement transitions; refuses before any write. */
async function bindEngagementTransition(
  deps: DispatchDeps,
  ctx: ContributionRouteContext,
  record: LoadedContribution,
  operation: string,
  fromState: string,
  toState: string,
  relationshipVersionId: string,
) {
  const ports = deps.engagementPorts ?? UNCONFIGURED_ENGAGEMENT_PORTS;
  if (
    !canTransition('engagement', record.state, toState) ||
    record.state !== fromState
  ) {
    await refuse(deps, ctx, operation, 'contribution_state_conflict');
    throw new ConflictException({ code: 'contribution_state_conflict' });
  }
  const relationship = await ports.relationshipFacts(
    ctx.tenantId,
    relationshipVersionId,
  );
  if (!verifyRelationship(relationship, record.alumni_id).ok) {
    await refuse(deps, ctx, operation, 'relationship_stale');
    throw new ConflictException({ code: 'relationship_stale' });
  }
  const aggregate = record.engagement_aggregate_id
    ? await ports.engagementAggregate(
        ctx.tenantId,
        record.leaf_organization_id,
        record.engagement_aggregate_id,
      )
    : null;
  if (
    !aggregate ||
    aggregate.status !== 'verified' ||
    aggregate.alumnus_id !== record.alumni_id
  ) {
    await refuse(deps, ctx, operation, 'engagement_aggregate_unverified');
    throw new ConflictException({ code: 'engagement_aggregate_unverified' });
  }
  if (!ctx.actorUserId) {
    throw new ForbiddenException('An authenticated actor is required');
  }
  const calendar = await ports.schoolCalendar(
    ctx.tenantId,
    record.leaf_organization_id,
  );
  if (!calendar) {
    await refuse(deps, ctx, operation, 'school_calendar_unconfigured');
    throw new ConflictException({ code: 'school_calendar_unconfigured' });
  }
  return { actorUserId: ctx.actorUserId, aggregate, calendar };
}

export function engagementView(
  familyId: string,
  state: 'SCHEDULED' | 'COMPLETED_EVIDENCED',
  versionNo: number,
  scheduledAt: Date | string | null,
  completionEvidenceRef: string | null,
) {
  return {
    id: familyId,
    family: 'engagement' as const,
    state,
    transition_version: versionNo,
    scheduled_at:
      scheduledAt === null ? null : new Date(scheduledAt).toISOString(),
    completion_evidence_ref: completionEvidenceRef,
    settled: false as const,
    custody: false as const,
    monetary_amount: null,
  };
}

export async function scheduleEngagement(
  deps: DispatchDeps,
  ctx: ContributionRouteContext,
  record: LoadedContribution,
  body: AlumniContributionEngagementScheduleDto,
) {
  const scheduledAt = new Date(body.scheduled_at);
  const digest = transitionRequestDigest({
    to_state: 'SCHEDULED',
    relationship_version_id: body.relationship_version_id,
    scheduled_at: scheduledAt.toISOString(),
  });
  const replay = await replayTransition(
    deps,
    ctx,
    record,
    body.intent_id,
    'SCHEDULED',
    digest,
  );
  if (replay) {
    return engagementView(
      record.id,
      'SCHEDULED',
      replay.version_no,
      record.scheduled_at,
      null,
    );
  }
  const bound = await bindEngagementTransition(
    deps,
    ctx,
    record,
    'contribution.accept',
    'OFFERED',
    'SCHEDULED',
    body.relationship_version_id,
  );
  const written = await writeEngagementSchedule(
    { prisma: deps.prisma, audit: deps.audit },
    {
      tenantId: ctx.tenantId,
      organizationId: record.leaf_organization_id,
      familyId: record.id,
      actorUserId: bound.actorUserId,
      intentId: body.intent_id,
      requestDigest: digest,
      expectedVersion: body.expected_version,
      relationshipVersionId: body.relationship_version_id,
      calendar: bound.calendar,
      scheduledAt,
      engagementKind: bound.aggregate.kind,
    },
    new Date(),
  );
  return engagementView(
    record.id,
    'SCHEDULED',
    written.version_no,
    scheduledAt,
    null,
  );
}

export async function completeEngagement(
  deps: DispatchDeps,
  ctx: ContributionRouteContext,
  record: LoadedContribution,
  body: AlumniContributionEngagementCompleteDto,
) {
  const evidence = body.completion_evidence_ref.trim();
  if (evidence.length === 0) {
    throw new BadRequestException({
      message: 'Validation failed',
      errors: [
        {
          field: 'completion_evidence_ref',
          constraints: {
            isNotEmpty: 'completion_evidence_ref should not be empty',
          },
        },
      ],
    });
  }
  const digest = transitionRequestDigest({
    to_state: 'COMPLETED_EVIDENCED',
    relationship_version_id: body.relationship_version_id,
    completion_evidence_ref: evidence,
  });
  const replay = await replayTransition(
    deps,
    ctx,
    record,
    body.intent_id,
    'COMPLETED_EVIDENCED',
    digest,
  );
  if (replay) {
    return engagementView(
      record.id,
      'COMPLETED_EVIDENCED',
      replay.version_no,
      record.scheduled_at,
      record.completion_evidence_ref,
    );
  }
  const bound = await bindEngagementTransition(
    deps,
    ctx,
    record,
    'contribution.complete',
    'SCHEDULED',
    'COMPLETED_EVIDENCED',
    body.relationship_version_id,
  );
  const written = await writeEngagementCompletion(
    { prisma: deps.prisma, audit: deps.audit },
    {
      tenantId: ctx.tenantId,
      organizationId: record.leaf_organization_id,
      familyId: record.id,
      actorUserId: bound.actorUserId,
      intentId: body.intent_id,
      requestDigest: digest,
      expectedVersion: body.expected_version,
      relationshipVersionId: body.relationship_version_id,
      calendar: bound.calendar,
      completionEvidenceRef: evidence,
    },
    new Date(),
  );
  return engagementView(
    record.id,
    'COMPLETED_EVIDENCED',
    written.version_no,
    record.scheduled_at,
    evidence,
  );
}
