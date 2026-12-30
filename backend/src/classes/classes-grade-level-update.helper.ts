import {
  ConflictException,
  ForbiddenException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { refuseDerivedRow } from '../common/academic-derived-row.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import { requestedGradeOrganization } from '../academic/grade-level-reparent.helper';
import { withFeeCatalogLock } from '../finance/fee-catalog-lock.helper';

const logger = new Logger('ClassesGradeLevelUpdate');

/** W2-10a / INV-TENANCY-002: authorize the source, not just its replacement. */
export async function updateScopedClassGradeLevel(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  data: Prisma.grade_levelsUncheckedUpdateInput,
  actorUserId: string,
  scope: ActorOrganizationScope,
) {
  const requestedOrganization = requestedGradeOrganization(
    data.organization_id,
  );
  const outcome = await withFeeCatalogLock(prisma, tenantId, async (tx) => {
    // Unlike list visibility, mutation authority never includes NULL-school
    // content for a school-scoped actor. Read only after the shared fee lock.
    const current = await tx.grade_levels.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...requiredOrganizationRecordScopeWhere(scope),
      },
      select: { id: true, organization_id: true, source_record: true },
    });
    if (!current) {
      logger.warn(
        'Grade-level update denied: target unavailable in actor scope',
      );
      throw new NotFoundException('Grade level not found');
    }
    refuseDerivedRow(current.source_record);
    if (requestedOrganization !== undefined) {
      if (!scopeCoversOrganization(scope, requestedOrganization)) {
        logger.warn(
          'Grade-level update denied: destination outside actor scope',
        );
        throw new ForbiddenException(
          'Your role is not scoped to the target grade-level school',
        );
      }
      if (requestedOrganization !== null) {
        const target = await tx.organizations.findFirst({
          where: { id: requestedOrganization, tenant_id: tenantId },
          select: { id: true },
        });
        if (!target) throw new NotFoundException('Organization not found');
      }
      if (current.organization_id !== requestedOrganization) {
        const dependants = await tx.fee_structures.count({
          where: { tenant_id: tenantId, grade_level_id: id, deleted_at: null },
        });
        if (dependants > 0) {
          return { dependants, existingOrganization: current.organization_id };
        }
      }
    }
    // Bind every write, including name-only patches, to the authorized source
    // school so a concurrent reparent cannot turn the lookup into authority.
    const changed = await tx.grade_levels.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        organization_id: current.organization_id,
      },
      data,
    });
    if (changed.count !== 1) {
      throw new ConflictException(
        'Grade level changed concurrently; retry the update',
      );
    }
    const row = await tx.grade_levels.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!row) throw new NotFoundException('Grade level not found');
    return { row };
  });
  // Keep the denial audit outside the transaction that refused the reparent,
  // matching the academic route's fee guard and retaining its audit contract.
  if ('dependants' in outcome) {
    await prisma.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: actorUserId,
        action: 'grade_level.reparent_denied',
        resource_type: 'grade_level',
        resource_id: id,
        status: 'denied',
        changes: {
          from_organization_id: outcome.existingOrganization,
          to_organization_id: requestedOrganization,
          fee_structure_dependants: outcome.dependants,
        },
      },
    });
    throw new ConflictException(
      'A grade level referenced by fee structures cannot move schools',
    );
  }
  return outcome.row;
}
