import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { InvoicesService } from './invoices.service';
import { PaymentsService } from './payments.service';

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceReconciliationCandidatesController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly invoices: InvoicesService,
  ) {}

  @Get('payments/unmatched')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @ApiOperation({ summary: 'Cursor-paginated unmatched payments' })
  unmatched(
    @Req() req: RoleScopedRequest,
    @Query() query: PaginationQueryDto = {},
  ) {
    return this.payments.findUnmatched(
      req.user?.sub ?? '',
      { limit: query.limit ?? 100, after: query.after },
      req.organizationScope,
    );
  }

  @Get('invoices/unpaid')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @ApiOperation({ summary: 'Cursor-paginated unpaid invoices' })
  unpaid(
    @Req() req: RoleScopedRequest,
    @Query() query: PaginationQueryDto = {},
  ) {
    return this.invoices.findUnpaid(
      req.user?.sub ?? '',
      req.organizationScope,
      { limit: query.limit ?? 100, after: query.after },
    );
  }
}
