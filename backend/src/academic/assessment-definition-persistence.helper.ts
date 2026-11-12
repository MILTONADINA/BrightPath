import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  DefinitionDraft,
  DefinitionVersion,
} from './assessment-definition-binding.helper';
import {
  academicNotFound,
  AcademicStructureRefusalException,
  assertSchoolInScope,
  toDefinitionVersion,
} from './academic-structure.helper';
import { loadCurrentPolicy } from './assessment-policy-persistence.helper';
import type { PolicyVersion } from './assessment-policy-versions.helper';
import { toPolicyVersion } from './academic-structure.helper';
import type {
  ChangeAssessmentDto,
  DefineAssessmentDto,
} from './dto/academic-structure.dto';

export type Tx = Prisma.TransactionClient;
type Reader = Tx | PrismaService;

export const DEFINITION_SELECT = {
  id: true,
  organization_id: true,
  period_id: true,
  subject_id: true,
  cohort_id: true,
  component_key: true,
} as const;

export const VERSION_SELECT = {
  id: true,
  version: true,
  supersedes_version: true,
  policy_version_id: true,
  max_score: true,
  unit: true,
  weight: true,
  assessment_date: true,
} as const;

export type DefinitionIdentity = Prisma.assessment_definitionsGetPayload<{
  select: typeof DEFINITION_SELECT;
}>;
export type DefinitionVersionRow =
  Prisma.assessment_definition_versionsGetPayload<{
    select: typeof VERSION_SELECT;
  }>;

/** Identity row in the caller's tenant and school; anything else is the identical not-found. */
export async function findDefinitionIdentity(
  reader: Reader,
  tenantId: string,
  id: string,
  scope: ActorOrganizationScope | undefined,
): Promise<DefinitionIdentity> {
  const identity = await reader.assessment_definitions.findFirst({
    where: { id, tenant_id: tenantId },
    select: DEFINITION_SELECT,
  });
  if (!identity) throw academicNotFound();
  assertSchoolInScope(scope, identity.organization_id);
  return identity;
}

export async function latestDefinitionVersion(
  reader: Reader,
  definitionId: string,
  tenantId: string,
  organizationId: string,
): Promise<DefinitionVersionRow> {
  const row = await reader.assessment_definition_versions.findFirst({
    where: {
      definition_id: definitionId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: VERSION_SELECT,
    orderBy: { version: 'desc' },
  });
  if (!row) throw academicNotFound();
  return row;
}

/** Upper bound on definitions in one school period; beyond it a collision check is refused. */
export const PERIOD_DEFINITION_LIMIT = 2000;

/** Latest version of every definition of one period, as pure-helper inputs for collision checks. */
export async function latestForPeriod(
  tx: Tx,
  tenantId: string,
  organizationId: string,
  periodId: string,
): Promise<DefinitionVersion[]> {
  const identities = await tx.assessment_definitions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      period_id: periodId,
    },
    select: DEFINITION_SELECT,
    // Bounded, and still fail closed: a collision check needs the complete
    // set, so more than the limit refuses the write instead of truncating.
    take: PERIOD_DEFINITION_LIMIT + 1,
  });
  if (identities.length > PERIOD_DEFINITION_LIMIT) {
    throw new ConflictException(
      'Too many assessment definitions in this period to check for collisions',
    );
  }
  const out: DefinitionVersion[] = [];
  for (const identity of identities) {
    out.push(
      toDefinitionVersion(
        identity,
        await latestDefinitionVersion(
          tx,
          identity.id,
          tenantId,
          organizationId,
        ),
      ),
    );
  }
  return out;
}

/**
 * The school's current policy version as the pure helper's input. A school with no published
 * policy (legacy schools included: no grade_ranges copy, LB-07) refuses with
 * ASSESSMENT_POLICY_NOT_CONFIGURED until an administrator publishes one.
 */
export async function currentPolicyOrRefuse(
  tx: Tx,
  tenantId: string,
  organizationId: string,
): Promise<PolicyVersion> {
  const row = await loadCurrentPolicy(tx, tenantId, organizationId);
  if (!row) {
    throw new AcademicStructureRefusalException(
      'ASSESSMENT_POLICY_NOT_CONFIGURED',
    );
  }
  return toPolicyVersion(row);
}

export async function assertPeriodInTenant(
  tx: Tx,
  tenantId: string,
  periodId: string,
): Promise<void> {
  const term = await tx.terms.findFirst({
    where: { id: periodId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!term) throw academicNotFound();
}

/**
 * FR-004: the cohort (a class) must belong to the school leaf the definition is written
 * under. A cohort of a sibling school in the same tenant answers the identical not-found.
 */
export async function assertCohortInLeaf(
  tx: Tx,
  tenantId: string,
  organizationId: string,
  cohortId: string,
): Promise<void> {
  const cohort = await tx.classes.findFirst({
    where: {
      id: cohortId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { id: true },
  });
  if (!cohort) throw academicNotFound();
}

export async function assertSchoolInTenant(
  reader: Reader,
  tenantId: string,
  organizationId: string,
  scope: ActorOrganizationScope | undefined,
): Promise<void> {
  const school = await reader.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!school) throw academicNotFound();
  assertSchoolInScope(scope, organizationId);
}

export async function createDefinitionIdentity(
  tx: Tx,
  actorId: string,
  tenantId: string,
  dto: DefineAssessmentDto,
  id: string,
): Promise<DefinitionIdentity> {
  try {
    return await tx.assessment_definitions.create({
      data: {
        id,
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        period_id: dto.period_id,
        subject_id: dto.subject_id,
        cohort_id: dto.cohort_id,
        component_key: dto.component_key,
        created_by: actorId,
      },
      select: DEFINITION_SELECT,
    });
  } catch (error) {
    // The collision key is unique: a concurrent identical definition is a typed collision.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new AcademicStructureRefusalException('COLLISION');
    }
    // A period, subject or cohort of another tenant fails the composite key: not found.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2003'
    ) {
      throw academicNotFound();
    }
    throw error;
  }
}

export interface DefinitionVersionValue {
  version: number;
  supersedes_version: number | null;
  policy_version_id: string;
  max_score: string;
  unit: string;
  weight: string;
  assessment_date: string;
}

export function insertDefinitionVersion(
  tx: Tx,
  actorId: string,
  tenantId: string,
  organizationId: string,
  definitionId: string,
  value: DefinitionVersionValue,
): Promise<DefinitionVersionRow> {
  return tx.assessment_definition_versions.create({
    data: {
      tenant_id: tenantId,
      organization_id: organizationId,
      definition_id: definitionId,
      version: value.version,
      supersedes_version: value.supersedes_version,
      policy_version_id: value.policy_version_id,
      max_score: value.max_score,
      unit: value.unit,
      weight: value.weight,
      assessment_date: new Date(`${value.assessment_date}T00:00:00.000Z`),
      created_by: actorId,
    },
    select: VERSION_SELECT,
  });
}

export function draftOf(
  dto: DefineAssessmentDto | ChangeAssessmentDto,
): DefinitionDraft {
  return {
    period_id: dto.period_id,
    subject_id: dto.subject_id,
    cohort_id: dto.cohort_id,
    component_key: dto.component_key,
    policy_version_id: dto.policy_version_id,
    max_score: dto.max_score,
    unit: dto.unit,
    weight: dto.weight,
    assessment_date: dto.assessment_date,
  };
}
