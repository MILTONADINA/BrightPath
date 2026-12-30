import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  PlacementAssessmentSchemaComponentDto,
  PlacementAssessmentSchemaDto,
} from './dto/placement-assessment-schema.dto';
import {
  attachmentOrganizationWhere,
  programOrganizationWhere,
} from './tvet-organization-scope.helper';
import {
  assertPlacementCapability,
  PlacementGrantSource,
} from './tvet-placement-capability.guard';
import { replayOrIntentConflict } from './tvet-placement-intent.helper';

/**
 * Cross-field rules of an approved schema. The values themselves (components,
 * scales, passing rules, weights, roles) are institution/accreditor data; this
 * only rejects a schema that contradicts itself. Returns every problem found.
 */
export function assessmentSchemaProblems(
  components: PlacementAssessmentSchemaComponentDto[],
): string[] {
  const problems: string[] = [];
  const keys = new Set<string>();
  for (const c of components) {
    const at = `component ${c.component_key}`;
    if (keys.has(c.component_key)) problems.push(`${at}: duplicate key`);
    keys.add(c.component_key);
    if (new Set(c.required_roles).size !== c.required_roles.length) {
      problems.push(`${at}: duplicate required role`);
    }
    if (c.scale_kind === 'categorical') {
      const values = c.scale_values ?? [];
      if (values.length === 0) problems.push(`${at}: scale_values required`);
      if (new Set(values).size !== values.length) {
        problems.push(`${at}: duplicate scale value`);
      }
      if (c.scale_min !== undefined || c.scale_max !== undefined) {
        problems.push(`${at}: numeric bounds on a categorical scale`);
      }
      if (c.passing_min !== undefined) {
        problems.push(`${at}: passing_min on a categorical scale`);
      }
      if ((c.passing_values ?? []).some((v) => !values.includes(v))) {
        problems.push(`${at}: passing value outside the scale`);
      }
    } else {
      if (c.scale_min === undefined || c.scale_max === undefined) {
        problems.push(`${at}: scale_min and scale_max required`);
      } else if (new Prisma.Decimal(c.scale_min).gte(c.scale_max)) {
        problems.push(`${at}: scale_min must be below scale_max`);
      } else if (
        c.passing_min !== undefined &&
        (new Prisma.Decimal(c.passing_min).lt(c.scale_min) ||
          new Prisma.Decimal(c.passing_min).gt(c.scale_max))
      ) {
        problems.push(`${at}: passing_min outside the scale`);
      }
      if (c.scale_values !== undefined || c.passing_values !== undefined) {
        problems.push(`${at}: label lists on a numeric scale`);
      }
    }
  }
  const weighted = components.filter((c) => c.weight_percent !== undefined);
  if (weighted.length > 0) {
    if (weighted.length !== components.length) {
      problems.push('weights: every component or none must carry a weight');
    } else {
      const total = weighted.reduce(
        (sum, c) => sum.plus(c.weight_percent as string),
        new Prisma.Decimal(0),
      );
      if (!total.eq(100))
        problems.push(`weights: sum is ${total.toString()}, not 100`);
    }
  }
  return problems;
}

type StoredComponent = {
  component_key: string;
  label: string;
  scale_kind: string;
  scale_values: Prisma.JsonValue | null;
  scale_min: Prisma.Decimal | null;
  scale_max: Prisma.Decimal | null;
  passing_values: Prisma.JsonValue | null;
  passing_min: Prisma.Decimal | null;
  weight_percent: Prisma.Decimal | null;
  required_roles: Prisma.JsonValue;
};

const dec = (v: Prisma.Decimal | string | null | undefined) =>
  v === null || v === undefined ? null : new Prisma.Decimal(v).toFixed(2);

/** Canonical, order-independent form used to decide whether a retry carries the same body. */
function canonical(c: StoredComponent | PlacementAssessmentSchemaComponentDto) {
  return JSON.stringify([
    c.component_key,
    c.label,
    c.scale_kind,
    c.scale_values ?? null,
    dec(c.scale_min),
    dec(c.scale_max),
    c.passing_values ?? null,
    dec(c.passing_min),
    dec(c.weight_percent),
    c.required_roles,
  ]);
}

/** The latest published schema (with components) for a programme, or null. */
export function currentAssessmentSchema(
  prisma: PrismaService,
  tenantId: string,
  programId: string,
) {
  return prisma.placement_assessment_schemas.findFirst({
    where: { tenant_id: tenantId, program_id: programId },
    orderBy: { schema_version: 'desc' },
    include: { components: { orderBy: { component_key: 'asc' }, take: 50 } },
  });
}

/** The schema bound to a placement's programme, or PLACEMENT.SCHEMA.UNCONFIGURED. */
export async function requireAssessmentSchema(
  prisma: PrismaService,
  tenantId: string,
  programId: string,
) {
  const schema = await currentAssessmentSchema(prisma, tenantId, programId);
  if (!schema) {
    throw new DomainException(
      ErrorCode.PLACEMENT_SCHEMA_UNCONFIGURED,
      'No assessment schema is published for this programme',
    );
  }
  return schema;
}

/**
 * feature-92 FR-010: publish the next versioned assessment schema for a
 * programme. Capability-gated (deny by default), tenant and school scoped,
 * append-only: version must be current + 1, a retried intent with the same
 * body returns the stored schema, a different body is the platform idempotency
 * conflict. Schema and components commit with their audit row.
 */
