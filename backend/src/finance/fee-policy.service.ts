import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { resolveFeeStructureCreateOrganization } from './fee-structure-organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateFeePolicyDto,
  FeePolicyListQueryDto,
  UpdateFeePolicyDto,
} from './dto/fee-policy.dto';
import { listFeePolicyPage } from './fee-policy-list.helper';
import {
  FEE_POLICY_NAMES_INCLUDE,
  withFeePolicyNames,
} from './fee-policy-names.helper';
import {
  assertFeePolicyDraftShape,
  definedFields,
  draftShapeFromCreate,
  mergeDraftShape,
} from './fee-policy-validation.helper';
import {
  assertAcademicYearInTenant,
  assertCohortInScope,
  feePolicyReadScopeWhere,
  feePolicyWriteScopeWhere,
  loadUsableFeeStructures,
} from './fee-policy-scope.helper';
import { loadUsableFeeItems } from './fee-policy-items.helper';
import { withDraftPreview } from './fee-policy-lines.helper';
import {
  feePolicyRevisionConflict,
  writeFeePolicyAudit,
} from './fee-policy-publish.helper';

/**
 * BP-FEE-POLICY-DRAFT-001: one scoped, versioned fee-policy draft, kept apart
 * from the individual fee items it references. Draft-edit authority does not
 * confer publication (see FeePolicyPublishService). Every write touches only
 * the `status = 'draft'` row, so a published version is never changed; the
 * database immutability trigger enforces the same rule a second time.
 */
@Injectable()
export class FeePolicyService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    userId: string,
    dto: CreateFeePolicyDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ) {
    const organizationId = await resolveFeeStructureCreateOrganization(
      this.prisma,
      tenantId,
      scope,
      dto.organization_id,
    );
    await assertAcademicYearInTenant(
      this.prisma,
      tenantId,
      dto.academic_year_id,
    );
    await assertCohortInScope(
      this.prisma,
      tenantId,
      scope,
      organizationId,
      dto.cohort_grade_level_id,
    );

    const shape = draftShapeFromCreate(dto);
    assertFeePolicyDraftShape(shape);
    const feeScope = {
      academic_year_id: dto.academic_year_id,
      organization_id: organizationId,
    };
    await loadUsableFeeStructures(this.prisma, tenantId, {
      ...feeScope,
      fee_structure_ids: shape.fee_structure_ids,
    });
    await loadUsableFeeItems(this.prisma, tenantId, feeScope, shape);

    const id = randomUUID();
    return this.prisma.$transaction(async (tx) => {
      const draft = await tx.fee_policy_versions.create({
        data: {
          id,
          tenant_id: tenantId,
          policy_id: id,
          status: 'draft',
          revision: 1,
          organization_id: organizationId,
          academic_year_id: dto.academic_year_id,
          name: dto.name,
          ...shape,
          created_by: userId,
          updated_by: userId,
        },
      });
      await writeFeePolicyAudit(tx, {
        tenantId,
        actorId: userId,
        resourceId: draft.id,
        organizationId: draft.organization_id,
        action: 'finance.fee_policy.draft_created',
      });
      return draft;
    });
  }

  async list(
    query: FeePolicyListQueryDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ) {
    return listFeePolicyPage(this.prisma, query, scope, tenantId);
  }

  async findOne(
    id: string,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ) {
    const row = await this.prisma.fee_policy_versions.findFirst({
      where: { id, tenant_id: tenantId, ...feePolicyReadScopeWhere(scope) },
      include: FEE_POLICY_NAMES_INCLUDE,
    });
    if (!row) throw new NotFoundException('Fee policy not found');
    const [shown] = await withDraftPreview(this.prisma, tenantId, [row]);
    return withFeePolicyNames(shown, scope, tenantId);
  }

  /** Edits the working draft only; prior published interpretation is preserved. */
  async update(
    userId: string,
    id: string,
    dto: UpdateFeePolicyDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ) {
    const { expected_revision: expectedRevision, ...fields } = dto;
    const draftWhere = {
      id,
      tenant_id: tenantId,
      status: 'draft',
      ...feePolicyWriteScopeWhere(scope),
    };
    const draft = await this.prisma.fee_policy_versions.findFirst({
      where: draftWhere,
    });
    if (!draft) throw new NotFoundException('Fee policy draft not found');
    if (draft.revision !== expectedRevision) throw feePolicyRevisionConflict();

    const patch = definedFields(fields);
    if (patch.cohort_grade_level_id !== undefined) {
      await assertCohortInScope(
        this.prisma,
        tenantId,
        scope,
        draft.organization_id,
        patch.cohort_grade_level_id,
      );
    }
    const merged = mergeDraftShape(draft, patch);
    assertFeePolicyDraftShape(merged);
    if (patch.fee_structure_ids !== undefined) {
      await loadUsableFeeStructures(this.prisma, tenantId, {
        academic_year_id: draft.academic_year_id,
        organization_id: draft.organization_id,
        fee_structure_ids: merged.fee_structure_ids,
      });
    }
    // Any edit can break the item rule, so the merged draft is checked whole.
    await loadUsableFeeItems(this.prisma, tenantId, draft, merged);

    await this.prisma.$transaction(async (tx) => {
      // Optimistic check: the revision predicate makes a concurrent edit lose.
      const written = await tx.fee_policy_versions.updateMany({
        where: { ...draftWhere, revision: draft.revision },
        data: {
          ...patch,
          revision: { increment: 1 },
          updated_by: userId,
          // No Prisma @updatedAt on this column (migration parity).
          updated_at: new Date(),
        },
      });
      if (written.count !== 1) throw feePolicyRevisionConflict();
      await writeFeePolicyAudit(tx, {
        tenantId,
        actorId: userId,
        resourceId: id,
        organizationId: draft.organization_id,
        action: 'finance.fee_policy.draft_updated',
      });
    });
    // The mutation returns the bare row: the names belong to the reads only.
    const updated = await this.prisma.fee_policy_versions.findFirst({
      where: { id, tenant_id: tenantId, ...feePolicyReadScopeWhere(scope) },
    });
    if (!updated) throw new NotFoundException('Fee policy not found');
    return updated;
  }
}
