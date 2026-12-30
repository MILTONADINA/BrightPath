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
  ApiOkResponse,
  ApiParam,
  ApiQuery,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { FinanceDashboardService } from './finance-dashboard.service';
import { InvoicesService } from './invoices.service';
import { PaymentsService } from './payments.service';
import { MarkInstallmentPaidDto } from './dto/mark-installment-paid.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PaymentPlanPageQueryDto } from './dto/payment-plan-page-query.dto';
import { PaymentPlanDetailedPageResponseDto } from './dto/payment-plan-detailed-response.dto';
import { PaymentPlanSummaryResponseDto } from './dto/payment-plan-summary-response.dto';
import { requireActorId } from '../common/require-actor-id';
import { LegacyFinanceWriterRoute } from '../finance-adjustments/legacy/legacy-finance-writer.decorator';

const READ_ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
  UserRole.PRINCIPAL,
];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceDashboardController {
  constructor(
    private readonly dashboard: FinanceDashboardService,
    private readonly invoices: InvoicesService,
    private readonly payments: PaymentsService,
  ) {}

  @Get('collection/by-grade')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Fee collection grouped by grade' })
  collectionByGrade(@Req() req: RoleScopedRequest) {
    return this.invoices.getCollectionByGrade(
      requireActorId(req.user?.sub),
      req.organizationScope,
    );
  }
  @Get('overdue-fees')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Overdue fees count + outstanding total' })
  overdueFees(@Req() req: RoleScopedRequest) {
    return this.dashboard.getOverdueFees(
      requireActorId(req.user?.sub),
      req.organizationScope,
    );
  }
  @Get('payment-plans')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Payment plans (optionally for a student)' })
  @ApiOkResponse({ type: PaymentPlanSummaryResponseDto, isArray: true })
  @ApiQuery({ name: 'studentId', required: false })
  paymentPlans(
    @Req() req: RoleScopedRequest,
    @Query('studentId') studentId?: string,
  ) {
    return this.payments.findPaymentPlans(
      requireActorId(req.user?.sub),
      studentId,
      req.organizationScope,
    );
  }

  @Get('payment-plans/detailed')
  @Roles(...READ_ROLES)
  @ApiOperation({
    summary: 'Payment plans with student + installment schedule',
  })
  @ApiOkResponse({ type: PaymentPlanDetailedPageResponseDto })
  paymentPlansDetailed(
    @Req() req: RoleScopedRequest,
    @Query() query: PaymentPlanPageQueryDto,
  ) {
    return this.payments.findDetailedPaymentPlans(
      requireActorId(req.user?.sub),
      req.organizationScope,
      query,
    );
  }

  @Patch('payment-plans/:planId/installments/:installmentId')
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  @ApiOperation({ summary: 'Record an installment payment (mark paid)' })
  @ApiParam({ name: 'planId', format: 'uuid' })
  @ApiParam({ name: 'installmentId', format: 'uuid' })
  @LegacyFinanceWriterRoute()
  recordInstallmentPayment(
    @Req() req: RoleScopedRequest,
    @Param('planId', ParseUUIDPipe) planId: string,
    @Param('installmentId', ParseUUIDPipe) installmentId: string,
    @Body() _dto: MarkInstallmentPaidDto,
  ) {
    return this.payments.markInstallmentPaid(
      requireActorId(req.user?.sub),
      planId,
      installmentId,
      req.organizationScope,
    );
  }

  @Get('users/:userId/organization')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @ApiOperation({ summary: "A user's organization (school) id" })
  @ApiParam({ name: 'userId', format: 'uuid' })
  userOrganization(
    @Req() req: RoleScopedRequest,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    return this.dashboard.getUserOrganization(
      requireActorId(req.user?.sub),
      userId,
      req.organizationScope,
    );
  }
}
