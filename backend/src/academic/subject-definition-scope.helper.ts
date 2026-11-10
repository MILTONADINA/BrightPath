import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  ActorOrganizationScope,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import {
  normalizeSubjectCode,
  assertSubjectCodeAvailable,
} from './academic-subject-version.helper';
import {
  SUBJECT_SELECT,
  SubjectRow,
  toSubjectRef,
} from './subject-definition.helper';

export interface SubjectActor {
  tenantId: string;
  actorUserId: string;
  scope: ActorOrganizationScope;
}

/** Uniform not-found: quarantined, foreign-school and absent subjects look the same. */
export async function findScopedSubject(
  prisma: PrismaService,
  actor: SubjectActor,
  id: string,
): Promise<SubjectRow> {
  const row = await prisma.subjects.findFirst({
    where: { id, tenant_id: actor.tenantId },
    select: SUBJECT_SELECT,
  });
  if (
    !row ||
    row.needs_school_assignment ||
    !row.organization_id ||
    !scopeCoversOrganization(actor.scope, row.organization_id)
  ) {
    throw new NotFoundException('Subject not found');
  }
  return row;
}

export function findSubjectByIntent(
  prisma: PrismaService,
  actor: SubjectActor,
  intentId: string,
) {
  return prisma.subjects.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: intentId },
    select: { ...SUBJECT_SELECT, request_digest: true },
  });
}

/** Archive intent lookup (FR-003), tenant-scoped; the stored digest is the replay key. */
export async function findSubjectByArchiveIntent(
  prisma: PrismaService,
  actor: SubjectActor,
  intentId: string,
) {
  const row = await prisma.subjects.findFirst({
    where: { tenant_id: actor.tenantId, archive_intent_id: intentId },
    select: { ...SUBJECT_SELECT, archive_request_digest: true },
  });
  return row && { ...row, request_digest: row.archive_request_digest };
}

/** A school is visible only when the scope covers it and it belongs to the tenant. */
export async function assertSubjectSchoolVisible(
  prisma: PrismaService,
  actor: SubjectActor,
  organizationId: string,
): Promise<void> {
  const school = scopeCoversOrganization(actor.scope, organizationId)
    ? await prisma.organizations.findFirst({
        where: { id: organizationId, tenant_id: actor.tenantId },
        select: { id: true },
      })
    : null;
  if (!school) throw new NotFoundException('School not found');
}

/** Refuses a code already active in the same school; a sibling school is independent. */
export async function assertSubjectCodeFree(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  code: string,
): Promise<void> {
  const rows = await prisma.subjects.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      code_normalized: normalizeSubjectCode(code),
      status: 'active',
    },
    select: SUBJECT_SELECT,
  });
  assertSubjectCodeAvailable(
    rows.map((row) => toSubjectRef(row)),
    { organization_id: organizationId, code },
  );
}
