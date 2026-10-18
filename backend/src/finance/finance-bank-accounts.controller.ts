import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { FinanceBankAccountsService } from './finance-bank-accounts.service';
import {
  CreateBankAccountDto,
  UpdateBankAccountDto,
} from './dto/bank-account.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { requireActorId } from '../common/require-actor-id';

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance/bank-accounts')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceBankAccountsController {
  constructor(private readonly accounts: FinanceBankAccountsService) {}

  private sub(req: RoleScopedRequest): string {
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'A tenant-wide finance role is required to administer bank accounts',
    );
    return requireActorId(req.user?.sub);
  }

  @Get()
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'List bank accounts' })
  list(@Req() req: RoleScopedRequest) {
    return this.accounts.list(this.sub(req));
  }

  @Post()
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Create a bank account' })
  create(@Req() req: RoleScopedRequest, @Body() dto: CreateBankAccountDto) {
    return this.accounts.create(this.sub(req), dto);
  }

  // Editing an existing account MUST update that row. Without this route the
  // portal's "Update Bank Details" re-POSTed and inserted a second primary
  // account while the stale one stayed active and payer-facing.
  @Patch(':id')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Update a bank account' })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBankAccountDto,
  ) {
    return this.accounts.update(this.sub(req), id, dto);
  }

  @Get(':id')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Get a bank account' })
  @ApiParam({ name: 'id', format: 'uuid' })
  getOne(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.accounts.getOne(this.sub(req), id);
  }
}
