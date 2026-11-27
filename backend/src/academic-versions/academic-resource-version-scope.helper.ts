import { Prisma } from '@prisma/client';
import { attendanceSchoolScope } from '../attendance/attendance-configured-session-read.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  RESOURCE_SELECT,
  toResourceView,
} from './academic-resource-version.helper';
import {
  ACADEMIC_VERSION_INTENTS_MIGRATION,
  ACADEMIC_VERSIONS_FEATURE,
  academicVersionNotFound,
  academicVersionStale,
  assertSameIntentDigest,
} from './academic-version-common.helper';
import { RecordBoundaryResourceSupersedeDto } from './dto/record-boundary-resource.dto';

/** Replay, clock, school-scope and supersede steps of AcademicResourceVersionService. */
export async function supersedeCurrent(
  tx: Prisma.TransactionClient,
  tenantId: string,
  org: string,
  resourceKey: string,
  dto: RecordBoundaryResourceSupersedeDto,
) {
  const current = await tx.academic_resource_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: org,
      resource_key: resourceKey,
      status: 'published',
    },
    select: { id: true, version_no: true },
  });
  if (!current) throw academicVersionNotFound('Resource');
  if (current.version_no !== dto.base_version_no)
    throw academicVersionStale('The resource');
  await tx.academic_resource_versions.updateMany({
    where: {
      id: current.id,
      tenant_id: tenantId,
      organization_id: org,
      status: 'published',
    },
    data: { status: 'superseded' },
  });
  return { key: resourceKey, versionNo: current.version_no + 1 };
}

export async function byIntent(
  prisma: PrismaService,
  tenantId: string,
  org: string,
  intentId: string,
  digest: string,
  today: string,
) {
  const row = await prisma.academic_resource_versions.findFirst({
    where: { tenant_id: tenantId, organization_id: org, intent_id: intentId },
    select: RESOURCE_SELECT,
  });
  if (!row) return null;
  assertSameIntentDigest(row.intent_digest, digest);
  return toResourceView(row, today);
}

export function tenantToday(
  prisma: PrismaService,
  tenantId: string,
): Promise<string> {
  return resolveTenantLocalDate(prisma, tenantId);
}

export function guarded<T>(work: () => Promise<T>): Promise<T> {
  return requireAppliedSchema(
    ACADEMIC_VERSIONS_FEATURE,
    ACADEMIC_VERSION_INTENTS_MIGRATION,
    work,
  );
}

export function school(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  return attendanceSchoolScope(prisma, actorId, tenantId, scope);
}
