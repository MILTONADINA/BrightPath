import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  assertAlumniInScope,
  assertEmploymentInScope,
} from './alumni-organization-scope.helper';

/**
 * Alumni employment-history writes, extracted from AlumniRecordsService to keep
 * that service under its 200-line cap. Every tenant predicate below is the ONLY
 * isolation on this path: Prisma connects as service_role and bypasses RLS.
 */

export async function addAlumniEmployment(
  prisma: PrismaService,
  tenantId: string,
  data: Prisma.alumni_employmentUncheckedCreateInput,
  scope: ActorOrganizationScope | undefined,
) {
  await assertAlumniInScope(prisma, tenantId, String(data.alumni_id), scope);
  // Stamp tenant_id server-side (CreateEmploymentDto carries none, schema is
  // nullable). Without this the row's tenant_id stays NULL, so
  // deleteEmployment's tenant-scoped deleteMany({ id, tenant_id }) can never
  // match — the delete silently no-ops despite a 200 — and any future
  // tenant-scoped read/aggregate on alumni_employment misses the row.
  // Mirrors createAlumni/convertToAlumni.
  return prisma.alumni_employment.create({
    data: { ...data, tenant_id: tenantId },
  });
}

export async function updateAlumniEmployment(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  data: Prisma.alumni_employmentUncheckedUpdateInput,
  scope: ActorOrganizationScope | undefined,
) {
  await assertEmploymentInScope(prisma, tenantId, id, scope);
  // The employment row's own tenant_id is nullable (legacy rows predate the
  // server stamp), so the predicate is the parent alumni's tenant, exactly the
  // relation assertEmploymentInScope proved; it is repeated on the write.
  return prisma.alumni_employment.update({
    where: { id, alumni: { tenant_id: tenantId } },
    data: { ...data, updated_at: new Date() },
  });
}

export async function deleteAlumniEmployment(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
) {
  await assertEmploymentInScope(prisma, tenantId, id, scope);
  return prisma.alumni_employment.deleteMany({
    where: { id, tenant_id: tenantId },
  });
}
