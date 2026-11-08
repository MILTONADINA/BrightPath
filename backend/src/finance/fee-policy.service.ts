import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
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
  assertFeePolicyDraftShape,
  FeePolicyDraftShape,
} from './fee-policy-validation.helper';
import {
  assertAcademicYearInTenant,
  assertCohortInScope,
  feePolicyReadScopeWhere,
  feePolicyWriteScopeWhere,
  loadUsableFeeStructures,
} from './fee-policy-scope.helper';

/** Draft-edit authority. Holding it does not confer publication (see FeePolicyPublishService). */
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

    const shape: FeePolicyDraftShape = {
      cohort_grade_level_id: dto.cohort_grade_level_id ?? null,
      cohort_all_grades: dto.cohort_all_grades ?? false,
      currency: dto.currency ?? null,
      due_rule: dto.due_rule ?? null,
      due_offset: dto.due_offset ?? null,
      discount_precedence: dto.discount_precedence ?? [],
      fee_structure_ids: dto.fee_structure_ids ?? [],
    };
    assertFeePolicyDraftShape(shape);
    await loadUsableFeeStructures(this.prisma, tenantId, {
      academic_year_id: dto.academic_year_id,
      organization_id: organizationId,
      fee_structure_ids: shape.fee_structure_ids,
    });

    const id = randomUUID();
    return this.prisma.fee_policy_versions.create({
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
    });
    if (!row) throw new NotFoundException('Fee policy not found');
    return row;
  }

  /** Edits the working draft only. Published versions are never touched. */
  async update(
    userId: string,
    id: string,
    dto: UpdateFeePolicyDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ) {
    const { expected_revision: expectedRevision, ...fields } = dto;
    const draft = await this.prisma.fee_policy_versions.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        status: 'draft',
        ...feePolicyWriteScopeWhere(scope),
      },
    });
    if (!draft) throw new NotFoundException('Fee policy draft not found');
    if (draft.revision !== expectedRevision) {
      throw new ConflictException('Fee policy draft changed; reload and retry');
    }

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
    const merged: FeePolicyDraftShape = {
      cohort_grade_level_id: draft.cohort_grade_level_id,
      cohort_all_grades: draft.cohort_all_grades,
      currency: draft.currency,
      due_rule: draft.due_rule,
      due_offset: draft.due_offset,
      discount_precedence: draft.discount_precedence,
      fee_structure_ids: draft.fee_structure_ids,
      ...patch,
    };
    assertFeePolicyDraftShape(merged);
    if (patch.fee_structure_ids !== undefined) {
      await loadUsableFeeStructures(this.prisma, tenantId, {
        academic_year_id: draft.academic_year_id,
        organization_id: draft.organization_id,
        fee_structure_ids: merged.fee_structure_ids,
      });
    }

    const written = await this.prisma.fee_policy_versions.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        status: 'draft',
        revision: draft.revision,
        ...feePolicyWriteScopeWhere(scope),
      },
      data: {
        ...patch,
        revision: { increment: 1 },
        updated_by: userId,
        // The column has no Prisma @updatedAt (schema parity with the migration),
        // so the write sets it explicitly.
        updated_at: new Date(),
      },
    });
    if (written.count !== 1) {
      throw new ConflictException('Fee policy draft changed; reload and retry');
    }
    return this.findOne(id, scope, tenantId);
  }
}

/** Keeps only fields the caller actually sent, so omitted fields stay unchanged. */
function definedFields<T extends object>(dto: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(dto).filter(([, value]) => value !== undefined),
  ) as Partial<T>;
}
