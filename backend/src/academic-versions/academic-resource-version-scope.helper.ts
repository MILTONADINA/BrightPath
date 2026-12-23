import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { attendanceSchoolScope } from '../attendance/attendance-configured-session-read.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicResourceSupersedeDto } from './academic-resource-version-facility.dto';
import {
  assertSchoolFacility,
  LINKED_RESOURCE_SELECT,
} from './academic-resource-version-facility.helper';
import {
  ACADEMIC_VERSION_INTENTS_MIGRATION,
  ACADEMIC_VERSIONS_FEATURE,
  academicVersionNotFound,
  academicVersionStale,
  assertSameIntentDigest,
} from './academic-version-common.helper';

/** Replay, clock, school-scope and write plans of AcademicResourceVersionService. */
export async function planFirst(
  tx: Prisma.TransactionClient,
  tenantId: string,
  org: string,
  facilityId?: string,
) {
  return {
    key: randomUUID(),
    versionNo: 1,
    facilityId: await assertSchoolFacility(
      tx,
      tenantId,
      org,
      facilityId ?? null,
    ),
  };
}

export async function supersedeCurrent(
  tx: Prisma.TransactionClient,
  tenantId: string,
  org: string,
  resourceKey: string,
  dto: AcademicResourceSupersedeDto,
) {
  const current = await tx.academic_resource_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: org,
      resource_key: resourceKey,
      status: 'published',
    },
    select: { id: true, version_no: true, facility_id: true },
  });
  if (!current) throw academicVersionNotFound('Resource');
  if (current.version_no !== dto.base_version_no)
    throw academicVersionStale('The resource');
  // An omitted facility keeps the current link; it is checked before any write.
  const facilityId = await assertSchoolFacility(
    tx,
    tenantId,
    org,
    dto.facility_id ?? current.facility_id,
  );
  await tx.academic_resource_versions.updateMany({
    where: {
      id: current.id,
      tenant_id: tenantId,
      organization_id: org,
      status: 'published',
    },
    data: { status: 'superseded' },
  });
  return {
    key: resourceKey,
    versionNo: current.version_no + 1,
    facilityId,
  };
}

export async function byIntent(
  prisma: PrismaService,
  tenantId: string,
  org: string,
  intentId: string,
  digest: string,
) {
  const row = await prisma.academic_resource_versions.findFirst({
    where: { tenant_id: tenantId, organization_id: org, intent_id: intentId },
    select: LINKED_RESOURCE_SELECT,
  });
  if (!row) return null;
  assertSameIntentDigest(row.intent_digest, digest);
  return row;
}

export function tenantToday(
  prisma: PrismaService,
  tenantId: string,
): Promise<string> {
  return resolveTenantLocalDate(prisma, tenantId);
}

export function guarded<T>(
  work: () => Promise<T>,
  migration = ACADEMIC_VERSION_INTENTS_MIGRATION,
): Promise<T> {
  return requireAppliedSchema(ACADEMIC_VERSIONS_FEATURE, migration, work);
}

export function school(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  return attendanceSchoolScope(prisma, actorId, tenantId, scope);
}
