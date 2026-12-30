import { Inject, Injectable } from '@nestjs/common';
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
import { requireStructureRule } from './university-department-structure.helper';
import {
  createDepartmentDraftInTx,
  publishDepartmentVersionInTx,
  replayDepartmentVersion,
} from './university-department-versions-write.helper';
import {
  boundedTertiaryLimit,
  isCheckViolation,
  isUniqueViolation,
  structureRefusal,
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
    const scope = await scopedDepartmentLeaf(
      this.prisma,
      context,
      departmentId,
      'department_version.create',
    );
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
    const digest = tertiaryIntentDigest(
      'department_version.create',
      scope,
      content,
    );
    const replay = await replayDepartmentVersion(
      this.prisma,
      scope,
      dto.intent_id,
      digest,
    );
    if (replay) return replay;
    try {
      return await this.prisma.$transaction((tx) =>
        createDepartmentDraftInTx(
          tx,
          scope,
          rule,
          departmentId,
          content,
          dto,
          digest,
        ),
      );
    } catch (error) {
      if (isCheckViolation(error))
        throw structureRefusal('The parent chain would form a cycle', 'cycle');
      if (!isUniqueViolation(error)) throw error;
      const raced = await replayDepartmentVersion(
        this.prisma,
        scope,
        dto.intent_id,
        digest,
      );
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
    const scope = await scopedDepartmentLeaf(
      this.prisma,
      context,
      departmentId,
      'department_version.publish',
    );
    await this.require(scope, 'tertiary.structure.department_version.publish');
    return this.prisma.$transaction((tx) =>
      publishDepartmentVersionInTx(tx, scope, departmentId, versionId, dto),
    );
  }

  async history(
    context: UniversityAuthorizationContext,
    departmentId: string,
    query: InstitutionModelVersionPageQueryDto,
  ) {
    const scope = await scopedDepartmentLeaf(
      this.prisma,
      context,
      departmentId,
      'department_version.read',
    );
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
    return requireTertiaryCapability(this.grants, {
      tenantId: scope.tenantId,
      organizationId: scope.organizationId,
      actorId: scope.actorId,
      capability,
      secondFactorVerified: scope.secondFactorVerified,
      impersonated: scope.impersonated,
    });
  }
}
