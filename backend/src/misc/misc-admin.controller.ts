import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { CrossTenantResourceTarget } from '../auth/cross-tenant-resource-target.decorator';
import { MiscEmailWhitelistService } from './misc-email-whitelist.service';
import { MiscContractOverridesService } from './misc-contract-overrides.service';
import {
  ContractOverrideTargetQueryDto,
  ContractOverridesQueryDto,
  CreateContractOverrideDto,
  CreateEmailWhitelistDto,
  EmailWhitelistQueryDto,
  UpdateContractOverrideDto,
} from './dto/misc-admin.dto';

@ApiTags('Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('admin')
@UseGuards(SupabaseGuard, RolesGuard)
export class MiscAdminController {
  constructor(
    private readonly whitelist: MiscEmailWhitelistService,
    private readonly overrides: MiscContractOverridesService,
  ) {}

  // ============ EMAIL WHITELIST (tenant admin) ============

  @Get('email-whitelist')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'List pre-approved institutional emails' })
  listWhitelist(
    @Query() query: EmailWhitelistQueryDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.whitelist.list(user.sub, query);
  }

  @Post('email-whitelist')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Add a pre-approved institutional email' })
  createWhitelist(
    @Body() dto: CreateEmailWhitelistDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.whitelist.create(user.sub, dto);
  }

  @Delete('email-whitelist/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Remove a pre-approved institutional email' })
  @ApiParam({ name: 'id', format: 'uuid' })
  removeWhitelist(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { sub: string },
  ) {
    return this.whitelist.remove(user.sub, id);
  }

  // ============ CONTRACT OVERRIDES (platform admin, cross-tenant) ============

  @Get('contract-overrides')
  @Roles(UserRole.PLATFORM_ADMIN)
  @CrossTenantResourceTarget({ query: ['tenantId'] })
  @ApiOperation({ summary: 'List per-tenant contract overrides' })
  listOverrides(@Query() query: ContractOverridesQueryDto) {
    return this.overrides.list(query.tenantId);
  }

  @Post('contract-overrides')
  @Roles(UserRole.PLATFORM_ADMIN)
  @CrossTenantResourceTarget({ body: ['tenant_id'] })
  @ApiOperation({ summary: 'Create a per-tenant contract override' })
  createOverride(
    @Body() dto: CreateContractOverrideDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.overrides.create(user.sub, dto);
  }

  @Patch('contract-overrides/:id')
  @Roles(UserRole.PLATFORM_ADMIN)
  @CrossTenantResourceTarget({ query: ['tenantId'] })
  @ApiOperation({ summary: 'Update a per-tenant contract override' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateOverride(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() target: ContractOverrideTargetQueryDto,
    @Body() dto: UpdateContractOverrideDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.overrides.update(user.sub, id, target.tenantId, dto);
  }

  @Delete('contract-overrides/:id')
  @Roles(UserRole.PLATFORM_ADMIN)
  @CrossTenantResourceTarget({ query: ['tenantId'] })
  @ApiOperation({ summary: 'Delete a per-tenant contract override' })
  @ApiParam({ name: 'id', format: 'uuid' })
  removeOverride(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() target: ContractOverrideTargetQueryDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.overrides.remove(user.sub, id, target.tenantId);
  }
}
