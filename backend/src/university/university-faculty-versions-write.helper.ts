import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  InstitutionModelFacultyVersionCreateDto,
  InstitutionModelVersionPublishDto,
} from './dto/university-structure-versions.dto';
import { facultyVersionView } from './university-structure-scope.helper';
import {
  auditTertiary,
  lockVersionChain,
  tertiaryIntentConflict,
  versionConflict,
} from './university-structure-versions.helper';
import type { TertiaryLeafScope } from './university-tertiary-scope.helper';

/** The normalized draft content UniversityFacultyVersionsService.createDraft digests. */
export interface FacultyDraftContent {
  stable_id: string;
  base_version_id: string | null;
  faculty_name: string;
  faculty_code: string;
  description: string | null;
}

/** The transactional body of UniversityFacultyVersionsService.createDraft. */
export async function createFacultyDraftInTx(
  tx: Prisma.TransactionClient,
  scope: TertiaryLeafScope,
  facultyId: string,
  content: FacultyDraftContent,
  dto: InstitutionModelFacultyVersionCreateDto,
  digest: string,
) {
  await lockVersionChain(
    tx,
    'faculty_versions',
    scope.organizationId,
    facultyId,
  );
  const head = await tx.faculty_versions.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      stable_id: facultyId,
    },
    orderBy: { version_no: 'desc' },
    select: { id: true, version_no: true },
  });
  if ((head?.id ?? null) !== content.base_version_id)
    throw versionConflict(
      'The base version is stale; reload the latest version',
      {
        current_version_no: head?.version_no ?? null,
      },
    );
  const created = await tx.faculty_versions.create({
    data: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      stable_id: facultyId,
      version_no: (head?.version_no ?? 0) + 1,
      supersedes_id: head?.id ?? null,
      faculty_name: content.faculty_name,
      faculty_code: content.faculty_code,
      description: content.description,
      intent_id: dto.intent_id,
      intent_digest: digest,
      created_by: scope.actorId,
    },
  });
  await auditTertiary(
    tx,
    scope,
    'faculty.version.created',
    'faculty_version',
    created.id,
    {
      stable_id: facultyId,
      version_no: created.version_no,
      supersedes_id: created.supersedes_id,
    },
  );
  return facultyVersionView(created);
}

/** The transactional body of UniversityFacultyVersionsService.publish. */
export async function publishFacultyVersionInTx(
  tx: Prisma.TransactionClient,
  scope: TertiaryLeafScope,
  facultyId: string,
  versionId: string,
  dto: InstitutionModelVersionPublishDto,
) {
  await lockVersionChain(
    tx,
    'faculty_versions',
    scope.organizationId,
    facultyId,
  );
  const where = {
    id: versionId,
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    stable_id: facultyId,
  };
  const version = await tx.faculty_versions.findFirst({ where });
  if (!version) throw new NotFoundException('Faculty version not found');
  if (version.publication_state === 'published')
    return facultyVersionView(version);
  const head = await tx.faculty_versions.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      stable_id: facultyId,
    },
    orderBy: { version_no: 'desc' },
    select: { id: true },
  });
  if (head?.id !== version.id)
    throw versionConflict('A newer version supersedes this draft');
  const changed = await tx.faculty_versions.updateMany({
    where: { ...where, publication_state: 'draft' },
    data: {
      publication_state: 'published',
      published_at: new Date(),
      published_by: scope.actorId,
    },
  });
  if (changed.count !== 1)
    throw versionConflict('The draft changed concurrently');
  const published = await tx.faculty_versions.findFirstOrThrow({ where });
  await auditTertiary(
    tx,
    scope,
    'faculty.version.published',
    'faculty_version',
    versionId,
    {
      stable_id: facultyId,
      version_no: published.version_no,
      intent_id: dto.intent_id,
    },
  );
  return facultyVersionView(published);
}

/** Retry after response loss returns the same draft; a changed body is 409. */
export async function replayFacultyVersion(
  prisma: PrismaService,
  scope: TertiaryLeafScope,
  intentId: string,
  digest: string,
) {
  const prior = await prisma.faculty_versions.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      intent_id: intentId,
    },
  });
  if (!prior) return null;
  if (prior.intent_digest !== digest) throw tertiaryIntentConflict();
  return facultyVersionView(prior);
}
