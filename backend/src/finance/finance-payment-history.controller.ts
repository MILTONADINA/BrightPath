import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Request,
  ParseUUIDPipe,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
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

interface AuthenticatedRequest {
  user: { sub: string; tenant_id?: string };
}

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
  @ApiOperation({ summary: 'Payment-history timeline for a student' })
  @Roles(
    UserRole.ADMIN,
    UserRole.FINANCE,
    UserRole.BURSAR,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  async getStudentPaymentHistory(
    @Request() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query('invoiceId', new ParseUUIDPipe({ optional: true }))
    invoiceId?: string,
    @Query('limit') rawLimit?: string,
    @Query('after') after?: string,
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
    if (!tenantId) throw new ForbiddenException('Tenant not found');
    const limit = rawLimit === undefined ? 20 : Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException(
        'limit must be an integer between 1 and 100',
      );
    }
    const cursor = decodeCreatedAtCursor(after);
    const where: Prisma.paymentsWhereInput = {
      tenant_id: tenantId,
      student_id: studentId,
      deleted_at: null,
      ...(invoiceId ? { invoice_id: invoiceId } : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.payments.findMany({
        where,
        ...createdAtCursorArgs(cursor),
        take: limit + 1,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        include: { students: true, invoices: true },
      }),
      this.prisma.payments.count({ where }),
    ]);
    const page = toCursorPage(rows, limit, total);
    return {
      success: true,
      data: page.data.map(toPaymentHistoryItem),
      meta: page.meta,
    };
  }
}
