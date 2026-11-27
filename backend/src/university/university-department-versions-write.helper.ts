import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  InstitutionModelDepartmentVersionCreateDto,
  InstitutionModelVersionPublishDto,
} from './dto/university-structure-versions.dto';
import { departmentVersionView } from './university-structure-scope.helper';
import {
  assertDepartmentStructure,
  type requireStructureRule,
} from './university-department-structure.helper';
import {
  auditTertiary,
  lockVersionChain,
  tertiaryIntentConflict,
  versionConflict,
} from './university-structure-versions.helper';
import type { TertiaryLeafScope } from './university-tertiary-scope.helper';

/** The normalized draft content UniversityDepartmentVersionsService.createDraft digests. */
export interface DepartmentDraftContent {
  stable_id: string;
  base_version_id: string | null;
  department_name: string;
  department_code: string;
  description: string | null;
  faculty_version_id: string | null;
  parent_department_version_id: string | null;
}

type StructureRule = Awaited<ReturnType<typeof requireStructureRule>>;

/** The transactional body of UniversityDepartmentVersionsService.createDraft. */
export async function createDepartmentDraftInTx(
  tx: Prisma.TransactionClient,
  scope: TertiaryLeafScope,
  rule: StructureRule,
  departmentId: string,
  content: DepartmentDraftContent,
  dto: InstitutionModelDepartmentVersionCreateDto,
  digest: string,
) {
  await lockVersionChain(
    tx,
    'department_versions',
    scope.organizationId,
    departmentId,
  );
  const head = await tx.department_versions.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      stable_id: departmentId,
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
  await assertDepartmentStructure(tx, scope, rule, {
    departmentStableId: departmentId,
    facultyVersionId: content.faculty_version_id,
    parentDepartmentVersionId: content.parent_department_version_id,
  });
  const created = await tx.department_versions.create({
    data: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      stable_id: departmentId,
      version_no: (head?.version_no ?? 0) + 1,
      supersedes_id: head?.id ?? null,
      department_name: content.department_name,
      department_code: content.department_code,
      description: content.description,
      structure_model: rule.model,
      structure_rule_ref: rule.ruleRef,
      faculty_version_id: content.faculty_version_id,
      parent_department_version_id: content.parent_department_version_id,
      intent_id: dto.intent_id,
      intent_digest: digest,
      created_by: scope.actorId,
    },
  });
  await auditTertiary(
    tx,
    scope,
    head ? 'department.version.moved' : 'department.version.created',
    'department_version',
    created.id,
    {
      stable_id: departmentId,
      version_no: created.version_no,
      supersedes_id: created.supersedes_id,
      structure_rule_ref: rule.ruleRef,
    },
  );
  return departmentVersionView(created);
}

/** The transactional body of UniversityDepartmentVersionsService.publish. */
export async function publishDepartmentVersionInTx(
  tx: Prisma.TransactionClient,
  scope: TertiaryLeafScope,
  departmentId: string,
  versionId: string,
  dto: InstitutionModelVersionPublishDto,
) {
  await lockVersionChain(
    tx,
    'department_versions',
    scope.organizationId,
    departmentId,
  );
  const where = {
    id: versionId,
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    stable_id: departmentId,
  };
  const version = await tx.department_versions.findFirst({ where });
  if (!version) throw new NotFoundException('Department version not found');
  if (version.publication_state === 'published')
    return departmentVersionView(version);
  const head = await tx.department_versions.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      stable_id: departmentId,
    },
    orderBy: { version_no: 'desc' },
    select: { id: true },
  });
  if (head?.id !== version.id)
    throw versionConflict('A newer version supersedes this draft');
  const changed = await tx.department_versions.updateMany({
    where: { ...where, publication_state: 'draft' },
    data: {
      publication_state: 'published',
      published_at: new Date(),
      published_by: scope.actorId,
    },
  });
  if (changed.count !== 1)
    throw versionConflict('The draft changed concurrently');
  const published = await tx.department_versions.findFirstOrThrow({ where });
  await auditTertiary(
    tx,
    scope,
    'department.version.published',
    'department_version',
    versionId,
    {
      stable_id: departmentId,
      version_no: published.version_no,
      intent_id: dto.intent_id,
    },
  );
  return departmentVersionView(published);
}

/** An intent replay: the prior department version for the same intent, or a conflict. */
export async function replayDepartmentVersion(
  prisma: PrismaService,
  scope: TertiaryLeafScope,
  intentId: string,
  digest: string,
) {
  const prior = await prisma.department_versions.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      intent_id: intentId,
    },
  });
  if (!prior) return null;
  if (prior.intent_digest !== digest) throw tertiaryIntentConflict();
  return departmentVersionView(prior);
}
