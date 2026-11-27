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
import { FeeReminderLogsQueryDto } from './dto/fee-reminder-logs-query.dto';
import { ApiCursorPage } from './dto/finance-cursor-pages.dto';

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
  @ApiCursorPage('Fee reminder send logs (one cursor page)', 'reminderLog')
  listLogs(
    @Req() req: RoleScopedRequest,
    @Query() query: FeeReminderLogsQueryDto,
  ) {
    return this.reminders.logsPage(this.sub(req), query);
  }

  @Get('stats')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Fee reminder delivery stats' })
  stats(@Req() req: RoleScopedRequest) {
    return this.reminders.stats(this.sub(req));
  }
}
