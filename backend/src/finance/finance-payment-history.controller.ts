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
import { PaymentsService } from './payments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PaymentHistoryQueryDto } from './dto/payment-history-query.dto';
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
  constructor(private readonly paymentService: PaymentsService) {}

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
    @Query() query: PaymentHistoryQueryDto,
  ): Promise<PaymentHistoryItem[]> {
    // findAll is tenant-scoped (deleted_at:null, take:100) off req.user.sub.
    const payments = await this.paymentService.findAll(req.user.sub, studentId);
    const rows = query.invoiceId
      ? payments.filter((p) => p.invoice_id === query.invoiceId)
      : payments;
    const limit = Math.min(Math.max(query.limit ?? 20, 1), 100);
    return rows.slice(0, limit).map(toPaymentHistoryItem);
  }
}
