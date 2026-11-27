import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { PlacementAssessmentSubmissionDto } from './dto/placement-assessment.dto';
import { attachmentOrganizationWhere } from './tvet-organization-scope.helper';
import { requireAssessmentSchema } from './tvet-placement-assessment-schema.helper';
import {
  assertPlacementCapability,
  PlacementGrantSource,
} from './tvet-placement-capability.guard';
import { assertAssessorIndependent } from './tvet-placement-conflict.helper';
import { replayOrIntentConflict } from './tvet-placement-intent.helper';

/** Placement states in which assessment outcomes may still be recorded. */
const ASSESSABLE_STATES = ['ongoing', 'suspended', 'terminated'];

type SchemaComponent = Awaited<
  ReturnType<typeof requireAssessmentSchema>
>['components'][number];

function outcomeInScale(component: SchemaComponent, outcome: string): boolean {
  if (component.scale_kind === 'categorical') {
    const values = component.scale_values;
    return Array.isArray(values) && values.includes(outcome);
  }
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(outcome)) return false;
  const value = new Prisma.Decimal(outcome);
  return (
    component.scale_min !== null &&
    component.scale_max !== null &&
    value.gte(component.scale_min) &&
    value.lte(component.scale_max)
  );
}

/**
 * The schema contract of one submission. A submission must record every
 * component the approved schema requires THIS role to record, nothing else, each
 * inside that component's own scale. Anything else is refused as a whole with
 * the missing and unknown components named; a bare 0-100 score has no
 * component key in any schema, so it can never satisfy one.
 */
export function assessmentSubmissionMismatch(
  components: SchemaComponent[],
  role: string,
  outcomes: PlacementAssessmentSubmissionDto['outcomes'],
) {
  const requiredRoles = (c: SchemaComponent) =>
    Array.isArray(c.required_roles) ? (c.required_roles as string[]) : [];
  const forRole = components.filter((c) => requiredRoles(c).includes(role));
  const byKey = new Map(forRole.map((c) => [c.component_key, c]));
  const submitted = outcomes.map((o) => o.component_key);
  const missing = forRole
    .map((c) => c.component_key)
    .filter((key) => !submitted.includes(key));
  const unknown = submitted.filter((key) => !byKey.has(key));
  const duplicated = submitted.filter((key, i) => submitted.indexOf(key) !== i);
  const invalid = outcomes
    .filter((o) => {
      const component = byKey.get(o.component_key);
      return component !== undefined && !outcomeInScale(component, o.outcome);
    })
    .map((o) => o.component_key);
  if (
    missing.length + unknown.length + duplicated.length + invalid.length ===
    0
  ) {
    return null;
  }
  return {
    missing_components: missing,
    unknown_components: unknown,
    duplicate_components: duplicated,
    invalid_outcomes: invalid,
    required: components.map((c) => ({
      component_key: c.component_key,
      required_roles: requiredRoles(c),
    })),
  };
}

type Args = {
  placementId: string;
  tenantId: string;
  assessorId: string;
  input: PlacementAssessmentSubmissionDto;
  organizationScope?: ActorOrganizationScope;
};

function sameSubmission(
  rows: Array<{
    component_key: string;
    outcome: string;
    role: string;
    assessor_id: string;
    schema_version: number;
  }>,
  args: Args,
): boolean {
  const sent = new Map(
    args.input.outcomes.map((o) => [o.component_key, o.outcome]),
  );
  return (
    rows.length === sent.size &&
    rows.every(
      (r) =>
        r.role === args.input.role &&
        r.assessor_id === args.assessorId &&
        r.schema_version === args.input.schema_version &&
        sent.get(r.component_key) === r.outcome,
    )
  );
}

/**
 * feature-92 FR-011: one assessor records every component the approved schema
 * requires their role to record, as immutable outcome rows. Capability-gated
 * per assessor role (deny by default), independent (not the learner, not a
 * declared conflict, never two roles on one component), bound to the current
 * schema version (a changed rule refuses as stale), idempotent by intent_id,
 * audited in the same transaction. Nothing is averaged or weighted here.
 */
