import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import {
  assertScopeCoversOrganization,
  resolveActorCapabilityOrganizationScope,
  scopeCoversRecordOrganization,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';
import type { BulkInvoiceDto } from './dto/bulk-invoice.dto';

export const BULK_INVOICE_ROLES = ['admin', 'finance', 'bursar'] as const;

export type BulkFeeStructure = {
  id: string;
  name: string;
  amount: unknown;
  academic_year_id: string;
  organization_id: string | null;
};

export async function resolveBulkInvoicePreflight(args: {
  prisma: PrismaService;
  tenantId: string;
  userId: string;
  dto: BulkInvoiceDto;
  authorizedRoleRows?: readonly ActorRoleRow[];
}): Promise<{
  structures: BulkFeeStructure[];
  currency: string;
}> {
  const { prisma, tenantId, userId, dto } = args;
  const studentIds = [...new Set(dto.studentIds)];
  const feeIds = [...new Set(dto.feeStructureIds)];
  if (
    studentIds.length === 0 ||
    studentIds.length !== dto.studentIds.length ||
    feeIds.length === 0 ||
    feeIds.length !== dto.feeStructureIds.length
  ) {
    throw new BadRequestException(
      'Student and fee selections must be non-empty and contain unique IDs',
    );
  }

  const scope = args.authorizedRoleRows?.length
    ? scopeFromRoleRows(args.authorizedRoleRows)
    : await resolveActorCapabilityOrganizationScope(
        prisma,
        tenantId,
        userId,
        BULK_INVOICE_ROLES,
      );
  const [academicYear, term, structures, students, currency] =
    await Promise.all([
      prisma.academic_years.findFirst({
        where: { id: dto.academicYearId, tenant_id: tenantId },
        select: { id: true },
      }),
      dto.termId
        ? prisma.terms.findFirst({
            where: {
              id: dto.termId,
              tenant_id: tenantId,
              academic_year_id: dto.academicYearId,
            },
            select: { id: true },
          })
        : Promise.resolve({ id: null }),
      prisma.fee_structures.findMany({
        where: {
          id: { in: feeIds },
          tenant_id: tenantId,
          is_active: true,
          deleted_at: null,
        },
        select: {
          id: true,
          name: true,
          amount: true,
          academic_year_id: true,
          organization_id: true,
        },
        take: feeIds.length,
      }),
      prisma.students.findMany({
        where: {
          id: { in: studentIds },
          tenant_id: tenantId,
          deleted_at: null,
        },
        select: { id: true, organization_id: true },
        take: studentIds.length,
      }),
      resolveTenantCurrency(prisma, tenantId),
    ]);

  if (!academicYear) throw new NotFoundException('Academic year not found');
  if (dto.termId && !term) {
    throw new BadRequestException(
      'Term does not belong to the selected academic year',
    );
  }
  if (
    structures.length !== feeIds.length ||
    structures.some(
      (structure) => structure.academic_year_id !== dto.academicYearId,
    )
  ) {
    throw new BadRequestException(
      'Every selected fee must be active and belong to the academic year',
    );
  }
  if (students.length !== studentIds.length) {
    throw new NotFoundException('One or more students were not found');
  }

  for (const student of students) {
    assertScopeCoversOrganization(
      scope,
      student.organization_id,
      'the invoice student school',
    );
    for (const structure of structures) {
      if (!scopeCoversRecordOrganization(scope, structure.organization_id)) {
        throw new BadRequestException(
          'A selected fee is outside your authorized school scope',
        );
      }
      if (
        structure.organization_id !== null &&
        structure.organization_id !== student.organization_id
      ) {
        throw new BadRequestException(
          'A school-specific fee cannot be applied to another school student',
        );
      }
    }
  }
  return { structures, currency: currency.toUpperCase() };
}
