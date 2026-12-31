import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { operationalSchoolExists } from '../../common/operational-school-scope.helper';
import type { TvetCompetencyOperation } from '../../common/capabilities/tvet-competency.capabilities';
import type { PrismaService } from '../../prisma/prisma.service';
import type { TvetCompetencyRuleVersion } from './tvet-competency-rule';
import { parseTvetCompetencyRule } from './tvet-competency-rule-parse';

/** Exact tenant + leaf school every feature-91 query is predicated on. */
export interface TvetCompetencySchool {
  tenantId: string;
  organizationId: string;
}

export interface TvetCompetencyActor {
  userId: string;
  roles: string[];
  scope: ActorOrganizationScope;
  /** Operations the grant guard proved from a stored grant (INV-AUTHZ-599). */
  granted?: readonly TvetCompetencyOperation[];
}

const notFound = () => new NotFoundException('Not found');

/**
 * Resolves the one leaf school named by the request. The caller's role rows
 * must cover it and it must be an operational leaf of the tenant; anything
 * else answers the same generic not-found (no cross-school disclosure).
 */
export async function resolveTvetCompetencySchool(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  actor: TvetCompetencyActor,
): Promise<TvetCompetencySchool> {
  const covered =
    actor.scope.tenantWide ||
    actor.scope.organizationIds.includes(organizationId);
  if (!covered) throw notFound();
  if (!(await operationalSchoolExists(prisma, tenantId, organizationId))) {
    throw notFound();
  }
  return { tenantId, organizationId };
}

/** The actor's staff row in this exact school (assessor/editor identity). */
export async function requireTvetCompetencyStaff(
  prisma: PrismaService,
  school: TvetCompetencySchool,
  userId: string,
): Promise<string> {
  const staff = await prisma.staff.findFirst({
    where: {
      user_id: userId,
      tenant_id: school.tenantId,
      organization_id: school.organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!staff) throw notFound();
  return staff.id;
}

/** An approved rule version of this school, parsed strictly. */
export async function loadTvetCompetencyRule(
  prisma: PrismaService,
  school: TvetCompetencySchool,
  ruleVersionId: string,
): Promise<TvetCompetencyRuleVersion> {
  const row = await prisma.competency_rule_versions.findFirst({
    where: {
      id: ruleVersionId,
      tenant_id: school.tenantId,
      organization_id: school.organizationId,
      approved_at: { not: null },
    },
    select: { id: true, version_no: true, definition: true },
  });
  if (!row) throw notFound();
  return parseTvetCompetencyRule(row.id, row.version_no, row.definition);
}

/** A student enrolled in this exact school. */
export async function assertTvetCompetencyStudent(
  prisma: PrismaService,
  school: TvetCompetencySchool,
  studentId: string,
): Promise<void> {
  const student = await prisma.students.findFirst({
    where: {
      id: studentId,
      tenant_id: school.tenantId,
      organization_id: school.organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!student) throw notFound();
}

export function isTvetCompetencyUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

export function tvetCompetencyJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}
