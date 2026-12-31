import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { refuseDerivedRow } from '../common/academic-derived-row.helper';
import { withFeeCatalogLock } from '../finance/fee-catalog-lock.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  assertScopeCoversOrganization,
  requiredOrganizationRecordScopeWhere,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';

type GradeOrganizationInput =
  Prisma.grade_levelsUncheckedUpdateInput['organization_id'];

export function requestedGradeOrganization(
  value: GradeOrganizationInput,
): string | null | undefined {
  if (value === undefined || value === null || typeof value === 'string') {
    return value;
  }
  if (typeof value === 'object' && 'set' in value) {
    const requested = (value as { set?: unknown }).set;
    if (
      requested === undefined ||
      requested === null ||
      typeof requested === 'string'
    ) {
      return requested;
    }
  }
  throw new BadRequestException('Invalid grade-level organization update');
}

export async function updateGradeLevelWithFeeGuard(
  prisma: PrismaService,
  args: {
    id: string;
    tenantId: string;
    actorUserId: string;
    requestedOrganization: string | null | undefined;
    data: Prisma.grade_levelsUncheckedUpdateInput;
    scope: ActorOrganizationScope;
  },
) {
  if (args.requestedOrganization === undefined) {
    return prisma.$transaction(async (tx) => {
      const held = await tx.grade_levels.findFirst({
        where: {
          id: args.id,
          tenant_id: args.tenantId,
          ...requiredOrganizationRecordScopeWhere(args.scope),
        },
        select: { source_record: true },
      });
      refuseDerivedRow(held?.source_record);
      const changed = await tx.grade_levels.updateMany({
        where: {
          id: args.id,
          tenant_id: args.tenantId,
          ...requiredOrganizationRecordScopeWhere(args.scope),
        },
        data: args.data,
      });
      if (changed.count !== 1) {
        throw new NotFoundException('Grade level not found');
      }
      const row = await tx.grade_levels.findFirst({
        where: { id: args.id, tenant_id: args.tenantId },
      });
      if (!row) throw new NotFoundException('Grade level not found');
      return row;
    });
  }

  const outcome = await withFeeCatalogLock(
    prisma,
    args.tenantId,
    async (tx) => {
      const current = await tx.grade_levels.findFirst({
        where: {
          id: args.id,
          tenant_id: args.tenantId,
          ...requiredOrganizationRecordScopeWhere(args.scope),
        },
        select: { id: true, organization_id: true, source_record: true },
      });
      if (
        !current ||
        !scopeCoversOrganization(args.scope, current.organization_id)
      ) {
        throw new NotFoundException('Grade level not found');
      }
      refuseDerivedRow(current.source_record);
      assertScopeCoversOrganization(
        args.scope,
        args.requestedOrganization,
        'the target grade-level school',
      );
      if (args.requestedOrganization !== null) {
        const target = await tx.organizations.findFirst({
          where: {
            id: args.requestedOrganization,
            tenant_id: args.tenantId,
          },
          select: { id: true },
        });
        if (!target) throw new NotFoundException('Organization not found');
      }
      if (current.organization_id !== args.requestedOrganization) {
        const dependants = await tx.fee_structures.count({
          where: {
            tenant_id: args.tenantId,
            grade_level_id: args.id,
            deleted_at: null,
          },
        });
        if (dependants > 0) {
          return {
            dependants,
            existingOrganization: current.organization_id,
          };
        }
      }
      const changed = await tx.grade_levels.updateMany({
        where: {
          id: args.id,
          tenant_id: args.tenantId,
          organization_id: current.organization_id,
        },
        data: args.data,
      });
      if (changed.count !== 1) {
        throw new ConflictException(
          'Grade level changed concurrently; retry the update',
        );
      }
      const row = await tx.grade_levels.findFirst({
        where: { id: args.id, tenant_id: args.tenantId },
      });
      if (!row) throw new NotFoundException('Grade level not found');
      return { row };
    },
  );
  if ('dependants' in outcome) {
    await prisma.audit_logs.create({
      data: {
        tenant_id: args.tenantId,
        user_id: args.actorUserId,
        action: 'grade_level.reparent_denied',
        resource_type: 'grade_level',
        resource_id: args.id,
        status: 'denied',
        changes: {
          from_organization_id: outcome.existingOrganization,
          to_organization_id: args.requestedOrganization,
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
