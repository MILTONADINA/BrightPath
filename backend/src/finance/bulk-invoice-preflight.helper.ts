import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import {
  resolveActorCapabilityOrganizationScope,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';
import type { BulkInvoiceDto } from './dto/bulk-invoice.dto';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { readCompleteSet } from '../common/complete-read.helper';
import {
  assertBulkInvoiceApplicability,
  type BulkFeeStructure,
} from './bulk-invoice-applicability.helper';

export const BULK_INVOICE_ROLES = ['admin', 'finance', 'bursar'] as const;

export type { BulkFeeStructure } from './bulk-invoice-applicability.helper';

export async function resolveBulkInvoicePreflight(args: {
  prisma: PrismaService;
  tenantId: string;
  userId: string;
  dto: BulkInvoiceDto;
  authorizedRoleRows?: readonly ActorRoleRow[];
}): Promise<{
  structures: BulkFeeStructure[];
  currency: string;
  scope: ReturnType<typeof scopeFromRoleRows>;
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
          grade_level_id: true,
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

  const needsGradeProof = structures.some(
    (structure) => structure.grade_level_id != null,
  );
  const enrollments = needsGradeProof
    ? await readCompleteSet(
        'bulk invoice live enrollment applicability',
        (take, cursorId) =>
          prisma.student_enrollments.findMany({
            where: {
              tenant_id: tenantId,
              student_id: { in: studentIds },
              academic_year_id: dto.academicYearId,
              ...(dto.termId ? { term_id: dto.termId } : {}),
              status: { in: ENROLLED_STATUSES },
              deleted_at: null,
            },
            select: { id: true, student_id: true, grade_level_id: true },
            orderBy: { id: 'asc' },
            take,
            ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
          }),
        { pageSize: 200, ceiling: 5_000 },
      )
    : [];
  assertBulkInvoiceApplicability({ scope, students, structures, enrollments });
  return { structures, currency: currency.toUpperCase(), scope };
}
