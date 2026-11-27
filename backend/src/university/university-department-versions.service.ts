import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type {
  InstitutionModelDepartmentVersionCreateDto,
  InstitutionModelVersionPageQueryDto,
  InstitutionModelVersionPublishDto,
} from './dto/university-structure-versions.dto';
import {
  ACADEMIC_STRUCTURE_RULES,
  TERTIARY_CAPABILITY_GRANTS,
  requireTertiaryCapability,
  type AcademicStructureRuleSource,
  type TertiaryCapabilityGrantSource,
} from './university-tertiary-ports';
import {
  departmentVersionView,
  scopedDepartmentLeaf,
  versionCursor,
} from './university-structure-scope.helper';
import {
  assertDepartmentStructure,
  requireStructureRule,
} from './university-department-structure.helper';
import {
  auditTertiary,
  boundedTertiaryLimit,
  isCheckViolation,
  isUniqueViolation,
  lockVersionChain,
  structureRefusal,
  tertiaryIntentConflict,
  tertiaryIntentDigest,
  versionConflict,
  versionPage,
} from './university-structure-versions.helper';
import type { TertiaryLeafScope } from './university-tertiary-scope.helper';

type Capability = Parameters<typeof requireTertiaryCapability>[1]['capability'];

/** features/feature-62 FR-017 / US-62.7: a move or rename is a new linked version; legacy
 * rows and references to earlier versions are never rewritten; a title creates no authority. */
@Injectable()
export class UniversityDepartmentVersionsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(TERTIARY_CAPABILITY_GRANTS)
    private readonly grants: TertiaryCapabilityGrantSource,
    @Inject(ACADEMIC_STRUCTURE_RULES)
    private readonly rules: AcademicStructureRuleSource,
  ) {}

  async createDraft(
    context: UniversityAuthorizationContext,
    departmentId: string,
    dto: InstitutionModelDepartmentVersionCreateDto,
  ) {
    const scope = await scopedDepartmentLeaf(this.prisma, context, departmentId, 'department_version.create');
    await this.require(scope, 'tertiary.structure.department_version.create');
    const rule = await requireStructureRule(this.rules, scope);
    const content = {
      stable_id: departmentId,
      base_version_id: dto.base_version_id ?? null,
      department_name: dto.department_name.trim(),
      department_code: dto.department_code.toUpperCase().trim(),
      description: dto.description?.trim() || null,
      faculty_version_id: dto.faculty_version_id ?? null,
      parent_department_version_id: dto.parent_department_version_id ?? null,
    };
    const digest = tertiaryIntentDigest('department_version.create', scope, content);
    const replay = await this.replay(scope, dto.intent_id, digest);
    if (replay) return replay;
    try {
      return await this.prisma.$transaction(async (tx) => {
        await lockVersionChain(tx, 'department_versions', scope.organizationId, departmentId);
        const head = await tx.department_versions.findFirst({
          where: { tenant_id: scope.tenantId, organization_id: scope.organizationId, stable_id: departmentId },
          orderBy: { version_no: 'desc' },
          select: { id: true, version_no: true },
        });
        if ((head?.id ?? null) !== content.base_version_id)
          throw versionConflict('The base version is stale; reload the latest version', {
            current_version_no: head?.version_no ?? null,
          });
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
        await auditTertiary(tx, scope, head ? 'department.version.moved' : 'department.version.created', 'department_version', created.id, {
          stable_id: departmentId,
          version_no: created.version_no,
          supersedes_id: created.supersedes_id,
          structure_rule_ref: rule.ruleRef,
        });
        return departmentVersionView(created);
      });
    } catch (error) {
      if (isCheckViolation(error))
        throw structureRefusal('The parent chain would form a cycle', 'cycle');
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.replay(scope, dto.intent_id, digest);
      if (raced) return raced;
      throw versionConflict('A concurrent change superseded this base version');
    }
  }

  async publish(
    context: UniversityAuthorizationContext,
    departmentId: string,
    versionId: string,
    dto: InstitutionModelVersionPublishDto,
  ) {
    const scope = await scopedDepartmentLeaf(this.prisma, context, departmentId, 'department_version.publish');
    await this.require(scope, 'tertiary.structure.department_version.publish');
    return this.prisma.$transaction(async (tx) => {
      await lockVersionChain(tx, 'department_versions', scope.organizationId, departmentId);
      const where = { id: versionId, tenant_id: scope.tenantId, organization_id: scope.organizationId, stable_id: departmentId };
      const version = await tx.department_versions.findFirst({ where });
      if (!version) throw new NotFoundException('Department version not found');
      if (version.publication_state === 'published') return departmentVersionView(version);
      const head = await tx.department_versions.findFirst({
        where: { tenant_id: scope.tenantId, organization_id: scope.organizationId, stable_id: departmentId },
        orderBy: { version_no: 'desc' },
        select: { id: true },
      });
      if (head?.id !== version.id) throw versionConflict('A newer version supersedes this draft');
      const changed = await tx.department_versions.updateMany({
        where: { ...where, publication_state: 'draft' },
        data: { publication_state: 'published', published_at: new Date(), published_by: scope.actorId },
      });
      if (changed.count !== 1) throw versionConflict('The draft changed concurrently');
      const published = await tx.department_versions.findFirstOrThrow({ where });
      await auditTertiary(tx, scope, 'department.version.published', 'department_version', versionId, {
        stable_id: departmentId,
        version_no: published.version_no,
        intent_id: dto.intent_id,
      });
      return departmentVersionView(published);
    });
  }

  async history(
    context: UniversityAuthorizationContext,
    departmentId: string,
    query: InstitutionModelVersionPageQueryDto,
  ) {
    const scope = await scopedDepartmentLeaf(this.prisma, context, departmentId, 'department_version.read');
    await this.require(scope, 'tertiary.structure.department_version.read');
    const limit = boundedTertiaryLimit(query.limit);
    const before = versionCursor(query.cursor);
    const rows = await this.prisma.department_versions.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        stable_id: departmentId,
        ...(before ? { version_no: { lt: before } } : {}),
      },
      orderBy: { version_no: 'desc' },
      take: limit + 1,
    });
    return versionPage(rows.map(departmentVersionView), limit);
  }

  private require(scope: TertiaryLeafScope, capability: Capability) {
    return requireTertiaryCapability(this.grants, { tenantId: scope.tenantId, organizationId: scope.organizationId, actorId: scope.actorId, capability });
  }

  private async replay(scope: TertiaryLeafScope, intentId: string, digest: string) {
    const prior = await this.prisma.department_versions.findFirst({
      where: { tenant_id: scope.tenantId, organization_id: scope.organizationId, intent_id: intentId },
    });
    if (!prior) return null;
    if (prior.intent_digest !== digest) throw tertiaryIntentConflict();
    return departmentVersionView(prior);
  }
}
