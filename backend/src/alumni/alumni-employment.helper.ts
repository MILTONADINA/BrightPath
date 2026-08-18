import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Alumni employment-history writes, extracted from AlumniRecordsService to keep
 * that service under its 200-line cap. Every tenant predicate below is the ONLY
 * isolation on this path: Prisma connects as service_role and bypasses RLS.
 */

export async function addAlumniEmployment(
  prisma: PrismaService,
  tenantId: string,
  data: Prisma.alumni_employmentUncheckedCreateInput,
) {
  const alumni = await prisma.alumni.findFirst({
    where: { id: data.alumni_id, tenant_id: tenantId },
  });
  if (!alumni) throw new NotFoundException('Alumni not found');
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
) {
  const employment = await prisma.alumni_employment.findFirst({
    where: { id, alumni: { tenant_id: tenantId } },
  });
  if (!employment) throw new NotFoundException('Employment record not found');
  return prisma.alumni_employment.update({
    where: { id },
    data: { ...data, updated_at: new Date() },
  });
}

export async function deleteAlumniEmployment(
  prisma: PrismaService,
  id: string,
  tenantId: string,
) {
  const employment = await prisma.alumni_employment.findFirst({
    where: { id, alumni: { tenant_id: tenantId } },
  });
  if (!employment) throw new NotFoundException('Employment record not found');
  return prisma.alumni_employment.deleteMany({
    where: { id, tenant_id: tenantId },
  });
}
