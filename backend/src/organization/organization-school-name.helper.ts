import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';

/**
 * feature-36 FR-016 (BP-SCHOOL-RENAME-001). A rename appends one display-name
 * version to the school profile of a leaf organization. The school profile is
 * locked (FOR UPDATE) so concurrent renames serialize; `base_version` is a
 * compare-and-set on the latest version; a replay with the same `intent_id`
 * returns the stored version. Identity (tenant, group, leaf, school id) and
 * academic/financial references are not touched.
 */
export interface SchoolRenameInput {
  tenantId: string;
  organizationId: string;
  baseVersion: number;
  displayName: string;
  intentId: string;
  actorId: string | null;
}

export interface SchoolRenameResult {
  schoolId: string;
  version: number;
  replayed: boolean;
}

function versionConflict(): DomainException {
  return new DomainException(
    ErrorCode.SCHOOL_NAME_VERSION_CONFLICT,
    'The school name changed. Reload and retry with the current version.',
  );
}

/** Returns null when no school profile exists for the leaf in this tenant. */
export function renameSchoolVersioned(
  prisma: PrismaService,
  input: SchoolRenameInput,
): Promise<SchoolRenameResult | null> {
  return prisma.$transaction((tx) => renameSchoolVersionedTx(tx, input));
}

/**
 * The rename body inside a caller's transaction, so a caller that also writes
 * other school columns commits the version and those columns together.
 */
export async function renameSchoolVersionedTx(
  tx: Prisma.TransactionClient,
  input: SchoolRenameInput,
): Promise<SchoolRenameResult | null> {
  const school = await tx.schools.findFirst({
    where: {
      organization_id: input.organizationId,
      tenant_id: input.tenantId,
    },
    select: { id: true },
  });
  if (!school) return null;

  await tx.$queryRaw`SELECT id FROM public.schools WHERE id = ${school.id}::uuid AND tenant_id = ${input.tenantId}::uuid FOR UPDATE`;

  const replay = await tx.school_name_versions.findFirst({
    where: {
      tenant_id: input.tenantId,
      school_id: school.id,
      intent_id: input.intentId,
    },
    select: { version: true, display_name: true, organization_id: true },
  });
  if (replay) {
    if (
      replay.display_name !== input.displayName ||
      replay.organization_id !== input.organizationId
    ) {
      throw versionConflict();
    }
    return { schoolId: school.id, version: replay.version, replayed: true };
  }

  const latest = await tx.school_name_versions.findFirst({
    where: { tenant_id: input.tenantId, school_id: school.id },
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  const current = latest?.version ?? 0;
  if (input.baseVersion !== current) throw versionConflict();

  const version = current + 1;
  await tx.school_name_versions.create({
    data: {
      tenant_id: input.tenantId,
      organization_id: input.organizationId,
      school_id: school.id,
      version,
      display_name: input.displayName,
      intent_id: input.intentId,
      actor_id: input.actorId,
    },
  });
  // Mirror the current label onto the profile and leaf scope rows; the
  // version table above is the append-only history.
  await tx.schools.updateMany({
    where: { id: school.id, tenant_id: input.tenantId },
    data: { name: input.displayName },
  });
  await tx.organizations.updateMany({
    where: { id: input.organizationId, tenant_id: input.tenantId },
    data: { name: input.displayName },
  });
  return { schoolId: school.id, version, replayed: false };
}
