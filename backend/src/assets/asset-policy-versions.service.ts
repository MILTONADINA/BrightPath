import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveAssetCapability } from './asset-capability.helper';
import {
  assertPolicySchool,
  policyListSchoolFilter,
} from './asset-policy-scope.helper';
import { publishPolicyVersion } from './asset-policy-version.helper';
import {
  assertKnownClass,
  declareApprovalWorkflow,
} from './asset-approval-declaration.helper';
import {
  AssetApprovalDeclarationDto,
  AssetPolicyListQueryDto,
  AssetPolicyVersionDto,
} from './dto/asset-policy-versions.dto';

/**
 * FR-002 and FR-013: immutable category policy versions and per-class approval
 * declarations. Every method resolves the caller's tenant and school scope for
 * one named capability first, then works only inside it.
 */
@Injectable()
export class AssetPolicyVersionsService {
  constructor(private readonly prisma: PrismaService) {}

  async publishVersion(
    userId: string,
    categoryId: string,
    dto: AssetPolicyVersionDto,
  ) {
    const ctx = await resolveAssetCapability(
      this.prisma,
      userId,
      'asset.category.policy.publish',
    );
    await assertPolicySchool(
      this.prisma,
      ctx.tenantId,
      ctx.scope,
      dto.organizationId,
    );
    return publishPolicyVersion(this.prisma, ctx, userId, categoryId, dto);
  }

  async listVersions(
    userId: string,
    categoryId: string,
    query: AssetPolicyListQueryDto,
  ) {
    const ctx = await resolveAssetCapability(
      this.prisma,
      userId,
      'asset.category.policy.publish',
    );
    if (query.organizationId) {
      await assertPolicySchool(
        this.prisma,
        ctx.tenantId,
        ctx.scope,
        query.organizationId,
      );
    }
    const category = await this.prisma.asset_categories.findFirst({
      where: { id: categoryId, tenant_id: ctx.tenantId },
      select: { id: true },
    });
    if (!category) throw new NotFoundException('Asset category not found');
    const limit = query.limit ?? 25;
    const rows = await this.prisma.asset_class_policy_versions.findMany({
      where: {
        tenant_id: ctx.tenantId,
        category_id: categoryId,
        ...policyListSchoolFilter(ctx.scope, query.organizationId),
        version_no: { gt: query.afterVersion ?? 0 },
      },
      orderBy: [{ version_no: 'asc' }, { id: 'asc' }],
      take: limit + 1,
    });
    const data = rows.slice(0, limit);
    return {
      data,
      meta: {
        limit,
        hasMore: rows.length > limit,
        nextAfterVersion:
          rows.length > limit
            ? (data[data.length - 1]?.version_no ?? null)
            : null,
      },
    };
  }

  async declareApproval(
    userId: string,
    classCode: string,
    dto: AssetApprovalDeclarationDto,
  ) {
    const ctx = await resolveAssetCapability(
      this.prisma,
      userId,
      'asset.class.approval.declare',
    );
    await assertPolicySchool(
      this.prisma,
      ctx.tenantId,
      ctx.scope,
      dto.organizationId,
    );
    return declareApprovalWorkflow(this.prisma, ctx, userId, classCode, dto);
  }

  async listApprovals(
    userId: string,
    classCode: string,
    query: AssetPolicyListQueryDto,
  ) {
    assertKnownClass(classCode);
    const ctx = await resolveAssetCapability(
      this.prisma,
      userId,
      'asset.class.approval.declare',
    );
    if (query.organizationId) {
      await assertPolicySchool(
        this.prisma,
        ctx.tenantId,
        ctx.scope,
        query.organizationId,
      );
    }
    const limit = query.limit ?? 25;
    const rows = await this.prisma.asset_class_approval_declarations.findMany({
      where: {
        tenant_id: ctx.tenantId,
        class_code: classCode,
        ...policyListSchoolFilter(ctx.scope, query.organizationId),
        version_no: { gt: query.afterVersion ?? 0 },
      },
      orderBy: [{ version_no: 'asc' }, { id: 'asc' }],
      take: limit + 1,
    });
    const data = rows.slice(0, limit);
    return {
      data,
      meta: {
        limit,
        hasMore: rows.length > limit,
        nextAfterVersion:
          rows.length > limit
            ? (data[data.length - 1]?.version_no ?? null)
            : null,
      },
    };
  }
}
