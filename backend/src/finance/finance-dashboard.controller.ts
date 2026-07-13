import {
  Controller,
  Get,
  Patch,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { Request } from 'express';
import { FinanceDashboardService } from './finance-dashboard.service';
import { InvoicesService } from './invoices.service';
import { PaymentsService } from './payments.service';
import { MarkInstallmentPaidDto } from './dto/mark-installment-paid.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const READ_ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
  UserRole.PRINCIPAL,
];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceDashboardController {
  constructor(
    private readonly dashboard: FinanceDashboardService,
    private readonly invoices: InvoicesService,
    private readonly payments: PaymentsService,
  ) {}

  private sub(req: Request): string {
    return req.user?.sub ?? '';
  }

  @Get('collection/by-grade')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Fee collection grouped by grade' })
  collectionByGrade(@Req() req: Request) {
    return this.invoices.getCollectionByGrade(this.sub(req));
  }

  @Get('overdue-fees')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Overdue fees count + outstanding total' })
  overdueFees(@Req() req: Request) {
    return this.dashboard.getOverdueFees(this.sub(req));
  }

  @Get('payment-plans')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Payment plans (optionally for a student)' })
  @ApiQuery({ name: 'studentId', required: false })
  paymentPlans(@Req() req: Request, @Query('studentId') studentId?: string) {
    return this.payments.findPaymentPlans(this.sub(req), studentId);
  }

  @Get('payment-plans/detailed')
  @Roles(...READ_ROLES)
  @ApiOperation({
    summary: 'Payment plans with student + installment schedule',
  })
  paymentPlansDetailed(@Req() req: Request) {
    return this.payments.findDetailedPaymentPlans(this.sub(req));
  }

  @Patch('payment-plans/:planId/installments/:installmentId')
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  @ApiOperation({ summary: 'Record an installment payment (mark paid)' })
  @ApiParam({ name: 'planId', format: 'uuid' })
  @ApiParam({ name: 'installmentId', format: 'uuid' })
  recordInstallmentPayment(
    @Req() req: Request,
    @Param('planId', ParseUUIDPipe) planId: string,
    @Param('installmentId', ParseUUIDPipe) installmentId: string,
    @Body() _dto: MarkInstallmentPaidDto,
  ) {
    return this.payments.markInstallmentPaid(
      this.sub(req),
      planId,
      installmentId,
    );
  }

  @Get('students/:studentId/fees/detailed')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Detailed per-student fees' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  studentFeesDetailed(
    @Req() req: Request,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.dashboard.getStudentFeesDetailed(this.sub(req), studentId);
  }

  @Get('students/:studentId/fees')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Per-student fee list' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  studentFees(
    @Req() req: Request,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.dashboard.getStudentFees(this.sub(req), studentId);
  }

  @Get('users/:userId/organization')
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: "A user's organization (school) id" })
  @ApiParam({ name: 'userId', format: 'uuid' })
  userOrganization(
    @Req() req: Request,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    return this.dashboard.getUserOrganization(this.sub(req), userId);
  }
}