export async function recordPlacementAssessment(
  prisma: PrismaService,
  audit: AuditService,
  grants: PlacementGrantSource,
  args: Args,
) {
  const { placementId, tenantId, assessorId, input } = args;
  const placement = await prisma.industry_attachments.findFirst({
    where: {
      id: placementId,
      tenant_id: tenantId,
      ...(args.organizationScope
        ? attachmentOrganizationWhere(args.organizationScope)
        : {}),
    },
    select: {
      status: true,
      student_id: true,
      students: { select: { organization_id: true } },
      student_program_enrollments: { select: { program_id: true } },
    },
  });
  if (!placement) throw new NotFoundException('Attachment not found');
  const organizationId = placement.students.organization_id;
  await assertPlacementCapability(
    grants,
    { tenantId, actorId: assessorId, organizationId, scope: input.role },
    'placement.assessment.record',
  );

  const replay = await prisma.placement_assessment_components.findMany({
    where: {
      tenant_id: tenantId,
      placement_id: placementId,
      intent_id: input.intent_id,
    },
    take: 50,
  });
  if (replay.length > 0) {
    return replayOrIntentConflict(
      { schema_version: replay[0].schema_version, outcomes: replay },
      sameSubmission(replay, args),
    );
  }
  if (!ASSESSABLE_STATES.includes(placement.status)) {
    throw new ConflictException('Placement is not in an assessable state');
  }

  const schema = await requireAssessmentSchema(
    prisma,
    tenantId,
    placement.student_program_enrollments.program_id,
  );
  if (schema.schema_version !== input.schema_version) {
    throw new DomainException(
      ErrorCode.WORKFLOW_VERSION_STALE,
      'The assessment schema changed since it was read',
      { currentSchemaVersion: schema.schema_version },
    );
  }
  const mismatch = assessmentSubmissionMismatch(
    schema.components,
    input.role,
    input.outcomes,
  );
  if (mismatch) {
    throw new DomainException(
      ErrorCode.PLACEMENT_SCHEMA_MISMATCH,
      'The submission does not satisfy the approved assessment schema',
      mismatch,
    );
  }
  await assertAssessorIndependent(
    prisma,
    tenantId,
    { id: placementId, studentId: placement.student_id },
    assessorId,
  );

  const keys = input.outcomes.map((o) => o.component_key);
  const prior = await prisma.placement_assessment_components.findMany({
    where: {
      tenant_id: tenantId,
      placement_id: placementId,
      schema_id: schema.id,
      component_key: { in: keys },
    },
    select: { component_key: true, role: true, assessor_id: true },
    take: 250,
  });
  if (
    prior.some((p) => p.assessor_id === assessorId && p.role !== input.role)
  ) {
    throw new DomainException(
      ErrorCode.PLACEMENT_ACTOR_CONFLICTED,
      'An assessor cannot fill two assessor roles of one component',
    );
  }
  if (prior.some((p) => p.role === input.role)) {
    throw new DomainException(
      ErrorCode.WORKFLOW_VERSION_STALE,
      'This role already recorded an outcome for a component of this schema',
    );
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const rows = await tx.placement_assessment_components.createManyAndReturn(
        {
          data: input.outcomes.map((o) => ({
            tenant_id: tenantId,
            organization_id: organizationId,
            placement_id: placementId,
            schema_id: schema.id,
            schema_version: schema.schema_version,
            component_key: o.component_key,
            role: input.role,
            assessor_id: assessorId,
            outcome: o.outcome,
            intent_id: input.intent_id,
          })),
        },
      );
      await audit.logAwait(
        {
          tenantId,
          userId: assessorId,
          action: 'CREATE',
          resourceType: 'placement_assessment',
          resourceId: placementId,
          changes: {
            schema_version: schema.schema_version,
            role: input.role,
            components: keys,
            intent_id: input.intent_id,
          },
        },
        { tx },
      );
      return { schema_version: schema.schema_version, outcomes: rows };
    });
  } catch (err) {
    // A concurrent retry of this intent may have committed first.
    const committed = await prisma.placement_assessment_components.findMany({
      where: {
        tenant_id: tenantId,
        placement_id: placementId,
        intent_id: input.intent_id,
      },
      take: 50,
    });
    if (committed.length > 0 && sameSubmission(committed, args)) {
      return {
        schema_version: committed[0].schema_version,
        outcomes: committed,
      };
    }
    throw err;
  }
}
