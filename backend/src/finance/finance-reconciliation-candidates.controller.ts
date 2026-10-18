import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { InvoicesService } from './invoices.service';
import { PaymentsService } from './payments.service';
import {
  FinanceQuarantinePageDto,
  FinanceQuarantinePageQueryDto,
} from './dto/finance-quarantine-page.dto';
import { FinanceQuarantineService } from './finance-quarantine.service';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceReconciliationCandidatesController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly invoices: InvoicesService,
    private readonly quarantine: FinanceQuarantineService,
  ) {}

  @Get('payments/unmatched')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @ApiOperation({ summary: 'Cursor-paginated unmatched payments' })
  unmatched(
    @Req() req: RoleScopedRequest,
    @Query() query: PaginationQueryDto = {},
  ) {
    return this.payments.findUnmatched(
      requireActorId(req.user?.sub),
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
      requireActorId(req.user?.sub),
      req.organizationScope,
      { limit: query.limit ?? 100, after: query.after },
    );
  }

  @Get('payments/quarantine')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Review captured cash held in finance quarantine' })
  @ApiOkResponse({ type: FinanceQuarantinePageDto })
  quarantinePage(
    @Req() req: RoleScopedRequest,
    @Query()
    query: FinanceQuarantinePageQueryDto = new FinanceQuarantinePageQueryDto(),
  ) {
    return this.quarantine.page(req.tenantId, req.organizationScope, query);
  }
}
