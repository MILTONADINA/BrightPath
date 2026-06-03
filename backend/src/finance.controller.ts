/**
 * FinanceController — root controller for the finance module.
 *
 * All routes have been split by domain into sub-controllers in src/finance/:
 *   - FinanceFeeStructuresController  (finance-fee-structures.controller.ts)
 *   - FinanceInvoicesController       (finance-invoices.controller.ts)
 *   - FinancePaymentsController       (finance-payments.controller.ts)
 *   - FinanceRefundsController        (finance-refunds.controller.ts)
 *   - FinanceReportsController        (finance-reports.controller.ts)
 *
 * This file is an intentionally thin placeholder so the module reference
 * remains valid while all route logic lives in the sub-controllers.
 */
import { Controller, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from './auth/supabase.guard';
import { RolesGuard } from './auth/roles.guard';

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceController {}
