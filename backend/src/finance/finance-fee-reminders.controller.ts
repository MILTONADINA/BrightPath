import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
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
  ApiOkResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { FinanceFeeRemindersService } from './finance-fee-reminders.service';
import {
  CreateFeeReminderRuleDto,
  ToggleFeeReminderRuleDto,
  UpdateFeeReminderRuleDto,
  FeeReminderRulesQueryDto,
} from './dto/fee-reminder-rule.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantWideBillingAuthority } from './billing-tenant-wide.guard';
import { FeeReminderRulesPageResponseDto } from './dto/finance-paged-response.dto';
import { requireActorId } from '../common/require-actor-id';

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance/fee-reminders')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceFeeRemindersController {
  constructor(private readonly reminders: FinanceFeeRemindersService) {}

  private sub(req: RoleScopedRequest): string {
    requireTenantWideBillingAuthority(req);
    return requireActorId(req.user?.sub);
  }

  @Get('rules')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'List fee reminder rules' })
  @ApiOkResponse({ type: FeeReminderRulesPageResponseDto })
  listRules(
    @Req() req: RoleScopedRequest,
    @Query() query: FeeReminderRulesQueryDto,
  ) {
    return this.reminders.listRules(this.sub(req), query);
  }

  @Post('rules')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Create a fee reminder rule' })
  createRule(
    @Req() req: RoleScopedRequest,
    @Body() dto: CreateFeeReminderRuleDto,
  ) {
    return this.reminders.createRule(this.sub(req), dto);
  }

  @Patch('rules/:id')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Update a fee reminder rule' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateRule(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFeeReminderRuleDto,
  ) {
    return this.reminders.updateRule(this.sub(req), id, dto);
  }

  @Post('rules/:id/toggle')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Enable/disable a fee reminder rule' })
  @ApiParam({ name: 'id', format: 'uuid' })
  toggleRule(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ToggleFeeReminderRuleDto,
  ) {
    return this.reminders.toggleRule(this.sub(req), id, dto.enabled);
  }

  @Delete('rules/:id')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Delete a fee reminder rule' })
  @ApiParam({ name: 'id', format: 'uuid' })
  removeRule(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.reminders.removeRule(this.sub(req), id);
  }

  @Get('logs')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Fee reminder send logs' })
  @ApiQuery({ name: 'ruleId', required: false })
  @ApiQuery({ name: 'limit', required: false })
  listLogs(
    @Req() req: RoleScopedRequest,
    @Query('ruleId', new ParseUUIDPipe({ optional: true })) ruleId?: string,
    @Query('limit') limit?: string,
  ) {
    const n = limit ? parseInt(limit, 10) : 100;
    return this.reminders.listLogs(
      this.sub(req),
      ruleId,
      Number.isNaN(n) ? 100 : n,
    );
  }

  @Get('stats')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Fee reminder delivery stats' })
  stats(@Req() req: RoleScopedRequest) {
    return this.reminders.stats(this.sub(req));
  }
}
