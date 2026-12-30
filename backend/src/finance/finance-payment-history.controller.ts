import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { RelationshipReadPurposes } from '../common/guards/relationship-read-purposes.decorator';
import { payerAwarePaymentHistory } from './finance-payer-read-filter.helper';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import {
  toPaymentHistoryItem,
  type PaymentHistoryItem,
} from './payment-history.util';
import { paymentOrganizationWhere } from './finance-organization-scope.helper';
import { PaymentHistoryQueryDto } from './dto/payment-history-query.dto';
import { assertFinanceCohortRelationIntegrity } from './finance-relation-integrity-preflight.helper';
import { financeForbidden } from './finance-refusal';

/**
 * Parent/student-facing payment-history timeline.
 *
 * Lives on the student-scoped `students/:studentId/payments` path (NOT the
 * admin-only `payments/:id` list) so ParentChildGuard can verify the caller is
 * the student themselves or a linked guardian before any rows are returned.
 * The distinct path also avoids the `payments/:id` ParseUUIDPipe collision.
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancePaymentHistoryController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('students/:studentId/payments')
  @UseGuards(ParentChildGuard)
  // FR-021 (P3 P-02): a live payer purpose sees only its delegated settlements.
  @RelationshipReadPurposes('guardian', 'payer')
  @ApiOperation({ summary: 'Payment-history timeline for a student' })
  @Roles(
    UserRole.ADMIN,
    UserRole.FINANCE,
    UserRole.BURSAR,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  async getStudentPaymentHistory(
    @Request() req: RoleScopedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: PaymentHistoryQueryDto,
  ): Promise<{
    success: true;
    data: PaymentHistoryItem[];
    meta: {
      total: number;
      limit: number;
      hasMore: boolean;
      nextCursor: string | null;
    };
  }> {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw financeForbidden('Tenant not found');
    const limit = query.limit ?? 20;
    const cursor = decodeCreatedAtCursor(query.after);
    const where: Prisma.paymentsWhereInput = {
      tenant_id: tenantId,
      student_id: studentId,
      deleted_at: null,
      ...(query.invoiceId ? { invoice_id: query.invoiceId } : {}),
      ...paymentOrganizationWhere(req.organizationScope, tenantId),
    };
    const [rows, total] = await this.prisma.$transaction(
      async (tx) => {
        await assertFinanceCohortRelationIntegrity(tx, {
          tenantId,
          context: 'Student payment history',
          actorScope: req.organizationScope,
          paymentFilter: Prisma.sql`
            AND integrity_base_payment.student_id = ${studentId}::uuid
            ${query.invoiceId ? Prisma.sql`AND integrity_base_payment.invoice_id = ${query.invoiceId}::uuid` : Prisma.empty}
          `,
        });
        return Promise.all([
          tx.payments.findMany({
            where,
            ...createdAtCursorArgs(cursor),
            take: limit + 1,
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
            include: { students: true, invoices: true },
          }),
          tx.payments.count({ where }),
        ]);
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
        timeout: 10_000,
      },
    );
    const page = payerAwarePaymentHistory(
      toCursorPage(rows, limit, total),
      req,
    );
    return {
      success: true,
      data: page.data.map(toPaymentHistoryItem),
      meta: page.meta,
    };
  }
}