export async function publishAssessmentSchema(
  prisma: PrismaService,
  audit: AuditService,
  grants: PlacementGrantSource,
  args: {
    programId: string;
    tenantId: string;
    actorId: string;
    input: PlacementAssessmentSchemaDto;
    organizationScope?: ActorOrganizationScope;
  },
) {
  const { programId, tenantId, actorId, input } = args;
  const program = await prisma.programs.findFirst({
    where: {
      id: programId,
      tenant_id: tenantId,
      ...(args.organizationScope
        ? programOrganizationWhere(args.organizationScope)
        : {}),
    },
    select: { organization_id: true },
  });
  if (!program) throw new NotFoundException('Programme not found');
  await assertPlacementCapability(
    grants,
    { tenantId, actorId, organizationId: program.organization_id },
    'placement.assessment.schema.publish',
  );

  const replay = await prisma.placement_assessment_schemas.findFirst({
    where: {
      tenant_id: tenantId,
      program_id: programId,
      intent_id: input.intent_id,
    },
    include: { components: { orderBy: { component_key: 'asc' }, take: 50 } },
  });
  if (replay) {
    const stored = replay.components.map(canonical).sort();
    const sent = input.components.map(canonical).sort();
    return replayOrIntentConflict(
      replay,
      replay.schema_version === input.schema_version &&
        replay.accreditor_ref === input.accreditor_ref &&
        stored.length === sent.length &&
        stored.every((c, i) => c === sent[i]),
    );
  }

  const problems = assessmentSchemaProblems(input.components);
  if (problems.length > 0) {
    throw new DomainException(
      ErrorCode.PLACEMENT_SCHEMA_INVALID,
      'The assessment schema contradicts itself',
      { problems },
    );
  }
  const latest = await prisma.placement_assessment_schemas.findFirst({
    where: { tenant_id: tenantId, program_id: programId },
    orderBy: { schema_version: 'desc' },
    select: { schema_version: true },
  });
  const currentVersion = latest?.schema_version ?? 0;
  if (input.schema_version !== currentVersion + 1) {
    throw new DomainException(
      ErrorCode.WORKFLOW_VERSION_STALE,
      'Schema version does not follow the current version',
      { currentVersion },
    );
  }

  return prisma.$transaction(async (tx) => {
    const schema = await tx.placement_assessment_schemas.create({
      data: {
        tenant_id: tenantId,
        organization_id: program.organization_id,
        program_id: programId,
        schema_version: input.schema_version,
        accreditor_ref: input.accreditor_ref,
        intent_id: input.intent_id,
        published_by: actorId,
      },
    });
    await tx.placement_assessment_schema_components.createMany({
      data: input.components.map((c) => ({
        tenant_id: tenantId,
        organization_id: program.organization_id,
        schema_id: schema.id,
        component_key: c.component_key,
        label: c.label,
        scale_kind: c.scale_kind,
        scale_values: c.scale_values ?? Prisma.DbNull,
        scale_min: c.scale_min ?? null,
        scale_max: c.scale_max ?? null,
        passing_values: c.passing_values ?? Prisma.DbNull,
        passing_min: c.passing_min ?? null,
        weight_percent: c.weight_percent ?? null,
        required_roles: c.required_roles,
      })),
    });
    await audit.logAwait(
      {
        tenantId,
        userId: actorId,
        action: 'CREATE',
        resourceType: 'placement_assessment_schema',
        resourceId: schema.id,
        changes: {
          program_id: programId,
          schema_version: input.schema_version,
          components: input.components.length,
          intent_id: input.intent_id,
        },
      },
      { tx },
    );
    return schema;
  });
}

/** The required components and assessor roles for a placement's programme. */
export async function placementAssessmentRequirements(
  prisma: PrismaService,
  args: {
    placementId: string;
    tenantId: string;
    organizationScope?: ActorOrganizationScope;
  },
) {
  const placement = await prisma.industry_attachments.findFirst({
    where: {
      id: args.placementId,
      tenant_id: args.tenantId,
      ...(args.organizationScope
        ? attachmentOrganizationWhere(args.organizationScope)
        : {}),
    },
    select: { student_program_enrollments: { select: { program_id: true } } },
  });
  if (!placement) throw new NotFoundException('Attachment not found');
  const schema = await requireAssessmentSchema(
    prisma,
    args.tenantId,
    placement.student_program_enrollments.program_id,
  );
  return {
    schema_version: schema.schema_version,
    accreditor_ref: schema.accreditor_ref,
    components: schema.components.map((c) => ({
      component_key: c.component_key,
      label: c.label,
      scale_kind: c.scale_kind,
      scale_values: c.scale_values,
      scale_min: dec(c.scale_min),
      scale_max: dec(c.scale_max),
      passing_values: c.passing_values,
      passing_min: dec(c.passing_min),
      weight_percent: dec(c.weight_percent),
      required_roles: c.required_roles,
    })),
  };
}

/** The current published schema of a programme in the caller's tenant and school. */
export async function programAssessmentSchema(
  prisma: PrismaService,
  args: {
    programId: string;
    tenantId: string;
    organizationScope?: ActorOrganizationScope;
  },
) {
  const program = await prisma.programs.findFirst({
    where: {
      id: args.programId,
      tenant_id: args.tenantId,
      ...(args.organizationScope
        ? programOrganizationWhere(args.organizationScope)
        : {}),
    },
    select: { id: true },
  });
  if (!program) throw new NotFoundException('Programme not found');
  return requireAssessmentSchema(prisma, args.tenantId, args.programId);
}
